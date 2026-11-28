import http from 'node:http'
import path from 'node:path'
import { createReadStream, promises as fsp, readFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import worker from '../../deploy/cloudflare/worker.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const siteDir = path.join(rootDir, 'docs')
const envFile = path.join(rootDir, '.env')
const defaultPort = 4001
const defaultSite = 'pikapikapi.com'
const crossOriginPath = '/_cross_origin'

// 本地中间件依赖这四个键，缺失即启动失败，避免带着残缺配置运行。
const requiredEnvNames = ['BANGUMI_CLIENT_ID', 'BANGUMI_CLIENT_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET']

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0'])

const nodeFetch = globalThis.fetch
// worker 对 GET/HEAD 传空 body 而 Node fetch 拒绝 故仅这两种方法去掉 body。
globalThis.fetch = (input, init) => {
    if (init && init.body !== undefined && ['GET', 'HEAD'].includes(String(init.method || '').toUpperCase())) {
        const rest = { ...init }
        delete rest.body
        return nodeFetch(input, rest)
    }
    return nodeFetch(input, init)
}

const contentTypes = new Map([
    ['.html', 'text/html; charset=utf-8'],
    ['.htm', 'text/html; charset=utf-8'],
    ['.css', 'text/css; charset=utf-8'],
    ['.js', 'text/javascript; charset=utf-8'],
    ['.mjs', 'text/javascript; charset=utf-8'],
    ['.json', 'application/json; charset=utf-8'],
    ['.map', 'application/json; charset=utf-8'],
    ['.webmanifest', 'application/manifest+json'],
    ['.md', 'text/markdown; charset=utf-8'],
    ['.txt', 'text/plain; charset=utf-8'],
    ['.csv', 'text/csv; charset=utf-8'],
    ['.xml', 'application/xml; charset=utf-8'],
    ['.atom', 'application/atom+xml; charset=utf-8'],
    ['.svg', 'image/svg+xml'],
    ['.png', 'image/png'],
    ['.jpg', 'image/jpeg'],
    ['.jpeg', 'image/jpeg'],
    ['.gif', 'image/gif'],
    ['.webp', 'image/webp'],
    ['.avif', 'image/avif'],
    ['.ico', 'image/x-icon'],
    ['.woff', 'font/woff'],
    ['.woff2', 'font/woff2'],
    ['.ttf', 'font/ttf'],
    ['.otf', 'font/otf'],
    ['.eot', 'application/vnd.ms-fontobject'],
    ['.mp4', 'video/mp4'],
    ['.webm', 'video/webm'],
    ['.mp3', 'audio/mpeg'],
    ['.pdf', 'application/pdf'],
    ['.wasm', 'application/wasm'],
    ['.zip', 'application/zip'],
])

// 只给 worker 用到的字段：body text size writeHttpMetadata httpEtag。
function createBucket(root) {
    const rootPrefix = root + path.sep

    return {
        async get(key) {
            if (typeof key !== 'string' || key === '') return null
            const file = path.resolve(root, key)
            // 拒绝跳出 docs 的键，避免把仓库其他文件当成站点资源。
            if (!file.startsWith(rootPrefix)) return null

            let stat
            try {
                stat = await fsp.stat(file)
            } catch {
                return null
            }
            if (!stat.isFile()) return null

            let cachedText
            return {
                key,
                size: stat.size,
                httpEtag: '"' + stat.size.toString(16) + '-' + Math.floor(stat.mtimeMs).toString(16) + '"',
                get body() {
                    return Readable.toWeb(createReadStream(file))
                },
                async text() {
                    if (cachedText === undefined) cachedText = await fsp.readFile(file, 'utf8')
                    return cachedText
                },
                writeHttpMetadata(headers) {
                    headers.set('Content-Type', contentTypes.get(path.extname(file).toLowerCase()) || 'application/octet-stream')
                },
            }
        },
    }
}

// 自行解析 .env，不为本地启动引入依赖；支持空行、# 注释与去掉值两端引号。
function readEnvFile(file) {
    let text
    try {
        text = readFileSync(file, 'utf8')
    } catch (error) {
        if (error && error.code === 'ENOENT') throw new Error('缺少环境变量文件: ' + file)
        throw new Error('无法读取环境变量文件: ' + file + '（' + error.message + '）')
    }

    const values = {}
    const lines = text.split(/\r?\n/)
    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index].trim()
        if (line === '' || line.startsWith('#')) continue
        const separator = line.indexOf('=')
        const name = separator > 0 ? line.slice(0, separator).trim() : ''
        if (!name) {
            throw new Error('环境变量文件格式错误: ' + file + ' 第 ' + (index + 1) + ' 行')
        }
        let value = line.slice(separator + 1).trim()
        if (value.length >= 2 && /^['"]/.test(value) && value.endsWith(value[0])) {
            value = value.slice(1, -1)
        }
        values[name] = value
    }
    return values
}

