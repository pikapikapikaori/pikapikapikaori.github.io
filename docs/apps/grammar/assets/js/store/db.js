import { storagePrefix } from '../config/config.js'

const dbName = storagePrefix + 'data'
const dbVersion = 1

export const storeUsers = 'users'
export const storeWords = 'words'
export const storeSettings = 'settings'
export const storeHttpCache = 'httpCache'
export const storeNotes = 'notes'

let _dbPromise = null

export function openDB() {
    if (_dbPromise) return _dbPromise

    _dbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
            reject(new Error('当前浏览器不支持 IndexedDB'))
            return
        }
        const req = indexedDB.open(dbName, dbVersion)

        req.onupgradeneeded = (e) => upgrade(req.result, e.oldVersion || 0)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'))
    })

    return _dbPromise
}

function upgrade(db, oldVersion) {
    if (oldVersion >= 1) return

    let s = db.createObjectStore(storeUsers, { keyPath: 'id' })
    s.createIndex('name', 'name', { unique: false })

    s = db.createObjectStore(storeWords, { keyPath: 'id' })
    s.createIndex('userId', 'userId', { unique: false })
    s.createIndex('userId_language', ['userId', 'language'], { unique: false })
    s.createIndex('uniq_user_lang_lemma_pos',
        ['userId', 'language', 'lemma', 'pos'],
        { unique: true }
    )

    db.createObjectStore(storeSettings, { keyPath: 'userId' })

    s = db.createObjectStore(storeHttpCache, { keyPath: 'key' })
    s.createIndex('storedAt', 'storedAt', { unique: false })

    s = db.createObjectStore(storeNotes, { keyPath: 'id' })
    s.createIndex('userId', 'userId', { unique: false })
}

function reqToPromise(req) {
    return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

export async function withStore(storeName, mode, fn) {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        let out
        let tx
        try {
            tx = db.transaction(storeName, mode)
        } catch (err) {
            reject(err)
            return
        }
        tx.oncomplete = () => resolve(out)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error || new Error('事务被中止'))
        try {
            out = fn(tx.objectStore(storeName), tx)
        } catch (err) {
            try { tx.abort() } catch {   }
            reject(err)
        }
    })
}

export async function put(storeName, value) {
    return withStore(storeName, 'readwrite', (s) => reqToPromise(s.put(value)))
}

export async function get(storeName, key) {
    return withStore(storeName, 'readonly', (s) => reqToPromise(s.get(key)))
}

export async function getAll(storeName) {
    return withStore(storeName, 'readonly', (s) => reqToPromise(s.getAll()))
}

export async function getAllByIndex(storeName, indexName, query) {
    return withStore(storeName, 'readonly', (s) => {
        const idx = s.index(indexName)
        return reqToPromise(idx.getAll(query))
    })
}

export async function getOneByIndex(storeName, indexName, query) {
    return withStore(storeName, 'readonly', (s) => {
        const idx = s.index(indexName)
        return reqToPromise(idx.get(query))
    })
}

export async function remove(storeName, key) {
    return withStore(storeName, 'readwrite', (s) => reqToPromise(s.delete(key)))
}

export async function removeByIndex(storeName, indexName, query) {
    return withStore(storeName, 'readwrite', (s) => {
        const idx = s.index(indexName)
        return new Promise((resolve, reject) => {
            const req = idx.openCursor(query)
            let n = 0
            req.onsuccess = () => {
                const cur = req.result
                if (!cur) { resolve(n); return }
                cur.delete()
                n += 1
                cur.continue()
            }
            req.onerror = () => reject(req.error)
        })
    })
}

export async function clearStore(storeName) {
    return withStore(storeName, 'readwrite', (s) => reqToPromise(s.clear()))
}

export async function deleteDB() {
    const db = await openDB()
    db.close()
    _dbPromise = null
    return new Promise((resolve, reject) => {
        const req = indexedDB.deleteDatabase(dbName)
        req.onsuccess = () => resolve(true)
        req.onerror = () => reject(req.error)
        req.onblocked = () => resolve(false)
    })
}
