import { sourceContext, isCurrentContext } from '../../../js/source-context.js'
import { abortError } from '../../../js/abort.js'
// Credentials live in the shared `credentials` store, keyed by the account name the
// token proves, so the backup page and the viewer see one login.
import { storageFor } from '../../../js/storage.js'
const { credentials } = storageFor('bangumi')
import {
    BangumiApi, authBase, fetchWithTimeout, tokenRelayUrl, storageKey,
} from './api.js'

import { oauth, tokenHeaders, apiHeaders } from './config.js'
import { versionPromise } from '../../../js/config.js'

let credentialRevision = 0
let authorizationGeneration = 0

const oauthVerifierKey = () => storageKey('oauth-verifier')
const oauthStateKey = () => storageKey('oauth-state')

const tokenRefreshMarginMs = 60000

function checkUsername(username) {
    if (typeof username !== 'string' || !username) throw new Error('凭证缺少用户名')
    return username
}

// storage.js owns the connection and its schema check, so credentials reuse both.
function getCredential(username) {
    return credentials.get(username)
}

export function listCredentials() {
    return credentials.list()
}

function saveCredential(record, { signal, revision, context }) {
    checkUsername(record?.username)
    if (typeof record.access_token !== 'string' || !record.access_token) {
        throw new Error('凭证缺少访问令牌')
    }
    return credentials.put(record, {
        signal,
        guard: () => revision === credentialRevision && isCurrentContext(context),
    })
}

export function removeCredential(username) {
    checkUsername(username)
    credentialRevision++
    clearPending()
    return credentials.remove(username)
}

function b64url(buffer) {
    const bytes = new Uint8Array(buffer)
    let text = ''
    for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i])
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randStr(length) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_~'
    const bytes = new Uint8Array(length)
    crypto.getRandomValues(bytes)
    let text = ''
    for (let i = 0; i < length; i++) text += chars[bytes[i] % chars.length]
    return text
}

function sha256(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
}

function clearPending() {
    sessionStorage.removeItem(oauthVerifierKey())
    sessionStorage.removeItem(oauthStateKey())
}

// Callback parameters are single-use and may carry an error text, so every OAuth name
// leaves the address bar once handled.
const oauthParamNames = [
    'code', 'state', 'error', 'error_description', 'error_uri',
    'scope', 'access_token', 'token_type', 'expires_in',
]

function clearOAuthParams() {
    try {
        const url = new URL(location.href)
        let found = false
        for (const name of oauthParamNames) {
            if (!url.searchParams.has(name)) continue
            url.searchParams.delete(name)
            found = true
        }
        if (!found) return
        const search = url.searchParams.toString()
        history.replaceState(history.state, '', url.pathname + (search ? '?' + search : '') + url.hash)
    } catch {}
}

function tokenRecord(username, data, previous = null) {
    const now = Date.now()
    const accessToken = data.access_token
    if (typeof accessToken !== 'string' || !accessToken) throw new Error('接口未返回访问令牌')
    const expiresIn = Number(data.expires_in)
    const expiresKnown = Number.isFinite(expiresIn) && expiresIn > 0
    return {
        username,
        access_token: accessToken,
        refresh_token: data.refresh_token || previous?.refresh_token || '',
        // A pasted token carries no expiry; only a 401 can prove it stale.
        token_expires_at: expiresKnown ? now + expiresIn * 1000 : null,
        last_refreshed_at: now,
    }
}

function tokenErrorForStatus(status) {
    if (status === 400) return '令牌请求被拒绝，请重新登录'
    if (status === 401 || status === 403) return '令牌无效或已过期，请重新登录'
    if (status >= 500) return '令牌接口暂时不可用，请稍后重试'
    return `令牌接口返回 HTTP ${status}`
}

async function requestToken(params, { signal = null } = {}) {
    const version = await versionPromise
    const { response, text } = await fetchWithTimeout(tokenRelayUrl(version), {
        method: 'POST',
        headers: { ...tokenHeaders },
        body: params,
        cache: 'no-store',
        redirect: 'error',
    }, { signal })
    if (!response.ok) {
        throw new Error(tokenErrorForStatus(response.status))
    }
    try {
        return JSON.parse(text)
    } catch {
        throw new Error('令牌接口响应不是有效的 JSON')
    }
}

