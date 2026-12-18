// 部署配置：改这里即可切换域名，回调必须与应用登记一致。
const siteDomain = 'pikapikapi.com'
const siteSubdomains = ['', 'home', 'index', 'bgmtv']
const oauthCallbackDomain = 'bgmtv.pikapikapi.com'

// ========== 0. 接口转发 ==========
const crossOriginPath = '/_cross_origin'
const bangumiTokenUrl = 'https://bgm.tv/oauth/access_token'
const githubTokenUrl = 'https://github.com/login/oauth/access_token'
const githubApiHosts = new Set(['api.github.com'])
const siteCacheControl = 'public, max-age=10800'

// 每个项目一条：允许的回跳地址与允许调用本路径的来源，均由头部域名配置展开。
const siteOrigins = siteSubdomains.map(sub => 'https://' + (sub ? sub + '.' : '') + siteDomain)
const pageReturnUrls = siteOrigins.flatMap(origin => [origin + '/', origin + '/index.html'])
const takeoutOrigin = 'https://' + siteDomain
const takeoutReturnUrls = [
    takeoutOrigin + '/apps/takeout/',
    takeoutOrigin + '/apps/takeout/index.html',
    ...pageReturnUrls.filter(url => url.startsWith('https://bgmtv.')),
]

const identities = new Map([
    ['main', {
        returnUrls: pageReturnUrls,
        origins: siteOrigins,
        tokenUrls: [githubTokenUrl],
    }],
    ['takeout', {
        returnUrls: takeoutReturnUrls,
        origins: siteOrigins,
    }],
])

const proxyTokenHosts = new Set(['bgm.tv'])
const relayHosts = new Set(['accounts.douban.com', 'm.douban.com', 'movie.douban.com', 'www.douban.com'])
const imageHosts = new Set(['img1.doubanio.com', 'img2.doubanio.com', 'img3.doubanio.com', 'img9.doubanio.com'])

const proxyMaxRequestBytes = 64 * 1024

// 这些头按上游站点写就，转发到本站源会让浏览器误信。
const proxyStrippedHeaders = [
    'set-cookie',
    'clear-site-data',
    'www-authenticate',
    'refresh',
    'content-security-policy-report-only',
]

function applySecurityHeaders(headers, extras = {}) {
    for (const name of [...headers.keys()]) {
        if (name.toLowerCase().startsWith('access-control-')) headers.delete(name)
    }
    headers.set('Cache-Control', 'no-store')
    headers.set('X-Content-Type-Options', 'nosniff')
    for (const [name, value] of Object.entries(extras)) headers.set(name, value)
}

function proxyError(message, status) {
    const headers = new Headers()
    applySecurityHeaders(headers, { 'Referrer-Policy': 'no-referrer' })
    return new Response(message, { status, headers })
}

function relayResponse(response, { stripLocation = false, headers: overrides } = {}) {
    const headers = new Headers(response.headers)
    for (const name of proxyStrippedHeaders) headers.delete(name)
    // 中转内容只作数据读取，禁嗅探并让文档失去同源身份。
    applySecurityHeaders(headers, { 'Content-Security-Policy': 'sandbox' })
    if (stripLocation) headers.delete('Location')
    if (overrides) {
        for (const [name, value] of overrides) headers.set(name, value)
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    })
}

function isAllowedTarget(target, hosts) {
    return target.protocol === 'https:' && !target.username && !target.password && hosts.has(target.host)
}

function isAllowedProxyTarget(target, identity) {
    if (isAllowedTarget(target, proxyTokenHosts)) return true
    return Boolean(identity?.tokenUrls?.includes(target.href))
}

function identityOf(url) {
    return identities.get(url.searchParams.get('identity'))
}

function identityOrigins(identity) {
    return identity ? identity.origins : [...identities.values()].flatMap(entry => entry.origins)
}

function identityReturnUrls(identity) {
    return identity ? identity.returnUrls : [...identities.values()].flatMap(entry => entry.returnUrls)
}

