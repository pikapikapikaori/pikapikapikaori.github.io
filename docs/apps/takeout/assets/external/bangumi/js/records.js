import { isProgressObject, isValidSubjectId } from './model.js'
import { categoryBySubjectType, collectionVersionField } from './config.js'
import { infoScopes } from '../../../js/config.js'

const detailFields = ['subject_data', 'ep_data', 'progress']

export function prepareRecord(owner, record, infoScope) {
    if (!record || typeof record !== 'object') throw new Error('条目格式错误')
    const subjectId = record.subject_id ?? record.subject?.id
    if (!isValidSubjectId(subjectId)) throw new Error('subject_id 类型无效')
    const { progress, ...rest } = record
    const category = record.category || categoryBySubjectType[record.subject?.type ?? record.subject_type]
    if (!category) throw new Error('条目缺少有效类别')
    const out = { ...rest, owner, category, sourceId: 'bangumi', subject_id: subjectId }
    if (infoScope === infoScopes.private && isProgressObject(progress)) out.progress = progress
    else delete out.progress
    return out
}

export function keepProgress(record, previous) {
    if (!previous) return record
    const out = { ...previous, ...record }
    const version = collectionVersionField
    if (previous[version] === record[version] && isProgressObject(previous.progress)) {
        out.progress = previous.progress
    } else {
        delete out.progress
    }
    return out
}

export function splitRecord(record) {
    const { subject_data, ep_data, progress, ...list } = record
    const detail = { sourceId: record.sourceId, owner: record.owner, category: record.category, subject_id: record.subject_id }
    if (subject_data !== undefined) detail.subject_data = subject_data
    if (ep_data !== undefined) detail.ep_data = ep_data
    if (progress !== undefined) detail.progress = progress
    if (Array.isArray(list.subject?.tags)) {
        detail.subject_tags = list.subject.tags
        list.subject = { ...list.subject }
        delete list.subject.tags
    }
    if (progress !== undefined) list.progress_at = record[collectionVersionField] ?? ''
    return { list, detail }
}

export function joinRecord(list, detail) {
    if (!list) return null
    const out = { ...list }
    delete out.progress_at
    if (detail) {
        for (const key of detailFields) {
            if (detail[key] !== undefined) out[key] = detail[key]
        }
        if (detail.subject_tags !== undefined) {
            out.subject = { ...(out.subject || {}), tags: detail.subject_tags }
        }
    }
    return out
}

export function mergeRecords(previous, record) {
    if (!previous) return record
    const merged = { ...previous, ...record }
    for (const key of ['subject_data', 'ep_data']) {
        if (merged[key] == null && previous[key] != null) merged[key] = previous[key]
    }
    if (record.progress == null) {
        const version = collectionVersionField
        if (previous[version] === record[version] && isProgressObject(previous.progress)) {
            merged.progress = previous.progress
        } else {
            delete merged.progress
        }
    } else if (!isProgressObject(merged.progress)) {
        delete merged.progress
    }
    return merged
}


export function categoryFor(record) {
    return record.category || categoryBySubjectType[record.subject?.type ?? record.subject_type] || ''
}

export function identity(record) {
    return JSON.stringify([categoryFor(record), record.subject_id ?? record.subject?.id])
}

export function hasDetailValidity(record) { return record.progress_at !== undefined }
export function invalidateDetail(record) { delete record.progress_at }
