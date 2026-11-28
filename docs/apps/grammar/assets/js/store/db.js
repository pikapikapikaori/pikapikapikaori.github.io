import { storagePrefix, versionPromise } from '../config/config.js'

const dbName = storagePrefix + 'data'
const blockedMessage = '数据库升级被占用，请关闭本站其他标签页后刷新'

export const storeUsers = 'users'
export const storeWords = 'words'
export const storeSettings = 'settings'
export const storeHttpCache = 'httpCache'
export const storeNotes = 'notes'

let _dbPromise = null
let _currentDB = null

function parseDBVersion(projectVersion) {
    const major = Number(String(projectVersion).split('.')[0])
    if (!Number.isInteger(major) || major < 1) {
        throw new Error(`项目版本需以 1 或更大的主版本开头：${projectVersion}`)
    }
    return major
}

function schemaMismatchMessage(dbVersion, projectVersion) {
    return `数据库版本或结构不符（库版本 ${dbVersion}，项目版本 ${projectVersion}），请刷新页面后重试`
}

export function openDB() {
    if (_dbPromise) return _dbPromise

    const opened = versionPromise.then((projectVersion) => new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
            reject(new Error('当前浏览器不支持 IndexedDB'))
            return
        }
        const dbVersion = parseDBVersion(projectVersion)
        let abandoned = false
        let req
        try {
            req = indexedDB.open(dbName, dbVersion)
        } catch (error) {
            reject(error)
            return
        }

        req.onupgradeneeded = (e) => upgrade(req.result, e.oldVersion || 0)
        req.onsuccess = () => {
            const db = req.result
            if (abandoned) {
                db.close()
                return
            }
            const openedVersion = db.version
            if (openedVersion !== dbVersion || !hasSchema(db)) {
                db.close()
                reject(new Error(schemaMismatchMessage(openedVersion, projectVersion)))
                return
            }
            _currentDB = db
            db.onversionchange = () => {
                db.close()
                if (_currentDB === db) {
                    _currentDB = null
                    _dbPromise = null
                }
            }
            resolve(db)
        }
        req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'))
        req.onblocked = () => {
            abandoned = true
            reject(new Error(blockedMessage))
        }
    }))

    _dbPromise = opened.catch((error) => {
        _dbPromise = null
        throw error
    })
    return _dbPromise
}

function upgrade(db, oldVersion) {
    if (oldVersion === 0) {
        createSchema(db)
        return
    }
    migrate(db, oldVersion)
}

function createSchema(db) {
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

function migrate() {   }

function sameKeyPath(actual, expected) {
    const left = Array.isArray(actual) ? actual : [actual]
    const right = Array.isArray(expected) ? expected : [expected]
    return left.length === right.length && left.every((part, index) => part === right[index])
}

function hasIndex(store, name, keyPath) {
    if (!Array.from(store.indexNames).includes(name)) return false
    return sameKeyPath(store.index(name).keyPath, keyPath)
}

function hasSchema(db) {
    const names = Array.from(db.objectStoreNames)
    if (!names.includes(storeUsers)
        || !names.includes(storeWords)
        || !names.includes(storeSettings)
        || !names.includes(storeHttpCache)
        || !names.includes(storeNotes)) return false
    const view = (name) => db.transaction(name, 'readonly').objectStore(name)
    const users = view(storeUsers)
    const words = view(storeWords)
    const settings = view(storeSettings)
    const httpCache = view(storeHttpCache)
    const notes = view(storeNotes)
    return sameKeyPath(users.keyPath, 'id')
        && hasIndex(users, 'name', 'name')
        && sameKeyPath(words.keyPath, 'id')
        && hasIndex(words, 'userId', 'userId')
        && hasIndex(words, 'userId_language', ['userId', 'language'])
        && hasIndex(words, 'uniq_user_lang_lemma_pos', ['userId', 'language', 'lemma', 'pos'])
        && sameKeyPath(settings.keyPath, 'userId')
        && sameKeyPath(httpCache.keyPath, 'key')
        && hasIndex(httpCache, 'storedAt', 'storedAt')
        && sameKeyPath(notes.keyPath, 'id')
        && hasIndex(notes, 'userId', 'userId')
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
    _currentDB = null
    return new Promise((resolve, reject) => {
        const req = indexedDB.deleteDatabase(dbName)
        req.onsuccess = () => resolve(true)
        req.onerror = () => reject(req.error)
        req.onblocked = () => resolve(false)
    })
}