const oauthCallback = 'https://' + oauthCallbackDomain + crossOriginPath + '?oauth=callback'

function callbackRedirect(request, url, returnUrls) {
    if (request.method !== 'GET') return proxyError('method not allowed', 405)
    const state = url.searchParams.get('state')
    const code = url.searchParams.get('code')
    const error = url.searchParams.get('error')
    if (!state || (!code && !error)) return proxyError('invalid callback', 400)
    const dot = state.indexOf('.')
    if (dot < 0) return proxyError('invalid state', 400)
    let destination
    try {
        const encoded = state.slice(dot + 1).replace(/-/g, '+').replace(/_/g, '/')
        destination = new URL(new TextDecoder().decode(Uint8Array.from(atob(encoded), char => char.charCodeAt(0))))
    } catch { return proxyError('invalid state', 400) }
    if (!returnUrls.includes(destination.href)) return proxyError('forbidden', 403)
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

async function crossOrigin(request, url, identity, env) {
    if (url.searchParams.get('oauth') === 'metadata') {
        return new Response(JSON.stringify({
            callback: oauthCallback,
            returnUrls: identity.returnUrls,
            clientId: env.BANGUMI_CLIENT_ID || '',
        }), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
        })
    }
    if (url.searchParams.get('oauth') === 'callback') return callbackRedirect(request, url, identityReturnUrls(identity))

    const target = url.searchParams.get('url')
    if (!target) {
        return proxyError('missing url', 400)
    }

    let current
    try {
        current = new URL(target)
    } catch {
        return proxyError('forbidden', 403)
    }
    if (identity === identities.get('main') && isAllowedTarget(current, githubApiHosts) &&
        /^\/repos\/[\w-]+\/[\w.-]+\/issues(?:\/\d+(?:\/comments)?)?$/.test(current.pathname)) {
        return githubRead(request, current, env)
    }
    if (!isAllowedProxyTarget(current, identity)) {
        return proxyError('forbidden', 403)
    }
    const tokenRequest = current.href === bangumiTokenUrl || current.href === githubTokenUrl
    if (tokenRequest && !request.headers.get('Origin')) return proxyError('forbidden', 403)

    // 只带令牌交换需要的头，其余请求头一律不外发。
    const headers = new Headers()
    const accept = tokenRequest ? 'application/json' : request.headers.get('Accept')
    if (accept) headers.set('Accept', accept)
    const contentType = request.headers.get('Content-Type')
    if (contentType) headers.set('Content-Type', contentType)
    const userAgent = url.searchParams.get('user_agent')
    if (userAgent) {
        try { headers.set('User-Agent', userAgent) }
        catch { return proxyError('invalid user agent', 400) }
    }

    let body
    try {
        body = await readLimited(request.body, proxyMaxRequestBytes, true)
        if (tokenRequest) body = replaceTokenSecrets(current, contentType, body, env)
    } catch (error) { return proxyError(error.message, error.status || 400) }

    try {
        const { upstream, bytes } = await fetchUpstream(request, current.href, { method: request.method, headers, body })
        if (upstream.status >= 300 && upstream.status < 400) return proxyError('upstream redirect', 502)
        if (!tokenRequest) return relayResponse(bufferedResponse(upstream, bytes))
        if (!upstream.ok) return proxyError('token_exchange_failed', upstream.status)
        const secret = current.href === githubTokenUrl ? env.GITHUB_CLIENT_SECRET : env.BANGUMI_CLIENT_SECRET
        return relayResponse(Response.json(stripSecrets(bytes, secret)))
    } catch (error) {
        return proxyError(error.message, error.status || 502)
    }
}

