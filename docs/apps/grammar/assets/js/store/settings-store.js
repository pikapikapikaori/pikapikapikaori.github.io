import { storeSettings, put, get } from './db.js'
import { languages } from '../data/languages.js'
import { defaultSettings } from '../config/config.js'

export function normalizeSettings(raw) {
    const s = { ...defaultSettings, ...(raw || {}) }

    const valid = new Set(languages.map((l) => l.code))
    const arr = Array.isArray(s.languageOrder) ? s.languageOrder : []
    const seen = new Set()
    s.languageOrder = arr
        .map((c) => String(c || '').trim())
        .filter((c) => valid.has(c) && !seen.has(c) && seen.add(c))

    const validGroups = ['classical', 'modern']
    const ga = Array.isArray(s.groupOrder) ? s.groupOrder : []
    const gseen = new Set()
    s.groupOrder = ga
        .map((k) => String(k || '').trim())
        .filter((k) => validGroups.includes(k) && !gseen.has(k) && gseen.add(k))
    for (const k of validGroups) {
        if (!gseen.has(k)) {
            s.groupOrder.push(k)
            gseen.add(k)
        }
    }

    return s
}

export async function getSettings(userId) {
    if (!userId) return { ...defaultSettings }
    const row = await get(storeSettings, userId)
    if (!row) return { ...defaultSettings }
    return normalizeSettings(row)
}

export async function saveSettings(userId, patch) {
    if (!userId) return { ...defaultSettings }
    const cur = await getSettings(userId)
    const next = normalizeSettings({ ...cur, ...patch })
    await put(storeSettings, { userId, ...next })
    return next
}

