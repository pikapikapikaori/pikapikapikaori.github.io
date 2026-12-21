import { getExternal } from './external.js'
import { getCurrentSourceId } from './source-context.js'

export function normalizeExport(raw, sourceId = getCurrentSourceId()) {
    return getExternal(sourceId).model.normalizeExport(raw)
}

export function toViewItems(records, sourceId = getCurrentSourceId()) {
    return getExternal(sourceId).model.toViewItems(records)
}

export function toDetailItem(record, sourceId = getCurrentSourceId()) {
    return getExternal(sourceId).model.toDetailItem(record)
}

export function isValidSubjectId(id, sourceId = getCurrentSourceId()) {
    return getExternal(sourceId).model.isValidSubjectId(id)
}

export function isProgressObject(progress, sourceId = getCurrentSourceId()) {
    return getExternal(sourceId).model.isProgressObject(progress)
}

export function isValidOwner(owner) { return typeof owner === 'string' && owner.length > 0 }

export function itemName(item) {
    return String(item.nameCn || '').trim() || String(item.name || '').trim() || '未命名条目'
}

function cmpStr(a, b) { return (a || '').localeCompare(b || '') }

export function sortItems(items, sortKey, direction = 'desc') {
    const arr = items.slice()
    const sign = direction === 'asc' ? 1 : -1
    const last = (missingA, missingB) => {
        if (missingA === missingB) return 0
        return missingA ? 1 : -1
    }
    if (sortKey === 'rate') {
        arr.sort((a, b) => {
            const skip = last(a.rate == null || a.rate === 0, b.rate == null || b.rate === 0)
            if (skip) return skip
            return (a.rate - b.rate) * sign || cmpStr(b.updatedAt, a.updatedAt)
        })
    } else {
        arr.sort((a, b) => {
            const skip = last(!a.updatedAt, !b.updatedAt)
            if (skip) return skip
            return cmpStr(a.updatedAt, b.updatedAt) * sign
        })
    }
    return arr
}

export function filterByRate(items, key) {
    if (!key || key === 'all') return items
    if (key === 'unrated') return items.filter(i => i.rate == null || i.rate === 0)
    const n = Number(key)
    return items.filter(i => i.rate === n)
}

export function filterByTag(items, tag) {
    const keyword = String(tag ?? '').trim()
    if (!keyword) return items

    return items.filter(it => {
        const tags = Array.isArray(it.myTags) ? it.myTags : []
        return tags.some(t => String(t).trim() === keyword)
    })
}

export function matchQuery(item, q) {
    if (!q) return true
    const n = q.toLowerCase()
    return (
        (item.name && item.name.toLowerCase().includes(n)) ||
        (item.nameCn && item.nameCn.toLowerCase().includes(n)) ||
        (item.shortSummary && item.shortSummary.toLowerCase().includes(n))
    )
}

export function countByCategory(items) {
    const out = {}
    for (const it of items) {
        const bucket = out[it.cat] || (out[it.cat] = { total: 0, byStatus: {} })
        bucket.total++
        bucket.byStatus[it.status] = (bucket.byStatus[it.status] || 0) + 1
    }
    return out
}
