import { abortError } from './abort.js'
import { dbName, versionPromise, storeItems, storeMeta, storeCredentials, infoScopes, taskDoneChunkSize } from './config.js'
import { isValidOwner } from './model.js'
import { getExternal } from './external.js'
import { getCurrentSourceId } from './source-context.js'

const blockedMessage = '数据库升级被占用，请关闭本站其他标签页后刷新'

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

const stores = new Map()
export function storageFor(sourceId = getCurrentSourceId()) {
    if (!stores.has(sourceId)) stores.set(sourceId, createStorage(sourceId))
    return stores.get(sourceId)
}

function createStorage(sourceId) {
    function prepareRecord(owner, record, infoScope) {
        const prepared = getExternal(sourceId).records.prepareRecord(owner, record, infoScope)
        if (!prepared.category) throw new Error('条目缺少类别')
        return { ...prepared, sourceId }
    }
    const identity = record => getExternal(sourceId).records.identity(record)
    const keepProgress = (record, prior) => getExternal(sourceId).records.keepProgress(record, prior)
    const splitRecord = record => getExternal(sourceId).records.splitRecord(record)
    const joinRecord = (list, detail) => getExternal(sourceId).records.joinRecord(list, detail)
    const mergeRecords = (prior, record) => getExternal(sourceId).records.mergeRecords(prior, record)
    const isValidSubjectId = id => getExternal(sourceId).model.isValidSubjectId(id)

    const storeTaskList = 'task_list'
    const taskTokenIndex = 'task_id'

    const listKey = ['task_id', 'offset']

    const storeTaskDone = 'task_done'
    const taskStageIndex = 'task_stage'
    const doneKey = ['task_id', 'stage', 'chunk']
    const taskStageKey = ['task_id', 'stage']

    const itemKey = ['owner', 'category', 'subject_id']

    const storeItemDetail = 'item_detail'

    let _dbPromise = null
    let _currentDB = null

    function sameKeyPath(actual, expected) {
        const left = Array.isArray(actual) ? actual : [actual]
        const right = Array.isArray(expected) ? expected : [expected]
        return left.length === right.length && left.every((part, index) => part === right[index])
    }

    function hasIndex(store, name, keyPath) {
        if (!Array.from(store.indexNames).includes(name)) return false
        return sameKeyPath(store.index(name).keyPath, keyPath)
    }

    function createSchema(db) {
        if (!db.objectStoreNames.contains(storeItems)) {
            const store = db.createObjectStore(storeItems, { keyPath: itemKey })
            store.createIndex('owner', 'owner')
        }
        if (!db.objectStoreNames.contains(storeItemDetail)) {
            const store = db.createObjectStore(storeItemDetail, { keyPath: itemKey })
            store.createIndex('owner', 'owner')
        }
        if (!db.objectStoreNames.contains(storeMeta)) {
            db.createObjectStore(storeMeta, { keyPath: 'username' })
        }
        if (!db.objectStoreNames.contains(storeTaskList)) {
            const store = db.createObjectStore(storeTaskList, { keyPath: listKey })
            store.createIndex(taskTokenIndex, taskTokenIndex)
        }
        if (!db.objectStoreNames.contains(storeTaskDone)) {
            const store = db.createObjectStore(storeTaskDone, { keyPath: doneKey })
            store.createIndex(taskTokenIndex, taskTokenIndex)
            store.createIndex(taskStageIndex, taskStageKey)
        }
        if (!db.objectStoreNames.contains(storeCredentials)) {
            db.createObjectStore(storeCredentials, { keyPath: 'username' })
        }
    }

    function migrate() {   }

    function hasSchema(db) {
        const names = Array.from(db.objectStoreNames)
        if (!names.includes(storeItems)
            || !names.includes(storeItemDetail)
            || !names.includes(storeMeta)
            || !names.includes(storeTaskList)
            || !names.includes(storeTaskDone)
            || !names.includes(storeCredentials)) return false
        const view = name => db.transaction(name, 'readonly').objectStore(name)
        const itemStore = view(storeItems)
        const detailStore = view(storeItemDetail)
        const listStore = view(storeTaskList)
        const doneStore = view(storeTaskDone)
        return sameKeyPath(itemStore.keyPath, itemKey)
            && hasIndex(itemStore, 'owner', 'owner')
            && sameKeyPath(detailStore.keyPath, itemKey)
            && hasIndex(detailStore, 'owner', 'owner')
            && sameKeyPath(view(storeMeta).keyPath, 'username')
            && sameKeyPath(listStore.keyPath, listKey)
            && hasIndex(listStore, taskTokenIndex, taskTokenIndex)
            && sameKeyPath(doneStore.keyPath, doneKey)
            && hasIndex(doneStore, taskTokenIndex, taskTokenIndex)
            && hasIndex(doneStore, taskStageIndex, taskStageKey)
            && sameKeyPath(view(storeCredentials).keyPath, 'username')
    }

    function openChecked() {
        return versionPromise.then((projectVersion) => new Promise((resolve, reject) => {
            const dbVersion = parseDBVersion(projectVersion)
            let abandoned = false
            let req
            try {
                req = indexedDB.open(`${dbName}:${sourceId}`, dbVersion)
            } catch (e) {
                reject(e)
                return
            }
            req.onupgradeneeded = (event) => {
                if (event.oldVersion === 0) createSchema(req.result)
                else migrate(req.result, event.oldVersion)
            }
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
                    releaseDB(db)
                }
                db.onclose = () => releaseDB(db)
                resolve(db)
            }
            req.onerror = () => {
                const error = req.error
                reject(error)
            }
            req.onblocked = () => {
                abandoned = true
                reject(new Error(blockedMessage))
            }
        }))
    }

    function releaseDB(db) {
        if (_currentDB !== db) return
        _currentDB = null
        _dbPromise = null
    }

    function openDB() {
        if (_dbPromise) return _dbPromise
        _dbPromise = openChecked().catch(error => {
            _dbPromise = null
            throw error
        })
        return _dbPromise
    }

    function run(storeNames, mode, fn) {
        return openDB().then(db => new Promise((resolve, reject) => {
            const t = db.transaction(storeNames, mode)
            let settled = false
            const fail = error => {
                if (settled) return
                settled = true
                try { t.abort() } catch {}
                reject(error)
            }
            let request
            try {
                request = fn(t, fail)
            } catch (e) {
                fail(e)
                return
            }
            t.oncomplete = () => {
                if (settled) return
                settled = true
                resolve(request?.result)
            }
            t.onerror = event => {
                if (settled) return
                settled = true
                reject(t.error || event?.target?.error)
            }
            t.onabort = () => {
                if (settled) return
                settled = true
                reject(t.error || new Error('IndexedDB transaction aborted'))
            }
        }))
    }

    function requireScope(options) {
        const scope = options?.infoScope
        if (scope !== infoScopes.private && scope !== infoScopes.public) {
            throw new Error('缺少有效的 infoScope')
        }
        return scope
    }

    function requireOwner(owner) {
        if (!isValidOwner(owner)) throw new Error('owner 必须为非空字符串')
    }

    function assertCounts(value, label) {
        if (!value
            || !Number.isInteger(value.done)
            || !Number.isInteger(value.total)
            || value.done < 0
            || value.total < 0
            || value.done > value.total) {
            throw new Error(`${label}必须为非负整数且完成数不超过总数`)
        }
    }

    function validateMetaRecord(record) {
        if (!record || typeof record !== 'object') throw new Error('用户资料格式错误')
        if (!isValidOwner(record.username)) throw new Error('username 必须为非空字符串')
        record.sourceId = sourceId
        assertCounts(record.completeness, '完成度')
        if (record.task?.progress !== undefined) assertCounts(record.task.progress, '任务进度')
        if (record.task?.collection_total !== undefined
            && (!Number.isInteger(record.task.collection_total) || record.task.collection_total < 0)) {
            throw new Error('任务收藏总数必须为非负整数')
        }
        if (record.task?.done_count !== undefined
            && (!Number.isInteger(record.task.done_count) || record.task.done_count < 0)) {
            throw new Error('任务已完成条数必须为非负整数')
        }
    }

    function prepareBatch(owner, records, infoScope) {
        if (!Array.isArray(records)) throw new Error('条目列表格式错误')
        const seen = new Set()
        const out = []
        for (const record of records) {
            const prepared = prepareRecord(owner, record, infoScope)
            if (seen.has(identity(prepared))) {
                throw new Error(`条目批次 subject_id 重复: ${prepared.subject_id}`)
            }
            seen.add(identity(prepared))
            out.push(prepared)
        }
        return out
    }

    function writeRecords(listStore, detailStore, owner, records, infoScope, previousMap) {
        for (const prepared of prepareBatch(owner, records, infoScope)) {
            putSplit(listStore, detailStore, infoScope === infoScopes.public
                ? keepProgress(prepared, previousMap?.get(identity(prepared)))
                : prepared)
        }
    }

    function putSplit(listStore, detailStore, record) {
        const { list, detail } = splitRecord(record)
        listStore.put(list)
        detailStore.put(detail)
    }

    function taskMatches(metaRecord, taskId) {
        const task = metaRecord?.task
        return !!(task && task.task_id === taskId && task.incomplete)
    }

    function validateTaskPage(page) {
        if (!page || typeof page !== 'object') throw new Error('收藏列表分页格式错误')
        if (!page.task_id) throw new Error('收藏列表分页缺少任务令牌')
        if (!Number.isInteger(page.offset) || page.offset < 0) {
            throw new Error('收藏列表分页位置必须为非负整数')
        }
        if (!Array.isArray(page.items) || !page.items.length) {
            throw new Error('收藏列表分页条目格式错误')
        }
        const seen = new Set()
        for (const entry of page.items) {
            if (!entry || typeof entry !== 'object') throw new Error('收藏列表条目格式错误')
            if (!isValidSubjectId(entry.subject_id) || !getExternal(sourceId).records.categoryFor(entry)) {
                throw new Error('收藏条目的 subject_id 类型无效')
            }
            if (seen.has(identity(entry))) {
                throw new Error(`收藏列表分页内 subject_id 重复: ${entry.subject_id}`)
            }
            seen.add(identity(entry))
        }
    }

    function dropTaskDone(t, taskId) {
        if (!taskId) return
        const store = t.objectStore(storeTaskDone)
        const req = store.index(taskTokenIndex).openCursor(IDBKeyRange.only(taskId))
        req.onsuccess = () => {
            const cursor = req.result
            if (!cursor) return
            store.delete(cursor.primaryKey)
            cursor.continue()
        }
    }

    function dropTaskPages(t, taskId) {
        if (!taskId) return
        const store = t.objectStore(storeTaskList)
        const req = store.index(taskTokenIndex).openCursor(IDBKeyRange.only(taskId))
        req.onsuccess = () => {
            const cursor = req.result
            if (!cursor) return
            store.delete(cursor.primaryKey)
            cursor.continue()
        }
    }

    function dropTaskData(t, taskId) {
        if (!taskId) return
        dropTaskPages(t, taskId)
        dropTaskDone(t, taskId)
    }

    function appendDoneSubject(t, fail, task, subjectId) {
        const count = Number.isInteger(task.done_count) && task.done_count >= 0 ? task.done_count : 0
        const chunk = Math.floor(count / taskDoneChunkSize)
        const store = t.objectStore(storeTaskDone)
        const key = [task.task_id, task.stage, chunk]
        task.done_count = count + 1
        if (count % taskDoneChunkSize === 0) {
            store.put({ task_id: task.task_id, stage: task.stage, chunk, ids: [subjectId] })
            return
        }
        const req = store.get(key)
        req.onsuccess = () => {
            try {
                const ids = Array.isArray(req.result?.ids) ? req.result.ids.slice() : []
                if (!ids.includes(subjectId)) ids.push(subjectId)
                store.put({ task_id: task.task_id, stage: task.stage, chunk, ids })
            } catch (e) {
                fail(e)
            }
        }
    }

    const taskList = {
        put(username, taskId, offset, entries) {
            requireOwner(username)
            if (!taskId) throw new Error('缺少任务令牌')
            const page = { sourceId, username, task_id: taskId, offset, items: entries }
            let written = false
            return run([storeTaskList, storeMeta], 'readwrite', (t, fail) => {
                validateTaskPage(page)
                const store = t.objectStore(storeTaskList)
                let storedPages = null
                let current = false
                const write = () => {
                    if (!storedPages || !current) return
                    try {
                        const seen = new Set()
                        for (const stored of storedPages) {
                            if (stored.offset === offset) continue
                            for (const item of stored.items || []) seen.add(identity(item))
                        }
                        for (const item of page.items) {
                            if (seen.has(identity(item))) {
                                throw new Error(`收藏列表 subject_id 与已存分页重复: ${item.subject_id}`)
                            }
                        }
                        store.put(page)
                        written = true
                    } catch (e) {
                        fail(e)
                    }
                }
                const check = t.objectStore(storeMeta).get(username)
                check.onsuccess = () => {
                    current = taskMatches(check.result, taskId)
                    write()
                }
                const pages = store.index(taskTokenIndex).getAll(IDBKeyRange.only(taskId))
                pages.onsuccess = () => {
                    storedPages = pages.result || []
                    write()
                }
                return {
                    get result() {
                        return written
                    },
                }
            })
        },

        read(taskId) {
            if (!taskId) throw new Error('缺少任务令牌')
            return run([storeTaskList], 'readonly', t =>
                t.objectStore(storeTaskList)
                    .index(taskTokenIndex).getAll(IDBKeyRange.only(taskId)))
                .then(pages => pages.slice().sort((a, b) => a.offset - b.offset))
        },
    }

    const taskDone = {
        read(taskId, stage) {
            if (!taskId) throw new Error('缺少任务令牌')
            if (!stage) throw new Error('缺少任务阶段')
            return run([storeTaskDone], 'readonly', t =>
                t.objectStore(storeTaskDone)
                    .index(taskStageIndex).getAll(IDBKeyRange.only([taskId, stage])))
                .then(records => {
                    const ids = new Set()
                    for (const record of records) {
                        for (const id of record.ids || []) {
                            if (typeof id !== 'string') continue
                            try {
                                const [category, subjectId] = JSON.parse(id)
                                if (typeof category === 'string' && category && isValidSubjectId(subjectId)) ids.add(id)
                            } catch {}
                        }
                    }
                    return ids
                })
        },
    }

    const items = {
        merge(owner, record, options) {
            requireOwner(owner)
            const infoScope = requireScope(options)
            const taskId = options?.taskId || ''
            const stores = taskId
                ? [storeItems, storeItemDetail, storeMeta]
                : [storeItems, storeItemDetail]
            return run(stores, 'readwrite', (t, fail) => {
                const store = t.objectStore(storeItems)
                const detailStore = t.objectStore(storeItemDetail)
                let prepared
                let current = true
                try {
                    prepared = prepareRecord(owner, record, infoScope)
                } catch (e) {
                    fail(e)
                    return null
                }
                const write = () => {
                    const req = store.get([owner, prepared.category, prepared.subject_id])
                    req.onsuccess = () => {
                        const previous = req.result
                        const detailReq = detailStore.get([owner, prepared.category, prepared.subject_id])
                        detailReq.onsuccess = () => {
                            try {
                                putSplit(store, detailStore,
                                    mergeRecords(joinRecord(previous, detailReq.result), prepared))
                            } catch (e) {
                                fail(e)
                            }
                        }
                    }
                }
                if (taskId) {
                    const check = t.objectStore(storeMeta).get(owner)
                    check.onsuccess = () => {
                        current = taskMatches(check.result, taskId)
                        if (current) write()
                    }
                } else {
                    write()
                }
                return {
                    get result() {
                        return current
                    },
                }
            })
        },

        getByOwner(owner) {
            requireOwner(owner)
            return run([storeItems], 'readonly', t =>
                t.objectStore(storeItems).index('owner').getAll(IDBKeyRange.only(owner)))
        },

        getWithDetail(owner, subjectId, category) {
            requireOwner(owner)
            if (!isValidSubjectId(subjectId) || !category) throw new Error('条目编号或类别无效')
            return run([storeItems, storeItemDetail], 'readonly', t => {
                const listRequest = t.objectStore(storeItems).get([owner, category, subjectId])
                const detailRequest = t.objectStore(storeItemDetail).get([owner, category, subjectId])
                return {
                    get result() {
                        return {
                            record: joinRecord(listRequest.result, detailRequest.result),
                            hasDetail: !!detailRequest.result,
                        }
                    },
                }
            })
        },

        invalidateDetail(owner, subjectId, category) {
            requireOwner(owner)
            if (!isValidSubjectId(subjectId) || !category) throw new Error('条目编号或类别无效')
            return run([storeItems], 'readwrite', (t, fail) => {
                const store = t.objectStore(storeItems)
                const req = store.get([owner, category, subjectId])
                req.onsuccess = () => {
                    try {
                        const record = req.result
                        if (!record) return
                        getExternal(sourceId).records.invalidateDetail(record)
                        store.put(record)
                    } catch (e) {
                        fail(e)
                    }
                }
                return null
            })
        },

        countByOwner(owner) {
            requireOwner(owner)
            return run([storeItems], 'readonly', t =>
                t.objectStore(storeItems).index('owner').count(IDBKeyRange.only(owner)))
        },
    }

    function finalizeBackup(username, {
        taskId, keep, user, completeness, now,
    } = {}) {
        requireOwner(username)
        if (!taskId) throw new Error('缺少任务令牌')
        if (!(keep instanceof Map)) throw new Error('保留条目集合格式错误')
        assertCounts(completeness, '完成度')
        const stamp = Number.isFinite(now) ? now : Date.now()
        return run([storeItems, storeItemDetail, storeMeta, storeTaskList, storeTaskDone], 'readwrite', (t, fail) => {
            const metaStore = t.objectStore(storeMeta)
            const itemStore = t.objectStore(storeItems)
            const detailStore = t.objectStore(storeItemDetail)
            let archived = 0
            let retained = 0
            let current = true
            const check = metaStore.get(username)
            check.onsuccess = () => {
                try {
                    const record = check.result
                    const task = record?.task
                    if (!task || task.task_id !== taskId || !task.incomplete) {
                        current = false
                        return
                    }
                    const complete = () => {
                        try {
                            task.incomplete = false
                            task.updated_at = stamp
                            if (user) record.user = user
                            record.generated_at = Math.floor(stamp / 1000)
                            record.updated_at = stamp
                            record.completeness = {
                                total: completeness.total + retained,
                                done: completeness.done + retained,
                            }
                            validateMetaRecord(record)
                            metaStore.put(record)
                            dropTaskData(t, taskId)
                        } catch (e) {
                            fail(e)
                        }
                    }
                    const kept = new Set()
                    const pending = []
                    const sweepItems = () => {
                        const req = itemStore.index('owner').openCursor(IDBKeyRange.only(username))
                        req.onsuccess = () => {
                            try {
                                const cursor = req.result
                                if (cursor) {
                                    const list = cursor.value
                                    if (keep.has(list.subject_id) && keep.get(list.subject_id) !== list.category) {
                                        itemStore.delete(cursor.primaryKey)
                                        cursor.continue()
                                        return
                                    }
                                    kept.add(identity(list))
                                    if (getExternal(sourceId).records.hasDetailValidity(list)) pending.push(list)
                                    if (keep.has(list.subject_id)) {
                                        if (list.isDeleted) { list.isDeleted = false; cursor.update(list) }
                                    } else {
                                        retained++
                                        if (!list.isDeleted && !(task.info_scope === infoScopes.public && list.private === true)) {
                                            list.isDeleted = true
                                            cursor.update(list)
                                            archived++
                                        }
                                    }
                                    cursor.continue()
                                    return
                                }
                                sweepDetails()
                            } catch (e) {
                                fail(e)
                            }
                        }
                    }
                    const sweepDetails = () => {
                        const detailIds = new Set()
                        const req = detailStore.index('owner').openCursor(IDBKeyRange.only(username))
                        req.onsuccess = () => {
                            try {
                                const cursor = req.result
                                if (cursor) {
                                    const id = identity(cursor.value)
                                    if (kept.has(id)) {
                                        detailIds.add(id)
                                    } else {
                                        detailStore.delete(cursor.primaryKey)
                                    }
                                    cursor.continue()
                                    return
                                }
                                for (const list of pending) {
                                    if (!detailIds.has(identity(list))) {
                                        getExternal(sourceId).records.invalidateDetail(list)
                                        itemStore.put(list)
                                    }
                                }
                                complete()
                            } catch (e) {
                                fail(e)
                            }
                        }
                    }
                    sweepItems()
                } catch (e) {
                    fail(e)
                }
            }
            return {
                get result() {
                    return current ? archived : null
                },
            }
        })
    }

    function readUserExport(username) {
        requireOwner(username)
        return run([storeItems, storeItemDetail, storeMeta], 'readonly', (t, fail) => {
            try {
                const metaRequest = t.objectStore(storeMeta).get(username)
                const itemsRequest = t.objectStore(storeItems)
                    .index('owner').getAll(IDBKeyRange.only(username))
                const detailRequest = t.objectStore(storeItemDetail)
                    .index('owner').getAll(IDBKeyRange.only(username))
                return {
                    get result() {
                        const details = new Map()
                        for (const record of detailRequest.result || []) {
                            details.set(identity(record), record)
                        }
                        return {
                            meta: metaRequest.result || null,
                            items: (itemsRequest.result || []).map(record =>
                                joinRecord(record, details.get(identity(record)))),
                        }
                    },
                }
            } catch (e) {
                fail(e)
                return null
            }
        })
    }

    function replaceUser(username, metaRecord, records, options) {
        requireOwner(username)
        const infoScope = requireScope(options)
        if (!metaRecord || metaRecord.username !== username) throw new Error('用户资料不匹配')
        if (!Array.isArray(records)) throw new Error('条目列表格式错误')
        validateMetaRecord(metaRecord)
        return run([storeItems, storeItemDetail, storeMeta, storeTaskList, storeTaskDone], 'readwrite', (t, fail) => {
            const itemStore = t.objectStore(storeItems)
            const detailStore = t.objectStore(storeItemDetail)
            const metaStore = t.objectStore(storeMeta)
            const previous = infoScope === infoScopes.public ? new Map() : null
            const metaRequest = metaStore.get(username)
            metaRequest.onsuccess = () => {
                try {
                    const previousTaskId = metaRequest.result?.task?.task_id || ''
                    const req = itemStore.index('owner').openCursor(IDBKeyRange.only(username))
                    req.onsuccess = () => {
                        try {
                            const cursor = req.result
                            if (!cursor) {
                                writeRecords(itemStore, detailStore, username, records, infoScope, previous)
                                metaStore.put(metaRecord)
                                dropTaskData(t, previousTaskId)
                                return
                            }
                            const key = cursor.primaryKey
                            const value = cursor.value
                            if (previous) {
                                const detailReq = detailStore.get(key)
                                detailReq.onsuccess = () => {
                                    try {
                                        previous.set(identity(value), joinRecord(value, detailReq.result))
                                        itemStore.delete(key)
                                        detailStore.delete(key)
                                        cursor.continue()
                                    } catch (e) {
                                        fail(e)
                                    }
                                }
                                return
                            }
                            itemStore.delete(key)
                            detailStore.delete(key)
                            cursor.continue()
                        } catch (e) {
                            fail(e)
                        }
                    }
                } catch (e) {
                    fail(e)
                }
            }
        })
    }

    const meta = {
        get(username) {
            return run([storeMeta], 'readonly', t => t.objectStore(storeMeta).get(username))
        },

        put(record) {
            return run([storeMeta], 'readwrite', (t, fail) => {
                try {
                    validateMetaRecord(record)
                    t.objectStore(storeMeta).put(record)
                } catch (e) {
                    fail(e)
                }
            })
        },

        list() {
            return run([storeMeta], 'readonly', t => t.objectStore(storeMeta).getAll())
        },
    }

    const credentials = {
        get(username) {
            return run([storeCredentials], 'readonly', t => t.objectStore(storeCredentials).get(username))
                .then(record => record || null)
        },

        list() {
            return run([storeCredentials], 'readonly', t => t.objectStore(storeCredentials).getAll())
                .then(list => list || [])
        },

        put(record, { signal = null, guard = null } = {}) {
            return openDB().then(db => new Promise((resolve, reject) => {
                const cancelled = () => signal?.aborted || (guard && !guard())
                if (cancelled()) { reject(abortError()); return }
                const transaction = db.transaction([storeCredentials], 'readwrite')
                let cancellation = false
                const cleanup = () => signal?.removeEventListener('abort', cancel)
                const cancel = () => {
                    try {
                        transaction.abort()
                        cancellation = true
                    } catch {}
                }
                transaction.oncomplete = () => { cleanup(); resolve() }
                transaction.onabort = () => {
                    cleanup()
                    reject(cancellation || cancelled() ? abortError() : transaction.error || new Error('凭据保存已中止'))
                }
                transaction.onerror = () => {}
                signal?.addEventListener('abort', cancel, { once: true })
                try {
                    const request = transaction.objectStore(storeCredentials).put({ ...record, sourceId })
                    request.onsuccess = () => { if (cancelled()) cancel() }
                    if (cancelled()) cancel()
                } catch (error) {
                    cleanup()
                    try { transaction.abort() } catch {}
                    reject(error)
                }
            }))
        },

        remove(username) {
            return run([storeCredentials], 'readwrite', (t, fail) => {
                try {
                    t.objectStore(storeCredentials).delete(username)
                } catch (e) {
                    fail(e)
                }
            })
        },
    }

    function taskContext(t, fail, record) {
        return {
            appendDone(subjectId) {
                const task = record?.task
                if (!task) throw new Error('没有可记录的任务')
                appendDoneSubject(t, fail, task, subjectId)
            },
            resetDone() {
                const task = record?.task
                if (!task) return
                task.done_count = 0
            },
        }
    }

    function updateMeta(username, mutate) {
        requireOwner(username)
        let value
        return run([storeMeta, storeTaskList, storeTaskDone], 'readwrite', (t, fail) => {
            const store = t.objectStore(storeMeta)
            const req = store.get(username)
            req.onsuccess = () => {
                try {
                    const previousTaskId = req.result?.task?.task_id || ''
                    const change = mutate(req.result, taskContext(t, fail, req.result))
                    if (!change || typeof change !== 'object' || Array.isArray(change)) {
                        throw new Error('修改函数必须同步返回对象')
                    }
                    if (change.record) {
                        validateMetaRecord(change.record)
                        store.put(change.record)
                        const nextTaskId = change.record.task?.task_id || ''
                        if (previousTaskId && previousTaskId !== nextTaskId) {
                            dropTaskData(t, previousTaskId)
                        }
                    }
                    value = change.value
                } catch (e) {
                    fail(e)
                }
            }
        }).then(() => value)
    }

    function minimalMetaRecord(record) {
        const username = record.username
        const user = record.user && typeof record.user === 'object'
            ? { ...record.user, username }
            : { username }
        return {
            sourceId,
            username,
            user,
            generated_at: 0,
            updated_at: Date.now(),
            completeness: { total: 0, done: 0 },
            task: null,
        }
    }

    async function clearCachedData() {
        await run([storeItems, storeItemDetail, storeMeta, storeTaskList, storeTaskDone, storeCredentials], 'readwrite', t => {
            const itemStore = t.objectStore(storeItems)
            const metaStore = t.objectStore(storeMeta)
            const credentialStore = t.objectStore(storeCredentials)
            const credentialsRequest = credentialStore.getAll()
            const metaRequest = metaStore.getAll()
            let credentials = null
            let metas = null

            const settle = () => {
                if (!credentials || !metas) return
                const names = new Set(credentials.map(record => record.username).filter(Boolean))
                for (const record of metas) {
                    if (names.has(record.username)) metaStore.put(minimalMetaRecord(record))
                    else metaStore.delete(record.username)
                }
                const known = new Set(metas.map(record => record.username))
                for (const name of names) {
                    if (!known.has(name)) metaStore.put(minimalMetaRecord({ username: name }))
                }
            }

            credentialsRequest.onsuccess = () => {
                credentials = credentialsRequest.result || []
                settle()
            }
            metaRequest.onsuccess = () => {
                metas = metaRequest.result || []
                settle()
            }
            itemStore.clear()
            t.objectStore(storeItemDetail).clear()
            t.objectStore(storeTaskList).clear()
            t.objectStore(storeTaskDone).clear()
        })
    }
    function stageTransaction(username, options, action) {
        return run([storeItems, storeItemDetail, storeMeta, storeTaskList], 'readwrite', (transaction, fail) => {
            const check = () => {
                if (options.signal?.aborted || options.guard && !options.guard()) throw abortError()
            }
            check()
            const abort = () => fail(abortError())
            options.signal?.addEventListener('abort', abort, { once: true })
            transaction.addEventListener('complete', () => options.signal?.removeEventListener('abort', abort))
            transaction.addEventListener('abort', () => options.signal?.removeEventListener('abort', abort))
            const metaStore = transaction.objectStore(storeMeta)
            const staged = transaction.objectStore(storeTaskList)
            const request = metaStore.get(username)
            request.onsuccess = () => {
                try { check(); action({ transaction, metaStore, staged, record: request.result, check, fail }) } catch (error) { fail(error) }
            }
        })
    }
    function assembleStage(rows) {
        const header = rows.find(row => row.offset === 0)
        if (!header) return null
        const records = rows.filter(row => row.offset > 0).sort((a, b) => a.offset - b.offset)
        if (records.length !== header.recordCount || records.some((row, index) => row.offset !== index + 1)) throw new Error('任务暂存条目缺失。')
        return { ...header, records: records.map(row => row.record) }
    }
    const stagedBackup = {
        async begin(username, task, options = {}) {
            requireOwner(username)
            const config = getExternal(sourceId).config
            const validScope = new Set(config.categories.flatMap(category => config.collectionStatuses.map(status => category.key + ':' + status)))
            if (task.sourceId !== sourceId || task.username !== username || task.auth_username !== username || !task.incomplete || !task.task_id
                || !Array.isArray(task.scope) || !task.scope.length || new Set(task.scope).size !== task.scope.length || task.scope.some(key => !validScope.has(key))) throw new Error('备份任务身份或范围无效。')
            return stageTransaction(username, options, ({ transaction, metaStore, staged, record }) => {
                if (record?.task?.incomplete && !options.restart) throw new Error('已有未完成任务，请继续或放弃。')
                const next = { ...(record || { stagingOnly: true }), username, user: record?.user || { username }, completeness: record?.completeness || { done: 0, total: 0 }, task }
                if (record?.task?.task_id) dropTaskPages(transaction, record.task.task_id)
                metaStore.put(next)
                staged.put({ task_id: task.task_id, offset: 0, sourceId, owner: username, scope: task.scope, groups: [], recordCount: 0 })
            })
        },
        load(username, taskId) {
            return run([storeMeta, storeTaskList], 'readonly', (transaction, fail) => {
                const result = { result: null }
                const request = transaction.objectStore(storeMeta).get(username)
                request.onsuccess = () => {
                    if (request.result?.task?.task_id !== taskId || !request.result.task.incomplete) { fail(new Error('任务已被替换。')); return }
                    const staged = transaction.objectStore(storeTaskList).index(taskTokenIndex).getAll(IDBKeyRange.only(taskId))
                    staged.onsuccess = () => { try { result.result = assembleStage(staged.result) } catch (error) { fail(error) } }
                }
                return result
            })
        },
        save(username, taskId, data, options = {}) {
            return stageTransaction(username, options, ({ metaStore, staged, record }) => {
                if (record?.task?.task_id !== taskId || !record.task.incomplete || data.sourceId !== sourceId
                    || data.owner !== username || JSON.stringify(data.scope) !== JSON.stringify(record.task.scope)) throw new Error('任务已被替换或范围不符。')
                const start = options.start ?? 0
                const end = options.end ?? data.records.length
                if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > data.records.length) throw new Error('暂存范围无效。')
                staged.delete(IDBKeyRange.bound([taskId, data.records.length + 1], [taskId, Infinity]))
                staged.put({ task_id: taskId, offset: 0, sourceId, owner: username, scope: data.scope, groups: data.groups, recordCount: data.records.length })
                for (let index = start; index < end; index++) staged.put({ task_id: taskId, offset: index + 1, record: data.records[index] })
                const completedGroups = data.groups.filter(group => group.complete).length
                const collectionsComplete = completedGroups === data.scope.length
                record.task.stage = collectionsComplete ? 'details' : 'collections'
                record.task.progress = collectionsComplete
                    ? { done: data.records.filter(getExternal(sourceId).records.detailComplete).length, total: data.records.length }
                    : { done: completedGroups, total: data.scope.length }
                record.task.updated_at = Date.now()
                metaStore.put(record)
            })
        },
        commit(username, taskId, options = {}) {
            const user = options.user === undefined ? undefined : structuredClone(options.user)
            if (user !== undefined && (!user || user.username !== username || (user.id !== undefined && String(user.id) !== username))) throw new Error('备份用户身份不符。')
            return stageTransaction(username, options, ({ transaction, metaStore, staged, record, check, fail }) => {
                if (record?.task?.task_id !== taskId || !record.task.incomplete || record.task.sourceId !== sourceId
                    || record.task.auth_username !== username) throw new Error('任务身份已变化。')
                const request = staged.index(taskTokenIndex).getAll(IDBKeyRange.only(taskId))
                request.onsuccess = () => {
                    try {
                        check()
                        const data = assembleStage(request.result)
                        if (!data || data.sourceId !== sourceId || data.owner !== username
                            || JSON.stringify(data.scope) !== JSON.stringify(record.task.scope)
                            || data.groups.length !== data.scope.length) throw new Error('备份范围尚未完整。')
                        const scope = new Set(data.scope)
                        if (!data.records.every(getExternal(sourceId).records.detailComplete)) throw new Error('备份详情尚未完成。')
                        const records = prepareBatch(username, data.records, infoScopes.private)
                        const seen = new Set()
                        for (const item of records) {
                            const key = identity(item)
                            if (!scope.has(item.category + ':' + item.status) || seen.has(key)) throw new Error('备份条目不完整或重复。')
                            seen.add(key)
                        }
                        for (const group of data.groups) {
                            if (!scope.has(group.key) || !group.complete || group.total !== data.records.filter(item => item.category + ':' + item.status === group.key).length) throw new Error('备份数量不符。')
                        }
                        if (new Set(data.groups.map(group => group.key)).size !== scope.size) throw new Error('备份范围重复。')
                        const itemStore = transaction.objectStore(storeItems)
                        const detailStore = transaction.objectStore(storeItemDetail)
                        const cursorRequest = itemStore.index('owner').openCursor(IDBKeyRange.only(username))
                        const incoming = new Map(records.map(item => [identity(item), item]))
                        let retained = 0
                        cursorRequest.onsuccess = () => {
                            try {
                                check()
                                const cursor = cursorRequest.result
                                if (cursor) {
                                    const previous = cursor.value
                                    const key = identity(previous)
                                    const item = incoming.get(key)
                                    if (item?.isDeleted) {
                                        const request = detailStore.get(cursor.primaryKey)
                                        request.onsuccess = () => {
                                            try {
                                                check()
                                                incoming.set(key, mergeRecords(joinRecord(previous, request.result), item))
                                                cursor.continue()
                                            } catch (error) { fail(error) }
                                        }
                                        return
                                    }
                                    if (!item) {
                                        retained++
                                        if (scope.has(previous.category + ':' + previous.status) && !previous.isDeleted) {
                                            previous.isDeleted = true
                                            cursor.update(previous)
                                        }
                                    }
                                    cursor.continue()
                                    return
                                }
                                writeRecords(itemStore, detailStore, username, [...incoming.values()], infoScopes.private, null)
                                delete record.stagingOnly
                                if (user !== undefined) record.user = user
                                record.task.incomplete = false
                                record.task.progress = { done: data.records.length, total: data.records.length }
                                record.task.updated_at = Date.now()
                                record.generated_at = new Date().toISOString()
                                record.completeness = { done: retained + data.records.length, total: retained + data.records.length }
                                const finalWrite = metaStore.put(record)
                                finalWrite.onsuccess = () => { try { check() } catch (error) { fail(error) } }
                                dropTaskPages(transaction, taskId)
                            } catch (error) { fail(error) }
                        }
                    } catch (error) { fail(error) }
                }
            })
        },
    }

    return Object.freeze({ stagedBackup, taskList, taskDone, items, finalizeBackup, readUserExport, replaceUser, meta, credentials, updateMeta, clearCachedData })
}

