import http from 'node:http'
import path from 'node:path'
import { createReadStream, promises as fsp, readFileSync, watch } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { styleText } from 'node:util'
import worker from '../../deploy/cloudflare/worker.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const siteDir = path.join(rootDir, 'docs')
const envFile = path.join(rootDir, '.env')
const defaultPort = 4000
const defaultSite = 'pikapikapi.com'
const crossOriginPath = '/_cross_origin'
const reloadPath = '/_live_reload'
const modes = new Map([
    ['dev', { rewrite: false, reload: true }],
    ['rewrite', { rewrite: true, reload: true }],
    ['sw', { rewrite: false, reload: false }],
    ['prod', { rewrite: true, reload: false }],
])

// 本地授权回调地址须与 Bangumi 应用登记的回调一致。
function localCallbackUrl(port) {
    return 'http://127.0.0.1:' + port + crossOriginPath + '?oauth=callback'
}

// worker 只给线上页面白名单，这里补上当前端口的本地页面，去重由调用方处理。
function localReturnUrls(port) {
    const urls = []
    for (const host of ['127.0.0.1', 'localhost']) {
        for (const page of ['/', '/apps/takeout/', '/apps/takeout/index.html']) {
            urls.push('http://' + host + ':' + port + page)
        }
    }
    return urls
}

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

// 本地播放器只请求单段。无法识别的范围、多段或已过期的 If-Range 走完整响应。
function videoRange(request, size, etag) {
    if (request.method !== 'GET') return null
    const ifRange = request.headers.get('If-Range')
    if (ifRange && ifRange !== etag) return null

    const match = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '')
    if (!match || (!match[1] && !match[2])) return null

    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
    return { start, end }
}

function createBucket(root, request) {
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

            const httpEtag = '"' + stat.size.toString(16) + '-' + Math.floor(stat.mtimeMs).toString(16) + '"'
            const ext = path.extname(file).toLowerCase()
            const video = ext === '.mp4' && (request.method === 'GET' || request.method === 'HEAD')
            const range = video ? videoRange(request, stat.size, httpEtag) : null
            const unsatisfied = range && range.start > range.end
            let cachedText
            return {
                key,
                size: stat.size,
                httpEtag,
                get body() {
                    if (unsatisfied || (video && request.method === 'HEAD')) return null
                    return Readable.toWeb(createReadStream(file, range || undefined))
                },
                async text() {
                    if (cachedText === undefined) cachedText = await fsp.readFile(file, 'utf8')
                    return cachedText
                },
                writeHttpMetadata(headers) {
                    headers.set('Content-Type', contentTypes.get(ext) || 'application/octet-stream')
                    if (!video) return
                    headers.set('Accept-Ranges', 'bytes')
                    if (unsatisfied) {
                        headers.set('Content-Range', 'bytes */' + stat.size)
                        headers.set('Content-Length', '0')
                    } else if (range) {
                        headers.set('Content-Range', 'bytes ' + range.start + '-' + range.end + '/' + stat.size)
                        headers.set('Content-Length', String(range.end - range.start + 1))
                    } else {
                        headers.set('Content-Length', String(stat.size))
                    }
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
    const options = { mode: 'dev', port: defaultPort, host: '', watch: siteDir, allowLocalOrigin: true, help: false }

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i]
        if (arg === '--help' || arg === '-h') {
            options.help = true
        } else if (arg === '--reject-local') {
            options.allowLocalOrigin = false
        } else if (['--port', '-p', '--host', '--mode', '--watch'].includes(arg)) {
            const value = argv[++i]
            if (!value || value.startsWith('--')) throw new Error('missing value for ' + arg)
            options[arg === '-p' ? 'port' : arg.slice(2)] = value
        } else {
            throw new Error('unknown argument: ' + arg)
        }
    }

    if (!modes.has(options.mode)) throw new Error('invalid mode: ' + options.mode)
    options.watch = path.resolve(rootDir, options.watch)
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
        '用法: node script/js/local-middleware.js [--mode dev|rewrite|sw|prod] [--port 4000] [--host pikapikapi.com] [--watch docs/] [--reject-local]',
        '',
        'dev（默认）和 rewrite 启用热加载，sw 和 prod 启用 Service Worker 缓存。',
        'rewrite 和 prod 使用线上内容替换规则，启动前请参照 .env.example 配置 .env。',
        '--watch 指定热加载监听目录，相对路径从项目根目录算起。站点目录始终为 docs/。',
        '--reject-local 保留本机 Origin，按线上白名单校验。默认改写为目标站点来源。',
        '仅监听 127.0.0.1 和 ::1，默认将本机映射到 pikapikapi.com。',
        'Bangumi 授权回调地址使用当前监听端口，须与应用登记的地址一致。',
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

function plainTextResponse(text, status) {
    return new Response(text + '\n', {
        status,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
            'X-Content-Type-Options': 'nosniff',
        },
    })
}

