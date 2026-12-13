import { storageFor } from '../../../js/storage.js'
import { abortError, isAbortError } from '../../../js/abort.js'
import { categories, collectionStatuses, statusLabels, normalizeRequestSettings, stageLabels, pageSize } from './config.js'
import { sessionSnapshot, assertSession, initialize, listCredentials, verifyServerIdentity, currentUser } from './auth.js'
import { normalizeEntry } from './model.js'
import { identity, detailComplete } from './records.js'
import { readPage, readDetail } from './api.js'

export const allScopes = categories.flatMap(category => collectionStatuses.map(status => category.key + ':' + status))
export function createRun(options, signal) {
    return async () => {
        const username = options.username
        const { onStage, onProgress, onLog } = options
        const snapshot = sessionSnapshot()
        const controller = new AbortController()
        const abort = () => controller.abort()
        const parentSignal = signal
        parentSignal?.addEventListener('abort', abort, { once: true })
        snapshot.signal.addEventListener('abort', abort, { once: true })
        if (parentSignal?.aborted || snapshot.signal.aborted) abort()
        signal = controller.signal
        try {
            const scope = [...allScopes].sort()
            const settings = normalizeRequestSettings(options)
            const log = (message, type = 'info') => onLog(message, type)
            log('开始备份三类九组收藏 · 间隔 ' + settings.interval + 'ms · 额外重试 ' + settings.maxRetries + ' 次')
            log('备份目标 ' + username + ' · 授权账号 ' + snapshot.username)
            onStage(stageLabels[0], null)
            const storage = storageFor('douban')
            const check = () => { assertSession(snapshot); if (signal?.aborted) throw abortError() }
            const guard = () => { try { check(); return true } catch { return false } }
            const transactionOptions = { signal, guard }
            check()
            if (!snapshot.username || username !== snapshot.username || !(await listCredentials()).some(item => item.username === username)) throw new Error('请登录本人账号。')
            await initialize({ signal, snapshot })
            check()
            let task
            if (options.mode === 'resume') {
                task = (await storage.meta.get(username))?.task
                if (!task?.incomplete || task.sourceId !== 'douban' || task.auth_username !== username || JSON.stringify(task.scope) !== JSON.stringify(scope)) throw new Error('断点身份或范围不符。')
            } else {
                task = { task_id: crypto.randomUUID(), sourceId: 'douban', username, auth_username: username, mode: options.mode, scope,
                    incomplete: true, stage: 'collections', progress: { done: 0, total: 0 }, updated_at: Date.now() }
                await storage.stagedBackup.begin(username, task, transactionOptions)
            }
            let data = await storage.stagedBackup.load(username, task.task_id)
            if (!data) throw new Error('任务暂存数据缺失。')
            const previous = task.mode === 'incremental'
                ? new Map((await storage.readUserExport(username)).items.map(record => [identity(record), record])) : new Map()
            let requestLabel = ''
            const requestOptions = { signal, snapshot, ...settings,
                onRetry: (attempt, total, delay) => log(requestLabel + '请求失败 · ' + delay + 'ms 后重试 ' + attempt + '/' + total, 'warn'),
            }
            const save = async (start, end) => { check(); await storage.stagedBackup.save(username, task.task_id, data, { ...transactionOptions, start, end }) }
            for (const [position, key] of scope.entries()) {
                const [category, status] = key.split(':')
                let group = data.groups.find(group => group.key === key)
                if (!group) { group = { key, total: null, start: 0, complete: false }; data.groups.push(group) }
                const label = categories.find(item => item.key === category).label + ' ' + statusLabels[category][status]
                if (group.complete) { log(label + '沿用断点 ' + group.start + ' 条'); continue }
                if (group.start < group.total && group.start % pageSize !== 0) {
                    data.records = data.records.filter(item => item.category + ':' + item.status !== key)
                    group.start = 0
                    await save(0, data.records.length)
                }
                const seen = new Set(data.records.map(item => item.category + ':' + item.subject_id))
                requestLabel = label
                onStage(stageLabels[1], group.total, { step: position + 1, steps: scope.length, name: label })
                await onProgress(group.start)
                log('开始读取' + label + ' · 断点 ' + group.start + ' 条')
                while (!group.complete) {
                    check()
                    log(label + '分页起点 ' + group.start)
                    const page = await readPage(username, category, status, group.start, { ...requestOptions, expectedTotal: group.total, seen })
                    check()
                    group.total = page.total
                    for (const record of page.records) {
                        seen.add(record.category + ':' + record.subject_id)
                        const prior = previous.get(identity(record))
                        if (!record.isDeleted && prior && !prior.isDeleted && prior.isEditable !== false && prior.status === record.status) {
                            if (prior.detail !== undefined) record.detail = structuredClone(prior.detail)
                            record.detailReused = true
                        }
                    }
                    const savedCount = data.records.length
                    data.records.push(...page.records)
                    group.start += page.records.length
                    // An empty terminal page independently confirms the declared total.
                    group.complete = page.records.length === 0 && group.start === group.total
                    await save(savedCount, data.records.length)
                    onStage(stageLabels[1], group.total, { step: position + 1, steps: scope.length, name: label })
                    await onProgress(group.start)
                    log(label + '分页完成 ' + group.start + '/' + group.total + ' 条' + (group.complete ? ' · 本组完整' : ''))
                }
            }
            onStage(stageLabels[2], data.records.length)
            let done = data.records.filter(detailComplete).length
            await onProgress(done)
            log('开始读取详情 · 已完成 ' + done + '/' + data.records.length + ' 条')
            for (const [index, record] of data.records.entries()) {
                if (detailComplete(record)) continue
                check()
                requestLabel = '详情 ' + record.category + ':' + record.subject_id
                log('开始读取' + requestLabel)
                record.detail = normalizeEntry({ ...record, detail: await readDetail(record, requestOptions) }).detail
                check()
                await save(index, index + 1)
                await onProgress(++done)
                log('详情完成 ' + done + '/' + data.records.length + ' 条')
            }
            check()
            onStage(stageLabels[3], null)
            await onProgress(data.records.length)
            log('核验授权账号及九组数据完整性')
            await verifyServerIdentity(requestOptions)
            check()
            onStage(stageLabels[4], null)
            await onProgress(data.records.length)
            await storage.stagedBackup.commit(username, task.task_id, { ...transactionOptions, user: currentUser() })
            onStage('完成', data.records.length)
            await onProgress(data.records.length)
            log('备份完成 · 九组收藏共 ' + data.records.length + ' 条及详情已保存', 'success')
        } catch (error) {
            onLog(isAbortError(error) ? '备份已停止，旧备份保持不变。' : '备份失败 · ' + error.message + ' · 旧备份保持不变。', isAbortError(error) ? 'warn' : 'error')
            throw error
        } finally {
            parentSignal?.removeEventListener('abort', abort)
            snapshot.signal.removeEventListener('abort', abort)
        }
    }
}
