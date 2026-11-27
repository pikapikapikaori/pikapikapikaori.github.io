let currentSourceId = 'bangumi'
let revision = 0
const listeners = new Set()

export function getCurrentSourceId() { return currentSourceId }

export function sourceContext(username = '', category = '', sourceId = currentSourceId) {
    if (!/^[a-z][a-z0-9-]*$/.test(sourceId)) throw new Error('来源标识无效')
    return Object.freeze({ sourceId, username: String(username), category: String(category), revision })
}

export function isCurrentContext(context) {
    return context.sourceId === currentSourceId && context.revision === revision
}

export function activateSource(sourceId) {
    sourceContext('', '', sourceId)
    if (sourceId === currentSourceId) return
    currentSourceId = sourceId
    revision++
    for (const listener of listeners) listener(sourceId)
}

export function onSourceChange(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

export function scopedKey(key, sourceId = currentSourceId, username = '') {
    return `${key}:${JSON.stringify([sourceId, username])}`
}