async function githubRead(request, target, env) {
    if (request.method !== 'GET') return proxyError('method_not_allowed', 405)
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return proxyError('github_not_configured', 503)

    target.hash = ''
    for (const name of ['client_id', 'client_secret', 'access_token']) target.searchParams.delete(name)
    const cache = globalThis.caches?.default
    const key = new URL(crossOriginPath, request.url)
    key.searchParams.set('identity', 'main')
    key.searchParams.set('url', target.href)
    const cached = await cache?.match(key.href).catch(() => null)
    if (cached) return cached

    const basic = btoa(env.GITHUB_CLIENT_ID + ':' + env.GITHUB_CLIENT_SECRET)
    const headers = {
        'User-Agent': 'pikapikapi-blog',
        Accept: 'application/vnd.github.full+json',
        Authorization: 'Basic ' + basic,
    }
    try {
        const { upstream, bytes } = await fetchUpstream(request, target.href, { method: 'GET', headers })
        if (!upstream.ok) return proxyError('github_read_failed', upstream.status >= 400 ? upstream.status : 502)
        const data = stripSecrets(bytes, env.GITHUB_CLIENT_SECRET, basic)
        const response = relayResponse(Response.json(data))
        if (data?.length !== 0) {
            response.headers.set('Cache-Control', siteCacheControl)
            await cache?.put(key.href, response.clone()).catch(() => {})
        }
        return response
    } catch (error) {
        return proxyError('github_read_failed', error.status || 502)
    }
}

function stripSecrets(bytes, ...secrets) {
    try {
        return JSON.parse(new TextDecoder().decode(bytes), (key, value) => {
            if (key === 'client_secret') return undefined
            if (typeof value === 'string' && secrets.some(secret => secret && value.includes(secret))) return undefined
            return value
        })
    } catch {
        throw new RelayError(502, 'invalid_upstream_response')
    }
}

class RelayError extends Error {
    constructor(status, code) {
        super(code)
        this.status = status
    }
}

// 前端配置里的值仅为占位，真实值由本文件在转发令牌请求时注入。
function replaceTokenSecrets(target, contentType, body, env) {
    const mediaType = (contentType || '').split(';', 1)[0].trim().toLowerCase()
    if (target.href === bangumiTokenUrl && mediaType === 'application/x-www-form-urlencoded') {
        const form = new URLSearchParams(new TextDecoder().decode(body))
        form.set('client_id', env.BANGUMI_CLIENT_ID || '')
        form.set('client_secret', env.BANGUMI_CLIENT_SECRET || '')
        return new TextEncoder().encode(form.toString())
    }
    if (target.href === githubTokenUrl && (mediaType === 'application/json' || mediaType.endsWith('+json'))) {
        let payload
        try { payload = JSON.parse(new TextDecoder().decode(body)) } catch { return body }
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return body
        payload.client_id = env.GITHUB_CLIENT_ID || ''
        payload.client_secret = env.GITHUB_CLIENT_SECRET || ''
        return new TextEncoder().encode(JSON.stringify(payload))
    }
    return body
}

async function readLimited(stream, limit, binary = false) {
    if (!stream) return binary ? new Uint8Array() : ''
    const reader = stream.getReader()
    const chunks = []
    let size = 0
    try {
        while (true) {
            const { done, value } = await reader.read()
            if (done) break
            size += value.byteLength
            if (size > limit) {
                await reader.cancel()
                throw new RelayError(413, 'body_too_large')
            }
            chunks.push(value)
        }
    } finally { reader.releaseLock() }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    return binary ? bytes : new TextDecoder().decode(bytes)
}

async function fetchUpstream(request, target, init, { maxBytes = 4 * 1024 * 1024, timeoutMs = 20_000 } = {}) {
    const controller = new AbortController()
    let rejectCancelled
    const cancelled = new Promise((_, reject) => { rejectCancelled = reject })
    const abort = () => { controller.abort(); rejectCancelled(new RelayError(499, 'request_aborted')) }
    request.signal.addEventListener('abort', abort, { once: true })
    if (request.signal.aborted) abort()
    let timer
    try {
        return await Promise.race([
            cancelled,
            (async () => {
                const upstream = await fetch(target, { ...init, redirect: 'manual', cache: 'no-store', signal: controller.signal })
                let bytes
                try { bytes = await readLimited(upstream.body, maxBytes, true) }
                catch (error) { if (error instanceof RelayError) throw new RelayError(502, 'upstream_body_too_large'); throw error }
                return { upstream, bytes }
            })(),
            new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new RelayError(504, 'upstream_timeout')) }, timeoutMs) }),
        ])
    } catch (error) {
        if (error instanceof RelayError) throw error
        throw new RelayError(502, 'upstream_network_error')
    } finally {
        clearTimeout(timer)
        controller.abort()
        request.signal.removeEventListener('abort', abort)
    }
}

