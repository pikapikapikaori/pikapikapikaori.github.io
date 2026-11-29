import { apiBase, authBase, proxyUrl, retryWaitMs, requestTimeoutMs, upstreamUserAgent, apiHeaders } from './config.js'
export { authBase, retryWaitMs } from './config.js'
import { abortError, isAbortError } from '../../../js/abort.js'

const retryAfterMaxMs = 60000

const epTypeKeys = [0, 1, 2, 3, 4, 6]

const epTypeUnknown = 'unknown'

function emptyEpisodeGroups() {
    const groups = {}
    for (const key of epTypeKeys) groups[String(key)] = []
    groups[epTypeUnknown] = []
    return groups
}

export function groupEpisodesByType(episodes) {
    const grouped = emptyEpisodeGroups()
    for (const episode of episodes) {
        const key = episode.type == null ? epTypeUnknown : String(episode.type)
        if (!grouped[key]) grouped[key] = []
        grouped[key].push(episode)
    }
    return grouped
}

export function mainEpisodeCount(episodes) {
    const list = Array.isArray(episodes) ? episodes : Object.values(episodes).flat()
    const typed = list.some(episode => Number.isInteger(episode.type))
    if (!typed) return list.length
    return list.filter(episode => episode.type === 0).length
}

const progressPageLimit = 1000

function toProgressEps(entries) {
    const eps = []
    for (const entry of entries) {
        const id = entry?.episode?.id
        if (id == null) continue
        eps.push({ id, status: { id: entry.type } })
    }
    return eps
}

function sleep(ms, signal = null) {
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            if (signal) signal.removeEventListener('abort', onAbort)
        }
        const onAbort = () => {
            clearTimeout(timer)
            cleanup()
            reject(abortError())
        }
        if (signal?.aborted) {
            reject(abortError())
            return
        }
        const timer = setTimeout(() => {
            cleanup()
            resolve()
        }, ms)
        if (signal) signal.addEventListener('abort', onAbort, { once: true })
    })
}

export function tokenRelayUrl(version) {
    return proxyUrl + encodeURIComponent(authBase + '/access_token')
        + '&user_agent=' + encodeURIComponent(upstreamUserAgent(version))
}

let storagePrefix = ''

export function configureExternal({ storagePrefix: prefix = '' } = {}) {
    storagePrefix = prefix
}

export function storageKey(name) {
    return storagePrefix ? storagePrefix + name : name
}

export function timeoutError(ms, { idle = false } = {}) {
    const shown = ms >= 1000 ? `${Math.round(ms / 1000)}s` : `${Math.round(ms)}ms`
    const error = new Error(idle ? `请求超时 ${shown}（读取空闲超时）` : `请求超时 ${shown}`)
    error.name = 'TimeoutError'
    error.timeout = true
    return error
}

async function readBody(response, signal) {
    try {
        return await response.text()
    } catch (error) {
        if (signal?.aborted || isAbortError(error)) throw abortError()
        throw error
    }
}

// `signal` is the third argument on purpose: `init` goes to fetch as it is.
export async function fetchWithTimeout(url, init = {}, {
    signal = null, timeout = requestTimeoutMs,
} = {}) {
    return fetchOnce(url, init, { signal, timeout })
}

async function fetchOnce(url, init, { signal, timeout }) {
    if (signal?.aborted) throw abortError()
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
    }, timeout)
    const onAbort = () => controller.abort()
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
        const response = await fetch(url, { ...init, signal: controller.signal })
        const text = await readBody(response, controller.signal)
        return { response, text }
    } catch (error) {
        if (signal?.aborted) throw abortError()
        if (timedOut) throw timeoutError(timeout)
        if (isAbortError(error)) throw abortError()
        throw error
    } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
    }
}

function isRetryableStatus(status) {
    return status === 429 || status >= 500
}

function retryAfterMs(value) {
    if (!value) return { ms: null, truncated: false }
    const seconds = Number(value)
    if (Number.isFinite(seconds) && seconds >= 0) {
        const ms = Math.round(seconds * 1000)
        return { ms, truncated: ms > retryAfterMaxMs }
    }
    const date = Date.parse(value)
    if (!Number.isNaN(date)) {
        const ms = Math.max(0, date - Date.now())
        return { ms, truncated: ms > retryAfterMaxMs }
    }
    return { ms: null, truncated: false }
}