// worker 的 metadata 仍走原逻辑，仅改 callback 与 returnUrls 两项，其余字段原样保留。
async function rewriteOAuthMetadata(response, port) {
    const text = await response.text()
    let data
    try {
        data = JSON.parse(text)
    } catch {
        return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers })
    }
    const returnUrls = Array.isArray(data.returnUrls) ? data.returnUrls.slice() : []
    for (const url of localReturnUrls(port)) {
        if (!returnUrls.includes(url)) returnUrls.push(url)
    }
    data.callback = localCallbackUrl(port)
    data.returnUrls = returnUrls
    const headers = new Headers(response.headers)
    headers.set('Content-Type', 'application/json; charset=utf-8')
    headers.set('Cache-Control', 'no-store')
    return new Response(JSON.stringify(data), { status: response.status, headers })
}

// state 形如 随机串.base64url(返回页绝对地址)，取第二段还原返回页。
function stateReturnUrl(state) {
    const dot = state.indexOf('.')
    if (dot < 0) return null
    try {
        return new URL(Buffer.from(state.slice(dot + 1), 'base64url').toString('utf8'))
    } catch {
        return null
    }
}

// 只认本机回环地址与当前监听端口，避免回调被用作跳转到外部站点。
function isLocalPageUrl(url, port) {
    if (url.protocol !== 'http:') return false
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') return false
    return url.port === String(port)
}

