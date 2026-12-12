import { normalizeEntry } from './model.js'
import { fillMissingFields } from '../../../js/records.js'

export function categoryFor(record) { return record.category || '' }
export function identity(record) { return JSON.stringify([categoryFor(record), record.subject_id]) }
export function detailComplete(record) { return !!(record.detail || record.isDeleted || record.isEditable === false || record.detailReused) }
export function prepareRecord(owner, record) {
    const normalized = normalizeEntry(record)
    if (!normalized) throw new Error('豆瓣条目格式无效')
    return { ...normalized, owner, sourceId: 'douban' }
}
export function keepProgress(record) { return record }
export function splitRecord(record) {
    const { detail, ...list } = record
    if (detail !== undefined) {
        list.detail = Object.fromEntries(['title', 'cover', 'cover_url', 'score', 'rating', 'pubdate'].filter(key => detail[key] !== undefined).map(key => [key, detail[key]]))
        list.detail.summary = String(detail.summary || detail.intro || '').slice(0, 160)
    }
    const out = { sourceId: record.sourceId, owner: record.owner, category: record.category, subject_id: record.subject_id }
    if (detail !== undefined) out.detail = detail
    return { list, detail: out }
}
export function joinRecord(list, detail) {
    if (!list) return null
    return detail?.detail === undefined ? { ...list } : { ...list, detail: detail.detail }
}
export function mergeRecords(previous, record) {
    const merged = record.isDeleted ? fillMissingFields(record, previous) : { ...previous, ...record }
    delete merged.progress
    delete merged.ep_data
    return merged
}
export function hasDetailValidity() { return false }
export function invalidateDetail() {}