function loadEnv() {
    const values = readEnvFile(envFile)
    const missing = requiredEnvNames.filter(name => !values[name])
    if (missing.length) {
        throw new Error('环境变量文件缺少键: ' + missing.join(' ') + '（' + envFile + '）')
    }
    const env = {}
    for (const name of requiredEnvNames) env[name] = values[name]
    return env
}

function parseArgs(argv) {
    const options = { port: defaultPort, host: '', allowLocalOrigin: false, help: false }

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i]
        if (arg === '--help' || arg === '-h') {
            options.help = true
        } else if (arg === '--port' || arg === '-p') {
            if (argv[i + 1] === undefined) throw new Error('missing value for ' + arg)
            options.port = argv[i + 1]
            i += 1
        } else if (arg === '--host') {
            if (argv[i + 1] === undefined) throw new Error('missing value for ' + arg)
            options.host = argv[i + 1]
            i += 1
        } else if (arg === '--allow-local-origin') {
            options.allowLocalOrigin = true
        } else {
            throw new Error('unknown argument: ' + arg)
        }
    }

    const port = Number(options.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('invalid port: ' + options.port)
    }
    options.port = port

    if (options.host) {
        if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(options.host)) {
            throw new Error('invalid host: ' + options.host)
        }
        options.host = options.host.toLowerCase()
    }

    return options
}

function usage() {
    return [
        '用法: node script/js/local-middleware.js [--port 4001] [--host pikapikapi.com] [--allow-local-origin]',
        '',
        '默认端口 4001，默认把 localhost 当作 pikapikapi.com 处理。',
        '密钥从项目根目录 .env 读取 BANGUMI_CLIENT_ID BANGUMI_CLIENT_SECRET GITHUB_CLIENT_ID GITHUB_CLIENT_SECRET；',
        '缺文件或缺任一键即启动失败，可参照 .env.example 准备。',
        '固定只监听 127.0.0.1 与 ::1，不暴露到局域网。',
        '--allow-local-origin 把本机 Origin 改写为线上来源；默认保持原样，本机 Origin 会收到 403。',
        'OAuth 回调本地不实现，命中 oauth=callback 时返回 501。',
        '建议用 ./blog.sh middleware 启动，其 node 参数含 --disable-warning=MODULE_TYPELESS_PACKAGE_JSON，可消除模块类型警告。',
    ].join('\n')
}

// 本机地址按站点域名处理，子域名形式可用来验证 home / index / bgmtv。
function mapHost(hostname, override) {
    if (override) return override
    const host = hostname.toLowerCase()
    if (localHosts.has(host)) return defaultSite
    if (host.endsWith('.localhost')) return host.slice(0, -'.localhost'.length) + '.' + defaultSite
    return host
}

// 本机 Origin 改写为线上来源 否则 worker 按 https 域名比对会拒绝。
// 仅在 --allow-local-origin 时使用，默认保持线上口径，不改写。
function rewriteLocalOrigin(origin, targetHost) {
    let parsed
    try {
        parsed = new URL(origin)
    } catch {
        return origin
    }
    const host = parsed.hostname.toLowerCase()
    if (!localHosts.has(host) && !host.endsWith('.localhost')) return origin
    return 'https://' + targetHost
}