function bufferedResponse(upstream, bytes) {
    const headers = new Headers(upstream.headers)
    headers.delete('content-length')
    headers.delete('content-encoding')
    return new Response([204, 205, 304].includes(upstream.status) ? null : bytes, { status: upstream.status, statusText: upstream.statusText, headers })
}

const doubanRelay = (() => {
    function imageTarget(raw) {
        let target
        try { target = new URL(raw) } catch { throw new RelayError(400, 'image_not_allowed') }
        if (!isAllowedTarget(target, imageHosts)) throw new RelayError(400, 'image_not_allowed')
        return target
    }

    async function image(request, url, headers) {
        const target = imageTarget(url.searchParams.get('url'))
        let upstreamHeaders
        try {
            upstreamHeaders = new Headers()
            const referer = url.searchParams.get('referer')
            if (referer) upstreamHeaders.set('Referer', referer)
            const accept = url.searchParams.get('accept')
            if (accept) upstreamHeaders.set('Accept', accept)
        } catch {
            throw new RelayError(400, 'invalid_headers')
        }
        const { upstream, bytes } = await fetchUpstream(request, target.href, { method: 'GET', credentials: 'omit', headers: upstreamHeaders }, { maxBytes: 2 * 1024 * 1024 })
        const responseHeaders = new Headers(headers)
        responseHeaders.delete('Content-Type')
        responseHeaders.set('Referrer-Policy', 'no-referrer')
        return relayResponse(bufferedResponse(upstream, bytes), { stripLocation: true, headers: responseHeaders })
    }

    function validateInput(input) {
        if (typeof input !== 'object' || input === null) throw new RelayError(400, 'invalid_request')
        const { url, method, cookie = '', body, headers = {} } = input
        let target
        try {
            target = new URL(url)
        } catch {
            throw new RelayError(400, 'invalid_target')
        }
        if (!isAllowedTarget(target, relayHosts)) throw new RelayError(400, 'target_not_allowed')
        return { target, method, cookie, body, headers }
    }

    function getSetCookies(headers) {
        if (typeof headers.getSetCookie === 'function') return headers.getSetCookie()
        // Workers exposes getAll specifically for Set-Cookie; commas can occur in Expires.
        if (typeof headers.getAll === 'function') return headers.getAll('Set-Cookie')
        if (headers.has('Set-Cookie')) throw new RelayError(502, 'cookie_headers_unavailable')
        return []
    }

    async function relay(request) {
        let input
        const raw = await readLimited(request.body, proxyMaxRequestBytes)
        try {
            input = JSON.parse(raw)
        } catch {
            throw new RelayError(400, 'invalid_json')
        }
        const { target, method, cookie, body, headers: upstreamHeaders } = validateInput(input)
        let headers
        try {
            headers = new Headers(upstreamHeaders)
            if (cookie) headers.set('Cookie', cookie)
        } catch {
            throw new RelayError(400, 'invalid_headers')
        }
        const { upstream, bytes } = await fetchUpstream(request, target.href, { method, headers, body })
        return {
            upstreamStatus: upstream.status,
            contentType: upstream.headers.get('Content-Type') || '',
            body: new TextDecoder().decode(bytes),
            setCookies: getSetCookies(upstream.headers),
            location: upstream.headers.get('Location'),
            retryAfter: upstream.headers.get('Retry-After'),
        }
    }

    return {
        async fetch(request) {
            const url = new URL(request.url)
            const headers = new Headers({
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff',
            })
            const json = (value, status = 200) => relayResponse(new Response(JSON.stringify(value), { status }), { headers })
            if (url.pathname === '/image') {
                try { return await image(request, url, headers) }
                catch (error) { return json({ error: error instanceof RelayError ? error.message : 'image_error' }, error instanceof RelayError ? error.status : 500) }
            }
            if (url.pathname !== '/relay') return json({ error: 'not_found' }, 404)
            try {
                return json(await relay(request))
            } catch (error) {
                if (error instanceof RelayError) return json({ error: error.message }, error.status)
                return json({ error: 'relay_error' }, 500)
            }
        },
    }
})()


