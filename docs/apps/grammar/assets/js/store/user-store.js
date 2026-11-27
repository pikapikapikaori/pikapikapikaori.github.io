import {
    storeUsers, storeWords, storeSettings, storeNotes,
    put, get, getAll, remove, getAllByIndex, removeByIndex, clearStore
} from './db.js'
import { userId as genUserId } from '../utils/id.js'
import { nowIso } from '../utils/date.js'

export async function listUsers() {
    const all = await getAll(storeUsers)
    return all.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
}

export async function getUser(id) {
    if (!id) return null
    return get(storeUsers, id)
}

export async function createUser(name) {
    const t = nowIso()
    const user = {
        id: genUserId(),
        name: String(name || '').trim() || '未命名用户',
        createdAt: t,
        updatedAt: t
    }
    await put(storeUsers, user)
    return user
}

export async function saveUser(user) {
    const next = { ...user, updatedAt: nowIso() }
    await put(storeUsers, next)
    return next
}

export async function deleteUser(id) {
    if (!id) return
    await remove(storeUsers, id)
    await remove(storeSettings, id)
    await removeByIndex(storeNotes, 'userId', id)
    const words = await getAllByIndex(storeWords, 'userId', id)
    for (const w of words) {
        await remove(storeWords, w.id)
    }
}

export { clearStore }
