import { defaultSettings } from '../config/config.js'
import { normalizeSettings } from '../store/settings-store.js'

const exportKind = 'langnotebook-user'
const currentVersion = 1

function isUserShape(obj) {
    return obj
    && typeof obj === 'object'
    && typeof obj.id === 'string'
    && obj.id.startsWith('u_')
    && typeof obj.name === 'string'
}

export function buildExportPayload({ user, settings, words, notes }) {
    return {
        version: currentVersion,
        kind: exportKind,
        user: { ...user },
        settings: normalizeSettings(settings || defaultSettings),
        words: Array.isArray(words) ? words : [],
        notes: Array.isArray(notes) ? notes : []
    }
}

export function validateExportPayload(payload) {
    const errors = []
    if (!payload || typeof payload !== 'object') {
        return { ok: false, errors: ['文件内容不是 JSON 对象'] }
    }
    if (payload.kind !== exportKind) {
        errors.push(`kind 不匹配，期望 "${exportKind}"，实际 "${payload.kind}"`)
    }
    if (payload.version !== currentVersion) {
        errors.push(`version 不匹配，期望 ${currentVersion}，实际 ${payload.version}`)
    }
    if (!isUserShape(payload.user)) {
        errors.push('user 字段缺失或格式不正确')
    }
    if (payload.settings && typeof payload.settings !== 'object') {
        errors.push('settings 应为对象')
    }
    if (!Array.isArray(payload.words)) {
        errors.push('words 应为数组')
    }
    if (payload.notes != null && !Array.isArray(payload.notes)) {
        errors.push('notes 应为数组')
    }
    return { ok: errors.length === 0, errors }
}