export const items = {
    merge(...args) { return storageFor().items.merge(...args) },
    getByOwner(...args) { return storageFor().items.getByOwner(...args) },
    getWithDetail(...args) { return storageFor().items.getWithDetail(...args) },
    invalidateDetail(...args) { return storageFor().items.invalidateDetail(...args) },
    countByOwner(...args) { return storageFor().items.countByOwner(...args) },
}

export const meta = {
    get(...args) { return storageFor().meta.get(...args) },
    put(...args) { return storageFor().meta.put(...args) },
    list(...args) { return storageFor().meta.list(...args) },
}

export const credentials = {
    get(...args) { return storageFor().credentials.get(...args) },
    list(...args) { return storageFor().credentials.list(...args) },
    put(...args) { return storageFor().credentials.put(...args) },
    remove(...args) { return storageFor().credentials.remove(...args) },
}

export const taskList = {
    put(...args) { return storageFor().taskList.put(...args) },
    read(...args) { return storageFor().taskList.read(...args) },
}

export const taskDone = {
    read(...args) { return storageFor().taskDone.read(...args) },
}

export function finalizeBackup(...args) { return storageFor().finalizeBackup(...args) }

export function readUserExport(...args) { return storageFor().readUserExport(...args) }

export function replaceUser(...args) { return storageFor().replaceUser(...args) }

export function updateMeta(...args) { return storageFor().updateMeta(...args) }

export function clearCachedData(...args) { return storageFor().clearCachedData(...args) }