// ========== 1. Host 重写 ==========
const hostPrefix = {
    'home.pikapikapi.com': 'pages/homepage/',
    'index.pikapikapi.com': 'pages/indexpage/',
    'bgmtv.pikapikapi.com': 'apps/takeout/',
}

// 需要自动补 index.html 的目录路径（含默认域名和子域名下的相对路径）
const dirIndexPaths = new Set([
    'pages/light/',
])

function rewriteHost(host, filePath) {
    const prefix = hostPrefix[host] || ''
    if (filePath === '') return prefix + 'index.html'
    return prefix + (dirIndexPaths.has(filePath) ? filePath + 'index.html' : filePath)
}

// ========== 2. 浏览器缓存策略 ==========
function applyCacheControl(headers, filePath) {
    const file = filePath.split('/').pop().toLowerCase()

    // SW 脚本与缓存清单文件不进 HTTP 缓存，保证更新检查总能拿到最新
    if (file === 'sw.js' || file === 'file-cache.json') {
        headers.set('Cache-Control', 'no-store')
        return
    }

    const ext = filePath.split('.').pop().toLowerCase()

    switch (ext) {
        case 'woff':
        case 'woff2':
        case 'ttf':
        case 'otf':
        case 'eot':
            headers.set('Cache-Control', 'public, max-age=31536000, immutable')
            break

        case 'md':
        case 'html':
        case 'css':
        case 'js':
        case 'mjs':
            headers.set('Cache-Control', siteCacheControl)
            break

        default:
            headers.set('Cache-Control', 'public, max-age=86400')
    }
}

// ========== 3. 内容替换 ==========
const manifestSuffix = 'assets/resources/meta/manifest.json'
const cacheManifestSuffix = 'assets/resources/meta/file-cache.json'

function hexPrefix(buffer, length) {
    return [...new Uint8Array(buffer)].map(value => value.toString(16).padStart(2, '0')).join('').slice(0, length)
}

// file-cache 生成器对固定格式的策略正文取 hash，故 worker 必须逐字节复现该格式：
// 四空格缩进，文件项单行，批次按 priority 升序且字段顺序固定，末尾保留换行。
function buildCachePolicy(data) {
    const batches = [...data.batches].sort((a, b) => a.priority - b.priority)
    const lines = ['{', '    "schemaVersion": 2,', '    "batches": [']
    batches.forEach((batch, index) => {
        lines.push('        {')
        lines.push('            "priority": ' + batch.priority + ',')
        lines.push('            "mode": "' + batch.mode + '",')
        lines.push('            "files": [')
        batch.files.forEach((entry, entryIndex) => {
            const tail = entryIndex === batch.files.length - 1 ? '' : ','
            lines.push('                {"path": ' + JSON.stringify(entry.path) + ', "hash": ' + JSON.stringify(entry.hash) + ', "size": ' + JSON.stringify(entry.size) + '}' + tail)
        })
        lines.push('            ]')
        lines.push('        }' + (index === batches.length - 1 ? '' : ','))
    })
    lines.push('    ]', '}')
    return lines.join('\n') + '\n'
}

