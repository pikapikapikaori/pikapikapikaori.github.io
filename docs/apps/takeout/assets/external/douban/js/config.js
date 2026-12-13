import { identity, storagePrefix as appStoragePrefix } from '../../../js/config.js'

export const sourceIcon = new URL('../resources/icon/favicon.ico', import.meta.url).href
export const primaryColors = {
    light: { primary: '#2e8b57', 'primary-dim': '#247347', 'primary-soft': '#e8f4ec' },
    dark: { primary: '#65bd84', 'primary-dim': '#8bd6a5', 'primary-soft': '#1d3527' },
}

export const sourceId = 'douban'
export const brandName = 'Douban Takeout'
export const displayName = '豆瓣'
export const collectionVersionField = 'createTime'
export const collectionTimeLabel = '收藏时间'
export const defaultCategory = 'movie'
export const defaultStatus = 'doing'
export const ratingMax = 5
export const ratingSuffix = ' / 5'
// 控制从来源网站备份是否可用，仅在带中间件的部署环境打开
export const backupEnabled = false
export const capabilities = Object.freeze({
    collection: true, emptyCollections: true, credentials: false, backup: true,
    progress: false, rank: false, episodes: false, incremental: true,
})
export const stageLabels = ['准备账号', '收藏列表', '条目详情', '完整性校验', '保存']
export const categories = [
    { key: 'movie', label: '影视' },
    { key: 'book', label: '图书' },
    { key: 'music', label: '音乐' },
]
export const collectionStatuses = ['doing', 'done', 'mark']
export const statusOrder = [...collectionStatuses, 'deleted']
export const statusLabels = {
    movie: { mark: '想看', doing: '在看', done: '看过' },
    book: { mark: '想读', doing: '在读', done: '读过' },
    music: { mark: '想听', doing: '在听', done: '听过' },
}
export const commonStatusLabels = { deleted: '已删除' }
export const statusByType = { mark: 'mark', doing: 'doing', done: 'done' }
export const categoryBySubjectType = { movie: 'movie', book: 'book', music: 'music' }
export const rateFilterOptions = [
    { key: 'all', label: '全部' }, { key: 'unrated', label: '未评分' },
    ...Array.from({ length: 5 }, (_, index) => ({ key: String(index + 1), label: String(index + 1) + '星' })),
]

export const relayUrl = `/_cross_origin?source=douban&identity=${identity}`
const storagePrefix = appStoragePrefix + 'douban:'
export const sessionKey = storagePrefix + 'session'
export const accountsOrigin = 'https://accounts.douban.com'
export const mobileOrigin = 'https://m.douban.com'
export const pageSize = 50
export const requestTimeoutMs = 20_000
const requestIntervalMs = 700
export const requestIntervalLimits = { min: 300, max: 2000, fallback: requestIntervalMs }
export const requestRetryLimits = { min: 0, max: 10, fallback: 5 }
export const requestIntervalKey = storagePrefix + 'request-interval'
export const requestRetryKey = storagePrefix + 'request-retries'
export const requestIntervalOptions = [300, 500, 700, 1000, 1500, 2000].map(value => ({ value, label: value + ' ms' }))
export const requestRetryOptions = [0, 1, 2, 3, 5, 10].map(value => ({ value, label: value === 0 ? '不重试' : value + ' 次' }))
export const retryWaitMs = 5000
export const retryWaitMaxMs = 60000
export const retryableStatuses = [429, 500, 502, 503, 504]
export function normalizeRequestSettings({ interval, maxRetries } = {}) {
    const clamp = (value, limits) => Number.isFinite(Number(value)) && value !== null && value !== ''
        ? Math.min(limits.max, Math.max(limits.min, Math.round(Number(value)))) : limits.fallback
    return { interval: clamp(interval, requestIntervalLimits), maxRetries: clamp(maxRetries, requestRetryLimits) }
}
export const captchaTimeoutMs = 120_000
export const smsCooldownMs = 60_000
export const movieOrigin = 'https://movie.douban.com'
export const captchaHosts = ['turing.captcha.qcloud.com', 't.captcha.qq.com']

export const imageRelayUrl = `/_cross_origin?source=douban&identity=${identity}`
const requestReferers = {
    [accountsOrigin]: accountsOrigin + '/passport/login',
    [mobileOrigin]: mobileOrigin + '/',
    [movieOrigin]: movieOrigin + '/',
    'https://www.douban.com': 'https://www.douban.com/',
}
const requestAccept = '*/*'
const formContentType = 'application/x-www-form-urlencoded'
export function upstreamHeaders(target, method = 'GET') {
    const origin = new URL(target).origin
    return { Accept: requestAccept, Referer: requestReferers[origin],
        ...(method === 'POST' ? { Origin: origin, 'Content-Type': formContentType } : {}) }
}
export const imageHeaders = {
    movie: { Accept: 'image/jpeg', Referer: movieOrigin + '/' },
    book: { Accept: 'image/jpeg', Referer: 'https://book.douban.com/' },
    music: { Accept: 'image/jpeg', Referer: 'https://music.douban.com/' },
}
