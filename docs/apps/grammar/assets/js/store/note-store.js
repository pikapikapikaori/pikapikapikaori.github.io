import { storeNotes, get, put, getAllByIndex } from './db.js'
import { nowIso } from '../utils/date.js'

function noteKey(userId, language) {
    return `${userId}:${language}`
}

export async function getNote(userId, language) {
    if (!userId || !language) return null
    return get(storeNotes, noteKey(userId, language))
}

export async function saveNote(userId, language, lines) {
    if (!userId || !language) return null
    const id = noteKey(userId, language)
    const prev = await get(storeNotes, id)
    const row = {
        id,
        userId,
        language,
        lines: Array.isArray(lines) ? lines.map((line) => String(line ?? '')) : [],
        createdAt: (prev && prev.createdAt) || nowIso(),
        updatedAt: nowIso()
    }
    await put(storeNotes, row)
    return row
}

export async function listNotes(userId) {
    if (!userId) return []
    return (await getAllByIndex(storeNotes, 'userId', userId)) || []
}
