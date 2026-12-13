import { mobileOrigin, movieOrigin, pageSize, normalizeRequestSettings, retryWaitMs, retryWaitMaxMs, retryableStatuses } from './config.js'
import { relay, accountId, assertSession, requestCk } from './auth.js'
import { normalizeEntry } from './model.js'
import { abortError, isAbortError } from '../../../js/abort.js'

function checkRequest(options) {
    assertSession(options.snapshot)
    if (options.signal?.aborted || options.snapshot.signal.aborted) throw abortError()
}
function waitForRequest(ms, options) {
    checkRequest(options)
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            clearTimeout(timer)
            options.signal?.removeEventListener('abort', abort)
            options.snapshot.signal.removeEventListener('abort', abort)
        }
        const abort = () => { cleanup(); reject(abortError()) }
        const timer = setTimeout(() => {
            cleanup()
            try { checkRequest(options); resolve() } catch (error) { reject(error) }
        }, ms)
        options.signal?.addEventListener('abort', abort, { once: true })
        options.snapshot.signal.addEventListener('abort', abort, { once: true })
    })
}
function retryDelay(value, now = Date.now()) {
    if (typeof value !== 'string' || !value.trim()) return retryWaitMs
    const text = value.trim()
    let delay
    if (/^\d+$/.test(text)) delay = Number(text) * 1000
    else if (/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(text)) {
        const date = Date.parse(text)
        if (!Number.isFinite(date)) return retryWaitMs
        delay = Math.max(0, date - now)
    } else return retryWaitMs
    if (!Number.isFinite(delay) || delay > retryWaitMaxMs) throw new Error('上游要求等待过久，备份已停止。')
    return delay
}
async function requestData(target, options, read, retries = { used: 0 }) {
    const settings = normalizeRequestSettings(options)
    for (;;) {
        checkRequest(options)
        await waitForRequest(settings.interval, options)
        try {
            // Rebuild the URL after each response may have updated the session cookie.
            const data = await relay(typeof target === 'function' ? target() : target, options)
            checkRequest(options)
            if (data.upstreamStatus === 200) return read(data)
            let payload
            try { payload = JSON.parse(data.body) } catch {}
            if (payload?.code || payload?.error) throw new Error('豆瓣接口未接受请求，备份已停止。')
            const error = new Error('豆瓣 HTTP ' + data.upstreamStatus + '，备份已停止。')
            error.retryable = retryableStatuses.includes(data.upstreamStatus)
            error.retryAfter = data.retryAfter
            throw error
        } catch (error) {
            checkRequest(options)
            if (isAbortError(error) || error.retryable !== true || retries.used >= settings.maxRetries) throw error
            const delay = retryDelay(error.retryAfter)
            retries.used++
            options.onRetry?.(retries.used, settings.maxRetries, delay)
            await waitForRequest(delay, options)
        }
    }
}

