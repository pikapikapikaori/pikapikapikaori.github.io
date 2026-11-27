import { parseProfile, normalizeUser } from './media.js'
export { parseProfile } from './media.js'
import { CookieJar } from './session.js'
import { relayUrl, sessionKey, accountsOrigin, mobileOrigin, requestTimeoutMs, upstreamHeaders, retryableStatuses } from './config.js'
import { onSourceChange, sourceContext, isCurrentContext } from '../../../js/source-context.js'
import { abortError } from '../../../js/abort.js'

let generation = 0
let sessionController = new AbortController()
let jar = new CookieJar()
let initialized = false
let user = null
const controllers = new Set()
try {
    const stored = JSON.parse(sessionStorage.getItem(sessionKey) || 'null')
    jar = new CookieJar(stored?.cookies)
    initialized = stored?.initialized === true
    user = normalizeUser(stored?.user, accountId(jar))
} catch {}

export function accountId(cookies = jar) {
    const value = cookies.get('dbcl2', mobileOrigin + '/').replace(/^"(.*)"$/, '$1')
    return /^([1-9]\d{0,19}):[^"\s;:]+$/.exec(value)?.[1] || ''
}
export function sessionSnapshot() { return Object.freeze({ generation, context: sourceContext('', '', 'douban'), signal: sessionController.signal, username: initialized ? accountId() : '' }) }
export function assertSession(snapshot) {
    if (!isCurrentContext(snapshot.context) || snapshot.generation !== generation || snapshot.username && snapshot.username !== accountId()) throw abortError()
}
function persist() {
    try { sessionStorage.setItem(sessionKey, JSON.stringify({ cookies: jar.cookies, initialized, user })) } catch {}
}
export function cancelPending() {
    generation++
    sessionController.abort()
    sessionController = new AbortController()
    for (const controller of controllers) controller.abort()
    controllers.clear()
}
export function logout() {
    cancelPending()
    jar = new CookieJar()
    initialized = false
    user = null
    try { sessionStorage.removeItem(sessionKey) } catch {}
}
onSourceChange(cancelPending)
export function currentUser() { return normalizeUser(user, initialized ? accountId() : '') }
export async function listCredentials() {
    const username = initialized && accountId()
    const target = mobileOrigin + '/rexxar/api/v2/user/' + username + '/interests'
    return username && jar.get('ck', target) ? [currentUser()] : []
}
export async function relay(url, { method = 'GET', body, signal, snapshot = sessionSnapshot() } = {}) {
    assertSession(snapshot)
    const controller = new AbortController()
    const abort = () => controller.abort()
    controllers.add(controller)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, requestTimeoutMs)
    try {
        const response = await fetch(relayUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: controller.signal,
            body: JSON.stringify({ url, method, headers: upstreamHeaders(url, method), cookie: jar.toHeader(url), ...(method === 'POST' ? { body: String(body) } : {}) }),
        }).catch(error => {
            if (controller.signal.aborted) throw error
            const network = new Error('豆瓣网络请求失败。')
            network.retryable = true
            throw network
        })
        if (!response.ok) {
            assertSession(snapshot)
            const error = new Error('转发请求未完成。')
            error.retryable = retryableStatuses.includes(response.status)
            error.retryAfter = response.headers.get('Retry-After')
            throw error
        }
        const data = await response.json().catch(error => {
            if (controller.signal.aborted || !(error instanceof TypeError)) throw error
            const network = new Error('豆瓣响应传输中断。')
            network.retryable = true
            throw network
        })
        assertSession(snapshot)
        if (controller.signal.aborted) throw abortError()
        if (!data || !Number.isInteger(data.upstreamStatus) || !Array.isArray(data.setCookies)) throw new Error('转发请求未完成。')
        const next = new CookieJar(jar.cookies)
        for (const cookie of data.setCookies) next.setCookie(cookie, url)
        if (snapshot.username && accountId(next) !== snapshot.username) throw new Error('本人会话已失效，请重新登录。')
        jar = next
        persist()
        assertSession(snapshot)
        if (data.location) throw new Error('豆瓣要求跳转，请重新登录。')
        return data
    } catch (error) {
        assertSession(snapshot)
        if (signal?.aborted || snapshot.signal.aborted) throw abortError()
        if (timedOut) {
            const timeout = new Error('豆瓣请求超时。')
            timeout.retryable = true
            throw timeout
        }
        if (controller.signal.aborted) throw abortError()
        throw error
    } finally {
        clearTimeout(timer)
        controllers.delete(controller)
        signal?.removeEventListener('abort', abort)
    }
}
export function requestCk(target) {
    const value = jar.get('ck', target)
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(value)) throw new Error('会话缺少有效 ck，请重新登录。')
    return value
}
export function businessCode(record) {
    return [record?.message, record?.message_code, record?.error].find(value => typeof value === 'string' && /^[a-z_]{1,64}$/.test(value)) || 'unknown'
}
export function hasServerIdentity(document, username) {
    const blocks = []
    let assignments = 0
    for (const script of document.querySelectorAll('script:not([src])')) {
        const text = script.textContent || ''
        assignments += (text.match(/\b(?:var\s+|window\.)_GLOBAL_NAV\s*=/g) || []).length
        for (const match of text.matchAll(/\b(?:var\s+|window\.)_GLOBAL_NAV\s*=\s*\{([^{}]*)\}/g)) {
            if (!/^[;\s]*$/.test(text.slice(0, match.index))) return false
            blocks.push(match[1])
        }
    }
    if (assignments !== 1 || blocks.length !== 1) return false
    const identities = [...blocks[0].matchAll(/(?:^|,)\s*USER_ID\s*:\s*"([1-9]\d{0,19})"\s*(?=,|$)/g)]
    if (identities.length !== 1 || identities[0][1] !== username || (blocks[0].match(/\bUSER_ID\s*:/g) || []).length !== 1) return false
    return [...document.querySelectorAll('a[href]')].some(link => {
        try {
            const url = new URL(link.getAttribute('href'), accountsOrigin)
            return url.protocol === 'https:' && url.hostname === 'www.douban.com' && !url.port && !url.username && !url.password && !url.hash && url.pathname === '/accounts/logout'
        } catch { return false }
    })
}
export async function verifyServerIdentity({ signal, snapshot = sessionSnapshot() } = {}) {
    const username = accountId()
    if (!username) throw new Error('缺少本人账号会话，请重新登录。')
    const data = await relay(accountsOrigin + '/passport/login', { signal, snapshot })
    assertSession(snapshot)
    if (data.upstreamStatus !== 200 || !hasServerIdentity(new DOMParser().parseFromString(data.body, 'text/html'), username)) throw new Error('服务器未确认本人会话，旧备份保持不变。')
    return username
}
export async function initialize({ signal, snapshot = sessionSnapshot() } = {}) {
    const username = accountId()
    if (!username) throw new Error('缺少本人账号会话，请重新登录。')
    const data = await relay(mobileOrigin + '/people/' + username + '/movie/done', { signal, snapshot })
    assertSession(snapshot)
    if (data.upstreamStatus !== 200 || !jar.get('ck', mobileOrigin + '/rexxar/api/v2/user/' + username + '/interests')) throw new Error('会话尚未完成初始化。')
    await verifyServerIdentity({ signal, snapshot })
    assertSession(snapshot)
    if (signal?.aborted) throw abortError()
    user = parseProfile(new DOMParser().parseFromString(data.body, 'text/html'), username)
    initialized = true
    persist()
    return username
}
export async function submit(action, fields, { signal, challenge, snapshot = sessionSnapshot() } = {}) {
    if (!['request_phone_code', 'verify_phone_code'].includes(action)) throw new Error('登录操作无效。')
    const url = accountsOrigin + '/j/mobile/login/' + action
    const body = new URLSearchParams({ ...fields, ck: jar.get('ck', url) })
    const send = async () => {
        const data = await relay(url, { method: 'POST', body, signal, snapshot })
        let record
        try { record = JSON.parse(data.body) } catch { throw new Error('豆瓣登录响应无效。') }
        return { data, record }
    }
    let { data, record } = await send()
    if (businessCode(record) === 'captcha_required' && challenge) {
        const proof = await challenge(record.payload || {}, signal)
        assertSession(snapshot)
        if (signal?.aborted) throw abortError()
        for (const key of ['ticket', 'randstr', 'tc_app_id']) {
            if (typeof proof?.[key] !== 'string' || !proof[key]) throw new Error('图形验证未完成。')
            body.set(key, proof[key])
        }
        body.set('ck', jar.get('ck', url))
        ;({ data, record } = await send())
    }
    if (data.upstreamStatus !== 200 || !['success', 'ok'].includes(record?.status)) throw new Error('豆瓣 HTTP ' + data.upstreamStatus + '，业务标识 ' + businessCode(record) + '。')
    if (action === 'verify_phone_code') return initialize({ signal, snapshot })
    return true
}
export async function prepareLogin(options) {
    const data = await relay(accountsOrigin + '/passport/login', options)
    if (data.upstreamStatus !== 200) throw new Error('登录页面未就绪。')
}