function httpError(status, path, text, contentType) {
    const type = contentType || '(none)'
    const error = new Error(`HTTP ${status} ${path} · Content-Type: ${type}`)
    error.status = status
    return error
}

function unauthorizedError() {
    const error = new Error('访问令牌无效或已过期，请重新登录')
    error.status = 401
    error.code = 'AUTH_REQUIRED'
    return error
}

function isTruncatedJsonMessage(message) {
    // Chrome says "Unexpected end of JSON input", Safari "Unexpected EOF"; both mean a cut body.
    return /unexpected end|unexpected eof|unterminated|\beof\b/i.test(String(message || ''))
}

function invalidJsonError(path, response, text, cause) {
    const type = response.headers.get('content-type') || '(none)'
    const parser = String(cause?.message || '(none)')
    const error = new Error(`响应不是有效的 JSON: ${path} · HTTP ${response.status} · Content-Type: ${type}`)
    error.status = response.status
    error.code = 'INVALID_JSON'
    error.retryable = text.trim() === '' || isTruncatedJsonMessage(parser)
    return error
}

export class BangumiApi {
    // `onUnauthorized` refreshes the token once; the caller decides how.
    constructor({
        token = '', interval = 0, maxRetries = 1, signal = null, onRetry = null, onLog = null,
        onUnauthorized = null,
    } = {}) {
        this.token = token
        this.interval = interval
        this.maxRetries = Math.max(1, Math.round(maxRetries))
        this.signal = signal
        this.onRetry = onRetry
        this.onLog = onLog
        this.onUnauthorized = onUnauthorized
    }

    buildUrl(path, params) {
        let url = apiBase + path
        if (params) {
            const query = new URLSearchParams(params).toString()
            url += (url.includes('?') ? '&' : '?') + query
        }
        return url
    }

    async getJson(path, params) {
        let refreshed = false
        let retryAfterLogged = false
        let attempt = 0
        while (attempt < this.maxRetries) {
            if (this.signal?.aborted) throw abortError()
            attempt += 1
            await sleep(this.interval, this.signal)
            let response
            let text
            try {
                ({ response, text } = await fetchWithTimeout(this.buildUrl(path, params), {
                    headers: {
                        'Authorization': 'Bearer ' + this.token,
                        ...apiHeaders,
                    },
                }, { signal: this.signal }))
            } catch (error) {
                if (isAbortError(error) || this.signal?.aborted) throw abortError()
                if (attempt >= this.maxRetries) throw error
                this.onRetry?.(`请求失败: ${error.message}`, attempt, this.maxRetries, retryWaitMs)
                await sleep(retryWaitMs, this.signal)
                continue
            }
            if (response.ok) {
                if (this.signal?.aborted) throw abortError()
                try {
                    return JSON.parse(text)
                } catch (error) {
                    if (this.signal?.aborted || isAbortError(error)) throw abortError()
                    const invalid = invalidJsonError(path, response, text, error)
                    if (!invalid.retryable) throw invalid
                    if (attempt >= this.maxRetries) throw invalid
                    this.onRetry?.(`请求失败: ${invalid.message}`, attempt, this.maxRetries, retryWaitMs)
                    await sleep(retryWaitMs, this.signal)
                    continue
                }
            }
            const status = response.status
            if (status === 401) {
                if (!refreshed && this.onUnauthorized) {
                    refreshed = true
                    attempt -= 1
                    this.token = await this.onUnauthorized()
                    continue
                }
                throw unauthorizedError()
            }
            const error = httpError(status, path, text, response.headers.get('content-type'))
            if (!isRetryableStatus(status)) throw error
            if (attempt >= this.maxRetries) throw error
            let retryAfter = null
            if (status === 429 || status === 503) {
                const parsed = retryAfterMs(response.headers.get('retry-after'))
                if (parsed.ms != null) {
                    retryAfter = Math.min(parsed.ms, retryAfterMaxMs)
                    if (parsed.truncated && !retryAfterLogged) {
                        retryAfterLogged = true
                        this.onLog?.(`Retry-After 超过上限: ${path} · ${parsed.ms}ms 已截断为 ${retryAfterMaxMs}ms`, 'warn')
                    }
                }
            }
            const wait = retryAfter ?? retryWaitMs
            this.onRetry?.(`请求失败: ${error.message}`, attempt, this.maxRetries, wait)
            await sleep(wait, this.signal)
        }
    }

