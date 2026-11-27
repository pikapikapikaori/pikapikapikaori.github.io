import { defaultSourceId } from './config.js'

let currentSourceId = null
let revision = 0
const listeners = new Set()

// config.js 反向引用本模块，顶层读取 defaultSourceId 会落在循环依赖的暂时性死区
export function getCurrentSourceId() { return currentSourceId ?? defaultSourceId }

export function sourceContext(username = '', category = '', sourceId = getCurrentSourceId()) {
    if (!/^[a-z][a-z0-9-]*$/.test(sourceId)) throw new Error('来源标识无效')
    return Object.freeze({ sourceId, username: String(username), category: String(category), revision })
}

export function isCurrentContext(context) {
    return context.sourceId === getCurrentSourceId() && context.revision === revision
}

export function activateSource(sourceId) {
    sourceContext('', '', sourceId)
    if (sourceId === getCurrentSourceId()) return
    currentSourceId = sourceId
    revision++
    for (const listener of listeners) listener(sourceId)
}

export function onSourceChange(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

export function scopedKey(key, sourceId = getCurrentSourceId(), username = '') {
    return `${key}:${JSON.stringify([sourceId, username])}`
}
