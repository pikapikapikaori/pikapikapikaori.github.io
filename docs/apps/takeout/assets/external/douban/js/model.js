import { displayImageUrl, normalizeUser } from './media.js'
export { displayImageUrl, displayAvatarUrl } from './media.js'
import { categories, collectionStatuses } from './config.js'

const categoryKeys = new Set(categories.map(item => item.key))
const detailKeys = [
    'id', 'title', 'info', 'summary', 'intro', 'cover', 'cover_url', 'score', 'votes',
    'author', 'author_intro', 'book_subtitle', 'catalog', 'discs', 'genres', 'isrc',
    'media', 'pages', 'press', 'price', 'pubdate', 'publisher', 'rating', 'singer',
    'songs', 'translator', 'totalEpisodes',
]
export function isValidOwner(owner) { return typeof owner === 'string' && /^[1-9]\d*$/.test(owner) }
export function isValidSubjectId(id) { return typeof id === 'string' && /^[1-9]\d*$/.test(id) }
export function parseSubjectId(value) { return typeof value === 'string' ? value : '' }
export function isProgressObject() { return false }

export function normalizeEntry(entry) {
    const id = entry?.subjectId ?? entry?.subject_id
    const isDeleted = entry?.isDeleted === true || entry?.isEditable === false
    if (!isValidSubjectId(id) || !categoryKeys.has(entry.category)
        || !collectionStatuses.includes(entry.status) && !(isDeleted && entry.status == null)
        || (entry.source && entry.source !== 'douban')) return null
    const value = entry.rating?.value
    const rated = Number.isInteger(value) && value >= 1 && value <= 5
        && (entry.rating.max === undefined || entry.rating.max === 5)
    const record = {
        source: 'douban', category: entry.category, subject_id: id, subjectId: id,
        interestId: Number.isInteger(entry.interestId) ? entry.interestId : null,
        status: entry.status ?? null, isPrivate: entry.isPrivate === true, isEditable: entry.isEditable, isDeleted,
        createTime: typeof entry.createTime === 'string' ? entry.createTime : '',
        rating: rated ? { max: 5, value } : null,
        comment: typeof entry.comment === 'string' ? entry.comment : '',
        tags: Array.isArray(entry.tags) ? entry.tags.filter(tag => typeof tag === 'string') : [],
    }
    if (entry.detail && typeof entry.detail === 'object' && !Array.isArray(entry.detail)) {
        record.detail = Object.fromEntries(detailKeys.filter(key => entry.detail[key] !== undefined)
            .map(key => [key, structuredClone(entry.detail[key])]))
    }
    return record
}

export function normalizeExport(raw) {
    if (!raw || raw.format !== 'douban-takeout-v1'
        || (raw.meta?.sourceId && raw.meta.sourceId !== 'douban')) throw new Error('豆瓣备份格式无效')
    if (!isValidOwner(raw.accountId)) throw new Error('豆瓣备份缺少有效账号编号')
    if (!Array.isArray(raw.entries)) throw new Error('收藏数据格式无效')
    if (!raw.entries.length && raw.groups !== undefined
        && (!Array.isArray(raw.groups) || raw.groups.some(group => group?.total !== 0))) throw new Error('空备份与收藏数量不符')
    const records = []
    const seen = new Set()
    let invalid = 0
    let duplicates = 0
    for (const entry of raw.entries) {
        const record = normalizeEntry(entry)
        if (!record) { invalid++; continue }
        const key = JSON.stringify([record.category, record.subject_id])
        if (seen.has(key)) { duplicates++; continue }
        seen.add(key)
        records.push(record)
    }
    if (raw.entries.length && !records.length) throw new Error('没有可导入的豆瓣条目')
    return {
        user: normalizeUser(raw.user, raw.accountId),
        generatedAt: typeof raw.createdAt === 'string' ? raw.createdAt : '', records,
        report: { total: raw.entries.length, stored: records.length, filtered: invalid + duplicates, invalid, duplicates },
    }
}

function publicScore(value) {
    if (value === null || value === undefined || value === '') return null
    const score = Number(value)
    return Number.isFinite(score) && score > 0 && score <= 10 ? score : null
}

function viewFromEntry(entry) {
    const detail = entry.detail || {}
    const cover = detail.cover || detail.cover_url
    return {
        id: entry.subject_id, cat: entry.category, name: String(detail.title || ''), nameCn: '',
        shortSummary: String(detail.summary || detail.intro || '').slice(0, 160), date: String(detail.pubdate || ''),
        images: { common: displayImageUrl(cover, entry.category), small: displayImageUrl(cover, entry.category), grid: displayImageUrl(cover, entry.category) },
        publicScore: publicScore(detail.score ?? (detail.rating?.max === 10 ? detail.rating.value : null)), rate: entry.rating?.value ?? (entry.isDeleted ? 0 : null),
        status: entry.isDeleted ? 'deleted' : entry.status, comment: entry.comment, myTags: entry.tags,
        updatedAt: entry.createTime,
    }
}
export function toViewItem(record) {
    const entry = normalizeEntry(record)
    return entry ? viewFromEntry(entry) : null
}
export function toViewItems(records) { return records.map(toViewItem).filter(Boolean) }
export function toDetailItem(record) {
    const entry = normalizeEntry(record)
    if (!entry) return null
    const detail = entry.detail || {}
    const count = detail.totalEpisodes
    return {
        ...viewFromEntry(entry), summary: String(detail.summary || detail.intro || ''),
        info: String(detail.info || ''), fields: detail,
        totalEpisodes: Number.isInteger(count) && count > 0 ? count : null,
    }
}