// worker 需要 http 主机名即目标站点，故统一用 https 构造请求地址。
function buildRequest(req, incomingUrl, targetHost, allowLocalOrigin) {
    const pathname = incomingUrl.pathname.endsWith('/')
        ? incomingUrl.pathname + 'index.html'
        : incomingUrl.pathname
    const url = new URL(pathname + incomingUrl.search, 'https://' + targetHost)

    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
        if (value === undefined) continue
        if (name === 'connection' || name === 'transfer-encoding' || name === 'upgrade' || name === 'content-length') continue
        if (Array.isArray(value)) {
            for (const item of value) headers.append(name, item)
        } else {
            headers.set(name, value)
        }
    }
    headers.delete('host')
    const origin = headers.get('origin')
    if (origin && allowLocalOrigin) headers.set('origin', rewriteLocalOrigin(origin, targetHost))

    const method = req.method || 'GET'
    const hasBody = method !== 'GET' && method !== 'HEAD'

    return new Request(url, {
        method,
        headers,
        body: hasBody ? Readable.toWeb(req) : undefined,
        duplex: hasBody ? 'half' : undefined,
    })
}

function oauthCallbackResponse() {
    return new Response('本地中间件不实现 OAuth 回调，请在线上验证回调流程。\n', {
        status: 501,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
        },
    })
}

async function writeResponse(res, response, method) {
    res.statusCode = response.status
    if (response.statusText) res.statusMessage = response.statusText

    for (const [name, value] of response.headers) {
        if (name.toLowerCase() === 'set-cookie') continue
        res.setHeader(name, value)
    }
    if (typeof response.headers.getSetCookie === 'function') {
        const cookies = response.headers.getSetCookie()
        if (cookies.length) res.setHeader('set-cookie', cookies)
    }

    if (!response.body || method === 'HEAD') {
        if (response.body) await response.body.cancel()
        res.end()
        return
    }
    await pipeline(Readable.fromWeb(response.body), res)
}

async function handle(req, res, context) {
    const incomingUrl = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'))

    if (incomingUrl.pathname === crossOriginPath && incomingUrl.searchParams.get('oauth') === 'callback') {
        await writeResponse(res, oauthCallbackResponse(), req.method)
        return
    }

    const targetHost = mapHost(incomingUrl.hostname, context.hostOverride)
    const response = await worker.fetch(buildRequest(req, incomingUrl, targetHost, context.allowLocalOrigin), context.env)
    await writeResponse(res, response, req.method)
}

function fail(res, error) {
    if (res.headersSent) {
        res.destroy()
        return
    }
    res.statusCode = 500
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end('local middleware error: ' + (error instanceof Error ? error.message : 'unknown') + '\n')
}

let options
try {
    options = parseArgs(process.argv.slice(2))
} catch (error) {
    console.error(error.message)
    console.error(usage())
    process.exit(1)
}

if (options.help) {
    console.log(usage())
    process.exit(0)
}

let env
try {
    env = loadEnv()
} catch (error) {
    console.error(error.message)
    console.error('请参照 .env.example 在项目根目录创建 .env')
    process.exit(1)
}
env.R2_BUCKET = createBucket(siteDir)

// 固定只监听回环地址，不暴露到局域网。
const binds = ['127.0.0.1', '::1']
const context = { env, hostOverride: options.host, allowLocalOrigin: options.allowLocalOrigin }

function listen(server, port, address) {
    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, address, () => {
            server.off('error', reject)
            resolve(server)
        })
    })
}

const servers = []
for (const address of binds) {
    const server = http.createServer((req, res) => {
        handle(req, res, context).catch(error => fail(res, error))
    })
    try {
        await listen(server, options.port, address)
        servers.push(server)
        server.on('error', error => {
            console.error('本地中间件运行失败: ' + error.message)
            process.exit(1)
        })
    } catch (error) {
        // 个别系统可能没有 ::1，可用地址仍能提供服务。
        console.log('提示: 无法监听 ' + address + '（' + error.message + '），已跳过')
    }
}

if (servers.length === 0) {
    console.error('本地中间件启动失败: 没有可用的监听地址')
    process.exit(1)
}

const mapped = options.host || defaultSite
const listened = servers.map(server => server.address().address)
console.log('本地中间件已启动: http://localhost:' + options.port)
console.log('监听地址: ' + listened.join(' '))
console.log('站点目录: ' + siteDir)
console.log('请求主机映射: localhost 等本机地址 -> ' + mapped)
console.log('本机 Origin 改写: ' + (options.allowLocalOrigin ? '开启' : '关闭'))
console.log('环境变量文件: ' + envFile)