    getMe() {
        return this.getJson('/v0/me')
    }

    getUserInfo(username) {
        return this.getJson(`/v0/users/${encodeURIComponent(username)}`)
    }

    getUserCollectionsPage(username, offset = 0, limit = 30) {
        return this.getJson(`/v0/users/${encodeURIComponent(username)}/collections`, { limit, offset })
    }

    getSubject(id) {
        return this.getJson(`/v0/subjects/${id}`)
    }

    getEpisodesPage(subjectId, typeKey, offset = 0, limit = 100) {
        return this.getJson('/v0/episodes', { subject_id: subjectId, type: typeKey, limit, offset })
    }

    // The old /user/{username}/progress preflight replies without Access-Control-Allow-Headers,
    // so a Bearer token is blocked by the browser. v0 answers the preflight and allows it.
    // `-` addresses the user the token belongs to.
    async getUserProgress(username, subjectId) {
        const entries = []
        let total = 0
        do {
            const page = await this.getJson(`/v0/users/-/collections/${subjectId}/episodes`, {
                limit: progressPageLimit, offset: entries.length,
            })
            // v0 answers `{ data: null, total: 0 }` when the subject has no episode record.
            if (page && page.data === null && page.total === 0) break
            if (!page || !Array.isArray(page.data) || !Number.isInteger(page.total)) {
                throw new Error(`进度列表响应异常 subject=${subjectId}`)
            }
            if (!page.data.length && entries.length < page.total) {
                throw new Error(`进度列表分页为空 subject=${subjectId}: ${entries.length}/${page.total}`)
            }
            total = page.total
            entries.push(...page.data)
        } while (entries.length < total)
        return { eps: toProgressEps(entries) }
    }
}

async function fetchEpisodeType(api, subjectId, typeKey) {
    const first = await api.getEpisodesPage(subjectId, typeKey, 0, 100)
    if (!first || !Array.isArray(first.data) || !Number.isInteger(first.total)) {
        throw new Error(`分集列表响应异常 subject=${subjectId} type=${typeKey}`)
    }
    const total = first.total
    let list = first.data.slice()
    if (list.length > total) {
        throw new Error(`分集列表条数异常 subject=${subjectId} type=${typeKey}: ${list.length}/${total}`)
    }
    while (list.length < total) {
        const offset = list.length
        const page = await api.getEpisodesPage(subjectId, typeKey, offset, 100)
        if (!page || !Array.isArray(page.data)) {
            throw new Error(`分集列表分页响应异常 subject=${subjectId} type=${typeKey}`)
        }
        if (!page.data.length) {
            throw new Error(`分集列表分页为空 subject=${subjectId} type=${typeKey}: ${list.length}/${total}`)
        }
        list = list.concat(page.data)
    }
    if (list.length !== total) {
        throw new Error(`分集列表不完整 subject=${subjectId} type=${typeKey}: ${list.length}/${total}`)
    }
    return list
}

export async function fetchEpisodeData(api, subjectId, { onSkip = null } = {}) {
    const result = emptyEpisodeGroups()
    for (const typeKey of epTypeKeys) {
        try {
            result[typeKey] = await fetchEpisodeType(api, subjectId, typeKey)
        } catch (error) {
            if (/not valid episode type/i.test(error.message)) {
                onSkip?.(typeKey)
                continue
            }
            throw error
        }
    }
    return result
}

// A 200 body of `null` says the endpoint has no progress; a 404 proves nothing.
export async function readProgress(api, username, subjectId) {
    let data
    try {
        data = await api.getUserProgress(username, subjectId)
    } catch (error) {
        if (error.status === 404) return { ok: false, status: 404 }
        throw error
    }
    if (data && data.code === 401 && data.error) {
        const error = new Error('unauthorized')
        error.code = 'unauthorized'
        error.status = 401
        throw error
    }
    if (data == null) return { ok: true, progress: { eps: [] } }
    if (Array.isArray(data)) return { ok: true, progress: { eps: data } }
    if (data && typeof data === 'object' && Array.isArray(data.eps)) return { ok: true, progress: data }
    return { ok: false }
}
