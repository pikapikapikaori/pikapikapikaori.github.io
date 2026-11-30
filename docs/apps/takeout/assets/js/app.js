import { storageFor } from './storage.js'
import { getExternal, selectSource } from './external.js'
import { currentUserKey, infoScopes, viewClearedKey, selectedSourceKey } from './config.js'
import { getCurrentSourceId, scopedKey, sourceContext, isCurrentContext, onSourceChange } from './source-context.js'

let selectionRevision = 0
export const state = { data: null }
export function viewSelection() { return selectionRevision }
export function beginSelection() { return ++selectionRevision }
export function isCurrentSelection(revision) { return revision === selectionRevision }
onSourceChange(() => { selectionRevision++; state.data = null })

let sourceSelection = 0
export async function switchSource(sourceId) {
    const ticket = ++sourceSelection
    beginSelection()
    await selectSource(sourceId)
    if (ticket !== sourceSelection || getCurrentSourceId() !== sourceId) return false
    localStorage.setItem(selectedSourceKey, sourceId)
    await tryCache()
    return ticket === sourceSelection && getCurrentSourceId() === sourceId
}

export async function loadUser(username, sourceId = getCurrentSourceId()) {
    const storage = storageFor(sourceId)
    const external = getExternal(sourceId)
    const record = await storage.meta.get(username)
    if (!record) return null
    const records = await storage.items.getByOwner(username)
    return { sourceId, user: record.user, generatedAt: record.generated_at || 0, items: external.model.toViewItems(records) }
}

export async function refreshAfterBackup(username, sourceId) {
    const context = sourceContext('', '', sourceId)
    const selection = viewSelection()
    if (!isCurrentContext(context) || state.data?.sourceId !== sourceId || state.data.user?.username !== username) return
    const hit = await loadUser(username, sourceId)
    if (!isCurrentContext(context) || !isCurrentSelection(selection) || !hit) return
    state.data = hit
    window.dispatchEvent(new Event('app:rerender'))
}

export async function tryCache() {
    const selection = selectionRevision
    const context = sourceContext()
    const { sourceId } = context
    if (localStorage.getItem(scopedKey(viewClearedKey, sourceId))) return null
    const saved = localStorage.getItem(scopedKey(currentUserKey, sourceId))
    if (saved) {
        const hit = await loadUser(saved, sourceId)
        if (!isCurrentContext(context) || !isCurrentSelection(selection)) return null
        if (hit) { state.data = hit; return hit }
    }
    const all = await storageFor(sourceId).meta.list()
    if (!isCurrentContext(context) || !isCurrentSelection(selection) || !all.length) return null
    all.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0))
    const hit = await loadUser(all[0].username, sourceId)
    if (!isCurrentContext(context) || !isCurrentSelection(selection) || !hit) return null
    state.data = hit
    selectUser(all[0].username, sourceId)
    return hit
}

export function selectUser(username, sourceId = getCurrentSourceId()) {
    selectionRevision++
    localStorage.setItem(scopedKey(currentUserKey, sourceId), username)
    localStorage.removeItem(scopedKey(viewClearedKey, sourceId))
}

export function clearCurrentUser(sourceId = getCurrentSourceId()) {
    selectionRevision++
    localStorage.removeItem(scopedKey(currentUserKey, sourceId))
    localStorage.setItem(scopedKey(viewClearedKey, sourceId), '1')
    if (sourceId === getCurrentSourceId()) state.data = null
}

export async function importExport(raw, { sourceId = getCurrentSourceId(), selection = selectionRevision, select = true } = {}) {
    const context = sourceContext('', '', sourceId)
    if (raw?.meta?.sourceId && raw.meta.sourceId !== sourceId) throw new Error('文件来源与当前来源不符')
    const external = getExternal(sourceId)
    const { user, generatedAt, records, report } = external.model.normalizeExport(raw)
    await storageFor(sourceId).replaceUser(user.username, {
        sourceId, username: user.username, user,
        generated_at: generatedAt, updated_at: Date.now(),
        completeness: { total: records.length, done: records.length }, task: null,
    }, records, { infoScope: infoScopes.private })
    const data = { sourceId, user, generatedAt, items: external.model.toViewItems(records), report }
    if (select && isCurrentContext(context) && isCurrentSelection(selection)) {
        selectUser(user.username, sourceId)
        state.data = data
    }
    return data
}