async function verifyToken(accessToken, { signal = null } = {}) {
    const api = new BangumiApi({ token: accessToken, interval: 0, maxRetries: 1, signal })
    const me = await api.getMe()
    if (!me || !me.username) throw new Error('无法确认令牌所属账号')
    return me
}

// The account name comes from the token: writing under the typed name could
// overwrite another account's credential.
async function storeVerified(data, { signal = null } = {}) {
    const revision = credentialRevision
    const context = sourceContext()
    const me = await verifyToken(data.access_token, { signal })
    if (signal?.aborted || revision !== credentialRevision || !isCurrentContext(context)) throw abortError()
    const record = tokenRecord(me.username, data)
    await saveCredential(record, { signal, revision, context })
    return { username: me.username, user: me, credential: record }
}

// Each caller owns its request signal; a canceled caller cannot cancel another flow.
async function loadOAuthMetadata({ signal = null } = {}) {
    const { response, text } = await fetchWithTimeout(oauth.metadataUrl, {
        cache: 'no-store', redirect: 'error', headers: { ...apiHeaders },
    }, { signal })
    if (!response.ok) throw new Error('无法读取应用授权配置')
    let metadata
    try { metadata = JSON.parse(text) } catch { throw new Error('应用授权配置无效') }
    // 本机调试走 http，其余来源仍要求 https。
    const loopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]', '::1'])
    const validUrl = value => {
        if (typeof value !== 'string') return false
        try {
            const url = new URL(value)
            if (url.username || url.password || url.hash) return false
            if (url.protocol === 'https:') return true
            return url.protocol === 'http:' && loopbackHosts.has(url.hostname)
        } catch { return false }
    }
    if (!validUrl(metadata?.callback) || !Array.isArray(metadata.returnUrls)
        || !metadata.returnUrls.length || !metadata.returnUrls.every(validUrl)) throw new Error('应用授权配置无效')
    if (signal?.aborted) throw abortError()
    const clientId = typeof metadata.clientId === 'string' && metadata.clientId
        ? metadata.clientId : oauth.clientId
    return { ...oauth, clientId, callback: metadata.callback, returnUrls: metadata.returnUrls }
}

function buildAuthorizeUrl({ state, challenge }, config = oauth) {
    const params = new URLSearchParams({
        client_id: config.clientId,
        response_type: 'code',
        redirect_uri: config.callback,
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
    })
    return authBase + '/authorize?' + params
}

function buildTokenParams(grantType, values, config = oauth) {
    return new URLSearchParams({
        ...values,
        grant_type: grantType,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.callback,
    })
}

export async function beginAuthorization({ navigate = url => location.assign(url), signal = null } = {}) {
    const generation = ++authorizationGeneration
    const revision = credentialRevision
    const context = sourceContext()
    const config = await loadOAuthMetadata({ signal })
    const returnUrl = location.origin + location.pathname
    if (!config.returnUrls.includes(returnUrl)) throw new Error('当前页面不在应用授权返回地址范围内')
    const verifier = randStr(64)
    const challenge = b64url(await sha256(verifier))
    if (signal?.aborted || !isCurrentContext(context) || revision !== credentialRevision || generation !== authorizationGeneration) throw abortError()
    const state = randStr(32) + '.' + b64url(new TextEncoder().encode(returnUrl))
    sessionStorage.setItem(oauthVerifierKey(), verifier)
    sessionStorage.setItem(oauthStateKey(), state)
    navigate(buildAuthorizeUrl({ state, challenge }, config))
}

function callbackReturnUrl(state, config) {
    if (typeof state !== 'string' || state.length > 512) throw new Error('OAuth 返回地址无效')
    const match = /^([A-Za-z0-9_~\-]{32})\.([A-Za-z0-9_-]+)$/.exec(state)
    if (!match) throw new Error('OAuth 返回地址无效')
    let target
    try {
        const encoded = match[2].replace(/-/g, '+').replace(/_/g, '/')
        target = new TextDecoder().decode(Uint8Array.from(atob(encoded), char => char.charCodeAt(0)))
    } catch { throw new Error('OAuth 返回地址无效') }
    if (!config.returnUrls.includes(target)) throw new Error('OAuth 返回地址不在允许范围内')
    return target
}