function oauthCallbackResponse(req, incomingUrl, port) {
    if (req.method !== 'GET') {
        const response = plainTextResponse('仅接受 GET 请求', 405)
        response.headers.set('Allow', 'GET')
        return response
    }
    const state = incomingUrl.searchParams.get('state')
    const code = incomingUrl.searchParams.get('code')
    const error = incomingUrl.searchParams.get('error')
    if (!state) return plainTextResponse('缺少 state，无法确认返回页', 400)
    if (!code && !error) return plainTextResponse('缺少 code 或 error，授权未完成', 400)
    const destination = stateReturnUrl(state)
    if (!destination) return plainTextResponse('state 中的返回页格式无效', 400)
    if (!isLocalPageUrl(destination, port)) return plainTextResponse('返回页不是本机当前端口地址，已拒绝', 403)

    destination.searchParams.set(code ? 'code' : 'error', code || error)
    destination.searchParams.set('state', state)
    return new Response(null, {
        status: 302,
        headers: {
            Location: destination.href,
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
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

const sites = new Map([
    [defaultSite, { prefix: '', label: '主项目地址', color: 'yellow' }],
    ['home.' + defaultSite, { prefix: 'pages/homepage/', label: '个人主页地址', color: '#bb88ff' }],
    ['index.' + defaultSite, { prefix: 'pages/indexpage/', label: '导航页地址', color: 'blueBright' }],
    ['bgmtv.' + defaultSite, { prefix: 'apps/takeout/', label: 'Takeout 地址', color: '#ff80b4' }],
])

async function readStatic(request, bucket) {
    const url = new URL(request.url)
    let key
    try {
        key = decodeURIComponent(url.pathname.slice(1))
    } catch {
        return plainTextResponse('404 - File Not Found', 404)
    }
    const object = await bucket.get((sites.get(url.hostname)?.prefix || '') + key)
    if (!object) return plainTextResponse('404 - File Not Found', 404)
    const headers = new Headers({
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'ETag': object.httpEtag,
    })
    object.writeHttpMetadata(headers)
    return new Response(object.body, { headers })
}

function startReload(directory) {
    const clients = new Set()
    let timer
    const watcher = watch(directory, { recursive: true }, (event, name) => {
        if (name && (path.basename(name).startsWith('.') || name.endsWith('~'))) return
        clearTimeout(timer)
        timer = setTimeout(() => {
            for (const client of clients) client.write('data: reload\n\n')
        }, 250)
    })
    watcher.on('error', error => {
        console.error('热加载监听失败: ' + error.message)
        process.exit(1)
    })
    return res => {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store',
        })
        res.write(': connected\n\n')
        clients.add(res)
        res.once('close', () => clients.delete(res))
    }
}

const reloadScript = `<script>
if (window === window.top) {
    let stream
    window.addEventListener('pageshow', () => {
        stream = new EventSource('${reloadPath}')
        stream.onmessage = () => location.reload()
    })
    window.addEventListener('pagehide', () => stream?.close())
}
</script>`

// 旧 SW 可能仍在返回缓存页。接管后注销开发版，切回缓存模式时正式 SW 才能立即激活。
const developmentWorker = `
let replacing
self.addEventListener('install', event => {
    replacing = !!self.registration.active
    event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        await self.clients.claim()
        await self.registration.unregister()
        if (!replacing) return
        const pages = await self.clients.matchAll({ type: 'window' })
        await Promise.allSettled(pages.map(page => {
            const url = new URL(page.url)
            url.pathname = '${reloadPath}' + url.pathname
            return page.navigate(url.href)
        }))
    })())
})`

async function developmentResponse(request, response) {
    const headers = response.headers
    headers.set('Cache-Control', 'no-store')
    if (response.status !== 200) return response
    let body
    if (new URL(request.url).pathname.endsWith('/sw.js')) {
        await response.body?.cancel()
        body = developmentWorker
    } else if (headers.get('Content-Type')?.startsWith('text/html')) {
        const html = await response.text()
        body = html.replace(/<\/body\s*>/i, reloadScript + '$&')
    } else {
        return response
    }
    headers.delete('Content-Length')
    headers.delete('ETag')
    return new Response(body, { headers })
}

async function handle(req, res, context) {
    const incomingUrl = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'))
    if (incomingUrl.pathname === reloadPath) {
        if (context.subscribe && req.method === 'GET') return context.subscribe(res)
        return res.writeHead(204).end()
    }
    // WebKit 对同一带片段的地址可能只更新锚点。经本地路径跳转一次，重新请求页面。
    if (incomingUrl.pathname.startsWith(reloadPath + '/')) {
        const pathname = incomingUrl.pathname.slice(reloadPath.length).replace(/^\/+/, '/')
        return res.writeHead(302, { Location: pathname + incomingUrl.search, 'Cache-Control': 'no-store' }).end()
    }

    const targetHost = mapHost(incomingUrl.hostname, context.host)
    const request = buildRequest(req, incomingUrl, targetHost, context.allowLocalOrigin)
    if (incomingUrl.pathname === crossOriginPath) {
        const oauth = incomingUrl.searchParams.get('oauth')
        if (oauth === 'callback') return writeResponse(res, oauthCallbackResponse(req, incomingUrl, context.port), req.method)
        if (!context.env && (oauth === 'metadata' || incomingUrl.searchParams.get('url')?.endsWith('/access_token'))) {
            try {
                context.env = loadEnv()
            } catch {
                return writeResponse(res, plainTextResponse('请先在 .env 配置授权凭据', 503), req.method)
            }
        }
        let response = await worker.fetch(request, context.env || {})
        if (oauth === 'metadata' && response.ok) response = await rewriteOAuthMetadata(response, context.port)
        return writeResponse(res, response, req.method)
    }

    const bucket = createBucket(siteDir, request)
    let response = context.rewrite
        ? await worker.fetch(request, { ...context.env, R2_BUCKET: bucket })
        : await readStatic(request, bucket)
    if (context.subscribe) {
        response = await developmentResponse(request, response)
    } else if (response.headers.get('Cache-Control') !== 'no-store') {
        // 同一端口切换模式时，浏览器可能在 SW 更新后仍复用数小时前的生产配置。
        response.headers.set('Cache-Control', 'no-cache')
    }
    // Worker 的静态文件响应固定为 200，本地分段数据在这里补齐响应状态。
    const range = response.headers.get('Content-Range')
    if (response.status === 200 && range) {
        const status = range.startsWith('bytes */') ? 416 : 206
        response = new Response(response.body, { status, headers: response.headers })
    }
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

const { rewrite, reload } = modes.get(options.mode)
const context = { ...options, rewrite }
try {
    if (rewrite) context.env = loadEnv()
    if (reload) {
        if (!(await fsp.stat(options.watch)).isDirectory()) throw new Error('监听路径必须为目录: ' + options.watch)
        context.subscribe = startReload(options.watch)
    }
} catch (error) {
    console.error(error.message)
    process.exit(1)
}

// 固定只监听回环地址，不暴露到局域网。
const binds = ['127.0.0.1', '::1']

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

function printSetting(label, value, style = 'green') {
    const width = label.replace(/\p{Script=Han}/gu, '  ').length
    console.log(label + ':' + ' '.repeat(Math.max(2, 18 - width)) + styleText(style, value))
}

printSetting('环境变量文件', rewrite ? envFile : '未启用')
printSetting('运行模式', options.mode)
printSetting('站点目录', siteDir)
printSetting('监听地址', servers.map(server => server.address().address).join(' '))
printSetting('监听目录', reload ? options.watch : '未启用')
printSetting('请求主机映射', 'localhost -> ' + (options.host || defaultSite))
printSetting('本机 Origin 改写', options.allowLocalOrigin ? '开启' : '关闭')
console.log()
for (const host of options.host ? [options.host] : sites.keys()) {
    const { label, color } = sites.get(host) || sites.get(defaultSite)
    const localHost = options.host ? 'localhost' : host.replace(defaultSite, 'localhost')
    printSetting(label, 'http://' + localHost + ':' + options.port + '/', [color, 'underline'])
}