export function validatePage(payload, category, status, start, count, expectedTotal, seen) {
    if (!payload || !Number.isInteger(payload.total) || payload.total < 0 || !Array.isArray(payload.interests)
        || expectedTotal !== null && payload.total !== expectedTotal) throw new Error('收藏数量发生变化或响应无效，请重新开始。')
    if (payload.start !== start || payload.count !== count || start > payload.total
        || payload.interests.length > Math.min(count, payload.total - start)) {
        throw Object.assign(new Error('收藏分页不完整，备份已停止。'), { retryable: true })
    }
    const pageIds = new Set()
    const records = payload.interests.map(item => {
        if (item?.status !== status) throw new Error('收藏状态与请求不符。')
        if (!item.subject?.id) throw new Error('收藏条目缺少编号。')
        const subjectCategory = value => ['movie', 'tv'].includes(value) ? 'movie' : ['book', 'music'].includes(value) ? value : null
        if ([item.subject.type, item.subject.subtype].some(value => subjectCategory(value) && subjectCategory(value) !== category)) throw new Error('收藏类别与请求不符。')
        const result = normalizeEntry({ source: 'douban', category, status, subjectId: String(item.subject.id), interestId: item.id,
            isPrivate: item.is_private, isEditable: item.is_editable, createTime: item.create_time, rating: item.rating, comment: item.comment, tags: item.tags,
            detail: item.is_editable === false ? item.subject : undefined })
        if (!result) throw new Error('收藏条目无效。')
        const identity = result.category + ':' + result.subject_id
        if (seen.has(identity) || pageIds.has(identity)) throw Object.assign(new Error('收藏分页出现重复条目，备份已停止。'), { retryable: true })
        pageIds.add(identity)
        return result
    })
    return { total: payload.total, records }
}
function parseJson(data) {
    let payload
    try { payload = JSON.parse(data.body) } catch { throw new Error('豆瓣响应需要验证，备份已停止。') }
    if (payload?.code || payload?.error) throw new Error('豆瓣接口未接受请求，备份已停止。')
    return payload
}
export async function readJson(url, options) {
    return requestData(url, options, parseJson)
}
function pageUrl(username, category, status, start, count, ck) {
    if (typeof username !== 'string' || !/^[1-9]\d{0,19}$/.test(username) || !['movie', 'book', 'music'].includes(category)
        || !['mark', 'doing', 'done'].includes(status) || !Number.isInteger(start) || start < 0 || start > 9999999
        || typeof ck !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(ck)) throw new Error('收藏请求参数无效。')
    const endpoint = mobileOrigin + '/rexxar/api/v2/user/' + username + '/interests'
    const params = new URLSearchParams({ type: category, status, start: String(start), count: String(count), ck, for_mobile: '1' })
    return endpoint + '?' + params
}
export async function readPage(username, category, status, start, options) {
    assertSession(options.snapshot)
    if (username !== accountId()) throw new Error('只能备份本人账号。')
    const endpoint = mobileOrigin + '/rexxar/api/v2/user/' + username + '/interests'
    const seen = new Set(options.seen)
    const retries = { used: 0 }
    let total = options.expectedTotal
    const readRange = async (start, count) => {
        const page = await requestData(() => pageUrl(username, category, status, start, count, requestCk(endpoint)), options, data => {
            const page = validatePage(parseJson(data), category, status, start, count, total, seen)
            total = page.total
            if (Math.min(count, total - start) === 1 && !page.records.length) {
                throw Object.assign(new Error('收藏分页不完整，备份已停止。'), { retryable: true })
            }
            return page
        }, retries)
        const expected = Math.min(count, total - start)
        if (page.records.length === expected) {
            for (const record of page.records) seen.add(record.category + ':' + record.subject_id)
            return page.records
        }
        const half = Math.floor(expected / 2)
        const left = await readRange(start, half)
        const right = await readRange(start + half, expected - half)
        return [...left, ...right]
    }
    const records = await readRange(start, pageSize)
    return { total, records }
}
function parseMovieHtml(html, id) {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const title = doc.querySelector('[property="v:itemreviewed"]')?.textContent?.trim()
    const summary = doc.querySelector('[property="v:summary"]')?.textContent?.trim()
    const info = doc.querySelector('#info')?.textContent?.trim()
    const cover = doc.querySelector('#mainpic img')?.getAttribute('src')
    if (!title || !info || !cover || !doc.querySelector('#content')) throw new Error('电影详情不完整或需要验证。')
    const episode = /集数:\s*(\d+)/.exec(info)
    const score = Number(doc.querySelector('[property="v:average"]')?.textContent)
    return { id, title, summary: summary || '', info, cover, score: score > 0 && score <= 10 ? score : null,
        votes: doc.querySelector('[property="v:votes"]')?.textContent?.trim() || '',
        ...(episode ? { totalEpisodes: Number(episode[1]) } : {}) }
}
export async function readDetail(record, options) {
    if (record.category === 'movie') {
        return requestData(movieOrigin + '/subject/' + record.subject_id + '/', options, data => parseMovieHtml(data.body, record.subject_id))
    }
    const detail = await readJson(mobileOrigin + '/rexxar/api/v2/' + record.category + '/' + record.subject_id, options)
    if (String(detail?.id) !== record.subject_id || typeof detail.title !== 'string' || !detail.title
        || !('intro' in detail || 'summary' in detail)) throw new Error('条目详情不完整。')
    return detail
}