let callbackResult = null
export function takeAuthorizationResult() {
    const result = callbackResult
    callbackResult = null
    return result
}

export async function consumeAuthorizationCallback() {
    const params = new URLSearchParams(location.search)
    if (!params.has('code') && !params.has('error')) return false
    try {
        callbackResult = await finishAuthorization(location.search)
    } catch (error) {
        clearPending()
        clearOAuthParams()
        callbackResult = { error: error?.message || 'OAuth 授权未完成' }
    }
    return true
}

async function finishAuthorization(search = location.search, { signal = null } = {}) {
    const params = new URLSearchParams(search)
    const code = params.get('code')
    if (!params.has('error') && !params.has('code')) return null

    const state = params.get('state')
    const savedState = sessionStorage.getItem(oauthStateKey())
    const verifier = sessionStorage.getItem(oauthVerifierKey())
    // Consume the code and verifier before awaiting, so a replay cannot exchange twice.
    clearPending()
    clearOAuthParams()
    if (!savedState || state !== savedState) {
        throw new Error('OAuth state 校验失败，请重新登录')
    }

    if (params.has('error')) {
        throw new Error('OAuth 授权已取消或未获批准，请重新登录')
    }

    if (!code) throw new Error('OAuth 授权码为空，请重新登录')
    if (!verifier) {
        throw new Error('OAuth 会话已过期，请重新登录')
    }

    const context = sourceContext()
    const generation = authorizationGeneration
    const revision = credentialRevision
    const config = await loadOAuthMetadata({ signal })
    const target = callbackReturnUrl(state, config)
    if (target !== location.origin + location.pathname) throw new Error('OAuth 回调页面无效')
    if (signal?.aborted || revision !== credentialRevision || generation !== authorizationGeneration || !isCurrentContext(context)) throw abortError()
    const data = await requestToken(buildTokenParams('authorization_code', {
        code, code_verifier: verifier,
    }, config), { signal })
    if (signal?.aborted || revision !== credentialRevision || generation !== authorizationGeneration || !isCurrentContext(context)) throw abortError()
    return storeVerified(data, { signal })
}

export async function addAccessToken(token, { signal = null } = {}) {
    const clean = String(token || '').trim()
    if (!clean) throw new Error('访问令牌为空')
    return storeVerified({ access_token: clean }, { signal })
}

export async function refreshAccessToken(username, { signal = null } = {}) {
    if (!username) throw new Error('请先登录')
    const revision = credentialRevision
    const context = sourceContext()
    const record = await getCredential(username)
    if (!record) throw new Error(`没有 ${username} 的登录凭证`)
    if (!record.refresh_token) throw new Error('登录已失效，请重新登录')

    const config = await loadOAuthMetadata({ signal })
    if (signal?.aborted || revision !== credentialRevision || !isCurrentContext(context)) throw abortError()
    const data = await requestToken(buildTokenParams('refresh_token', {
        refresh_token: record.refresh_token,
    }, config), { signal })
    if (signal?.aborted || revision !== credentialRevision || !isCurrentContext(context)) throw abortError()
    const next = tokenRecord(username, data, record)
    await saveCredential(next, { signal, revision, context })
    return next.access_token
}

export async function requireAccessToken(username, { signal = null } = {}) {
    if (!username) throw new Error('请先登录')
    const record = await getCredential(username)
    if (!record) throw new Error(`没有 ${username} 的登录凭证`)

    const expiresAt = Number(record.token_expires_at) || 0
    if (!expiresAt) return record.access_token
    if (Date.now() < expiresAt - tokenRefreshMarginMs) return record.access_token
    if (!record.refresh_token) throw new Error('访问令牌已过期，且没有刷新令牌，请重新登录')
    return refreshAccessToken(username, { signal })
}