// 主站清单会登记子项目清单，故沿清单路径递归重写；以已访问集合记录当前处理链上的清单路径，
// 再次命中同一路径即判为环并报错，不写死层数。
async function rewriteCacheManifest(text, host, filePath, bucket, env, visiting = new Set()) {
    const data = JSON.parse(text)
    if (data?.schemaVersion !== 2 || !Array.isArray(data.batches)) throw new Error('invalid_cache_manifest')
    const prefix = hostPrefix[host] || ''
    if (!filePath.startsWith(prefix)) throw new Error('invalid_cache_manifest_scope')
    const scope = filePath.slice(prefix.length, -cacheManifestSuffix.length)
    visiting.add(filePath)
    try {
        for (const batch of data.batches) {
            if (!Number.isInteger(batch.priority) || typeof batch.mode !== 'string' || !Array.isArray(batch.files)) throw new Error('invalid_cache_manifest_batch')
            for (const entry of batch.files) {
                if (typeof entry?.path !== 'string' || entry.path.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('invalid_cache_manifest_path')
                const target = rewriteHost(host, scope + entry.path)
                if (isCacheManifestPath(target) && visiting.has(target)) throw new Error('recursive_cache_manifest')
                // 清单会登记其他文件的最终内容，故需按同样规则重写后再算 hash 与大小。
                const rewrite = contentRewriter(target, env)
                if (!rewrite) continue
                const object = await bucket.get(target)
                if (!object) throw new Error('cache_manifest_target_missing')
                const body = await rewrite(await object.text(), host, target, bucket, env, visiting)
                const bytes = new TextEncoder().encode(body)
                entry.hash = await sha256Prefix(bytes)
                entry.size = bytes.byteLength
            }
        }
        const policy = buildCachePolicy(data)
        const total = await sha256Prefix(new TextEncoder().encode(policy))
        const version = typeof data.version === 'string' ? data.version : ''
        // 与生成器一致：先写 version 与 hash，再拼策略正文去掉首行后的其余行。
        return '{\n    "version": ' + JSON.stringify(version) + ',\n    "hash": "' + total + '",\n' + policy.slice(policy.indexOf('\n') + 1)
    } finally {
        visiting.delete(filePath)
    }
}

function rewriteManifest(text, host, filePath) {
    let data
    try { data = JSON.parse(text) } catch { return text }
    const dir = filePath.slice((hostPrefix[host] || '').length, -manifestSuffix.length)
    data.id = 'https://' + host + '/' + dir + (dir ? 'index.html' : '')
    return JSON.stringify(data, null, 4) + '\n'
}

// 固定路径的内容替换表；清单与缓存清单在 contentRewriter 中另作分支。
const contentRewriters = new Map([
    ['index.html', (text, host) => {
        const base = 'https://' + host
        return text
            .replace('property="og:url" content="./"', 'property="og:url" content="' + base + '/"')
            .replace('property="og:image" content="assets/resources/logo/og.jpg"', 'property="og:image" content="' + base + '/assets/resources/logo/og.jpg"')
    }],
    ['pages/indexpage/data/apps.json', text => text
        .replaceAll('"../homepage/index.html?lang=zh-Hans"', '"https://home.pikapikapi.com/?lang=zh-Hans"')
        .replaceAll('"../../#/"', '"https://pikapikapi.com/#/"')],
    ['pages/homepage/assets/js/config.js', text => text.replaceAll('\'../../', '\'https://pikapikapi.com/')],
    ['pages/homepage/assets/js/i18n.js', text => text.replaceAll('\'../../', '\'https://pikapikapi.com/')],
    ['apps/takeout/assets/resources/meta/default-source.json', text => text.replaceAll('"../../../../', '"https://pikapikapi.com/')],
    ['apps/takeout/assets/external/bangumi/js/config.js', text => text.replace('backupEnabled = false', 'backupEnabled = true')],
    ['apps/takeout/assets/external/douban/js/config.js', text => text.replace('backupEnabled = false', 'backupEnabled = true')],
])

// 登录链接需要公开的 Client ID，Secret 仅用于服务端请求。
function rewriteSiteConfig(text, env) {
    const clientId = env && env.GITHUB_CLIENT_ID ? String(env.GITHUB_CLIENT_ID) : ''
    let out = text.replace('use: \'builtin\'', 'use: \'gitalk\'')
        .replace(/clientSecret:\s*(['"]).*?\1/g, 'clientSecret: \'\'')
    if (clientId) out = out.replace(/clientID: '[^']*'/, 'clientID: \'' + clientId.replace(/[\\']/g, '') + '\'')
    return out
}

function contentRewriter(filePath, env) {
    if (isCacheManifestPath(filePath)) return rewriteCacheManifest
    if (isManifestPath(filePath)) return rewriteManifest
    if (filePath === 'assets/js/config/config.js') return (text) => rewriteSiteConfig(text, env)
    return contentRewriters.get(filePath)
}

async function sha256Prefix(bytes) {
    return hexPrefix(await crypto.subtle.digest('SHA-256', bytes), 16)
}

function isCacheManifestPath(filePath) {
    return filePath === cacheManifestSuffix || filePath.endsWith('/' + cacheManifestSuffix)
}

function isManifestPath(filePath) {
    return filePath === manifestSuffix || filePath.endsWith('/' + manifestSuffix)
}

// ========== 4. 生成 etag ==========
async function makeEtag(text) {
    const data = new TextEncoder().encode(text)
    const hash = await crypto.subtle.digest('SHA-1', data)
    return `"${hexPrefix(hash, 16)}"`
}

// ========== 5. 统一入口：body in / body out，headers in / headers out ==========
async function prepareResponse(filePath, object, headers, host, bucket, env) {
    const rewrite = contentRewriter(filePath, env)
    if (!rewrite) {
        return { body: object.body, headers }
    }

    const body = await rewrite(await object.text(), host, filePath, bucket, env)

    // 凡进入重写的响应都需丢弃原长度与编码头；非 no-store 响应再按新内容重算 etag。
    const newHeaders = new Headers(headers)
    newHeaders.delete('content-length')
    newHeaders.delete('content-encoding')
    if (newHeaders.get('Cache-Control') !== 'no-store') newHeaders.set('etag', await makeEtag(body))

    return { body, headers: newHeaders }
}

// ========== Worker ==========
function notFound() {
    // no-store 防止中间缓存把一次缺失固化成长期 404。
    return new Response('404 - File Not Found', {
        status: 404,
        headers: {
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*',
        },
    })
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url)
        const host = url.hostname

        if (url.pathname === crossOriginPath) {
            const callback = url.searchParams.get('oauth') === 'callback'
            const identity = callback ? undefined : identityOf(url)
            if (!callback && !identity) return proxyError('unknown_identity', 400)
            const origin = request.headers.get('Origin')
            if (origin && !identityOrigins(identity).includes(origin)) return proxyError('forbidden', 403)
            if (url.searchParams.get('source') === 'douban') {
                const image = url.searchParams.has('image')
                const target = new URL(image ? '/image' : '/relay', url.origin)
                if (image) {
                    target.searchParams.set('url', url.searchParams.get('image'))
                    for (const key of ['referer', 'accept']) {
                        const value = url.searchParams.get(key)
                        if (value !== null) target.searchParams.set(key, value)
                    }
                }
                return doubanRelay.fetch(new Request(target, request))
            }
            return crossOrigin(request, url, identity, env)
        }
        const encodedFilePath = url.pathname.substring(1)
        let rawPath
        try {
            rawPath = decodeURIComponent(encodedFilePath)
        } catch {
            return notFound()
        }

        const filePath = rewriteHost(host, rawPath)

        const object = await env.R2_BUCKET.get(filePath)
        if (!object) return notFound()

        const headers = new Headers()
        object.writeHttpMetadata(headers)
        headers.set('Access-Control-Allow-Origin', '*')
        applyCacheControl(headers, filePath)
        if (headers.get('Cache-Control') !== 'no-store') headers.set('etag', object.httpEtag)

        let result
        try { result = await prepareResponse(filePath, object, headers, host, env.R2_BUCKET, env) }
        catch {
            return new Response('Content rewrite failed', {
                status: 502,
                headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
            })
        }

        return new Response(result.body, { headers: result.headers })
    }
}
