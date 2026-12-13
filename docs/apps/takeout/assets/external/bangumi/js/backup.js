import {
    bgmDataUrl, requestIntervalLimits, requestRetryLimits, taskModes,
    taskStage, taskStages,
} from './config.js'
import { storageFor } from '../../../js/storage.js'
import { infoScopes, taskResume } from '../../../js/config.js'
const { finalizeBackup, items, meta, taskDone, taskList } = storageFor('bangumi')
import {
    tasksFor, infoScopeFor,
} from '../../../js/tasks.js'
const { advanceTask, beginTask } = tasksFor('bangumi')
import { abortError, isAbortError } from '../../../js/abort.js'
import { getExternal } from '../../../js/external.js'

const runModes = taskModes.concat(taskResume)

function clampTo(value, limit) {
    const number = Number(value)
    if (!Number.isFinite(number)) return limit.fallback
    return Math.min(limit.max, Math.max(limit.min, Math.round(number)))
}

function normalizeRequestSettings({ interval, maxRetries } = {}) {
    return {
        interval: clampTo(interval, requestIntervalLimits),
        maxRetries: clampTo(maxRetries, requestRetryLimits),
    }
}

function readDoneIds(task) {
    return taskDone.read(task.task_id, task.stage)
}

function mergeStaticStats(target, source) {
    if (!source) return target
    for (const key of Object.keys(target)) {
        const value = Number(source[key])
        if (Number.isFinite(value) && value > 0) target[key] += value
    }
    return target
}

function staticBroken(stats) {
    if (!stats) return false
    return (stats.manifest_failures || 0) + (stats.chunk_failures || 0) + (stats.parse_failures || 0) > 0
}

function staticEpisodesShort(available, expected) {
    if (!Number.isInteger(expected) || expected <= 0) return false
    if (available === 0) return true
    return expected - available > Math.max(1, Math.ceil(expected / 10))
}

const staticEpisodeNoteLimit = 5

function planItems(list, stored, mode, infoScope) {
    const storedById = new Map()
    for (const record of stored) storedById.set(record.subject_id, record)

    const planned = list.map(entry => ({ ...entry }))
    const needsProgress = new Set()
    if (infoScope !== infoScopes.private) return { items: planned, needsProgress }
    const version = getExternal('bangumi').collectionVersionField
    for (const item of planned) {
        const prior = storedById.get(item.subject_id)
        const reusable = !!prior
            && prior[version] === item[version]
            && prior.progress_at === item[version]
        if (mode === 'full' || !reusable) needsProgress.add(item.subject_id)
    }
    return { items: planned, needsProgress }
}

async function ensureUserRecord(username) {
    const existing = await meta.get(username)
    if (existing) return existing
    const record = {
        username,
        user: { username },
        generated_at: 0,
        updated_at: Date.now(),
        completeness: { total: 0, done: 0 },
        task: null,
    }
    await meta.put(record)
    return record
}

export function createRun(options, signal) {
    const external = getExternal('bangumi')
    const target = String(options.username || '').trim()
    const authUsername = String(options.authUsername || '').trim()
    const mode = options.mode
    const infoScope = infoScopeFor(target, authUsername)
    const settings = normalizeRequestSettings(options)
    const { onStage, onProgress, onLog } = options

    const bgm = external.createBgmSource({
        base: bgmDataUrl,
        signal,
        onStage,
        onProgress,
        onLog,
    })

    let api = null
    let taskId = ''
    let activeMode = mode
    let plan = null
    let cachedRecords = []
    let collectionComplete = false
    let collectionTotal = 0
    const staticStats = {
        subject: external.createStaticStats(), episode: external.createStaticStats(),
    }
    const issues = { progress_bad_response: 0, progress_not_found: 0, episode_skip_types: 0 }
    let episodeShortfall = 0

    function requireTask(task) {
        if (!task) throw new Error('任务记录已变更，本次执行中止')
        return task
    }

    async function openTask() {
        if (mode === taskResume) {
            const task = await beginTask(target, taskResume, { authUsername })
            if (task.info_scope !== infoScope) {
                throw new Error('任务记录的信息范围与当前授权不一致，不能继续')
            }
            if (!taskModes.includes(task.mode)) throw new Error('任务记录的模式无效')
            return task
        }
        return beginTask(target, mode, { authUsername })
    }

    async function saveItem(item) {
        const written = await items.merge(target, item, { infoScope, taskId })
        if (!written) throw new Error('任务记录已变更，本次执行中止')
    }

    async function enterStage(stageName) {
        const task = await advanceTask(target, taskId, {
            stage: stageName,
            position: 0,
            progress: { done: 0, total: 0 },
        })
        requireTask(task)
    }

    async function checkpoint(done, stageName, total, item) {
        const task = await advanceTask(target, taskId, {
            stage: stageName,
            position: done,
            progress: { done, total },
            doneSubjectId: item?.subject_id,
            doneCategory: item ? external.records.categoryFor(item) : undefined,
        })
        requireTask(task)
    }

    async function fetchCollections(task) {
        let total = task.collection_total
        let list = []
        const pages = await taskList.read(taskId)
        for (const page of pages) {
            if (page.offset !== list.length) {
                throw new Error(`收藏列表断点分页不连续: ${page.offset}/${list.length}`)
            }
            list = list.concat(page.items)
        }
        if (Number.isInteger(total) && list.length > total) {
            throw new Error(`收藏列表条数异常: ${list.length}/${total}`)
        }
        if (task.stage !== taskStage.collections) {
            if (!Number.isInteger(total)) throw new Error('任务缺少收藏列表总数')
            if (list.length !== total) throw new Error(`收藏列表断点不完整: ${list.length}/${total}`)
            onLog(`收藏列表沿用任务记录: ${list.length} 条`, 'info')
            collectionComplete = true
            collectionTotal = total
            return list
        }

        const limit = 30

        async function savePage(pageTotal, pageItems, nextList) {
            if (pageItems.length) {
                const written = await taskList.put(target, taskId,
                    nextList.length - pageItems.length, pageItems)
                if (!written) throw new Error('任务记录已变更，本次执行中止')
            }
            requireTask(await advanceTask(target, taskId, {
                stage: taskStage.collections,
                collectionTotal: pageTotal,
                position: nextList.length,
                progress: { done: nextList.length, total: pageTotal },
            }))
        }

        if (!Number.isInteger(total)) {
            onStage('拉取收藏列表', 0)
            const first = await api.getUserCollectionsPage(target, 0, limit)
            if (!first || !Array.isArray(first.data) || !Number.isInteger(first.total)) {
                throw new Error('收藏列表响应异常: ' + JSON.stringify(first).slice(0, 200))
            }
            total = first.total
            list = first.data.slice()
            if (list.length > total) {
                throw new Error(`收藏列表条数异常: ${list.length}/${total}`)
            }
            await savePage(total, list, list)
            onStage('拉取收藏列表', total)
            onProgress(list.length)
        } else if (list.length < total) {
            onStage('拉取收藏列表', total)
            onLog(`收藏列表断点: ${list.length}/${total} 条`, 'warn')
            onProgress(list.length)
        } else {
            onLog(`收藏列表已完整: ${list.length} 条`, 'info')
        }

        while (list.length < total) {
            if (signal.aborted) throw abortError()
            const offset = list.length
            const page = await api.getUserCollectionsPage(target, offset, limit)
            if (!page || !Array.isArray(page.data)) {
                throw new Error('收藏列表分页响应异常: ' + JSON.stringify(page).slice(0, 200))
            }
            if (!page.data.length) {
                throw new Error(`收藏列表分页为空，已取 ${list.length}/${total}`)
            }
            const next = list.concat(page.data)
            if (next.length > total) {
                throw new Error(`收藏列表条数异常: ${next.length}/${total}`)
            }
            list = next
            await savePage(total, page.data, list)
            onProgress(list.length)
        }
        const seen = new Set()
        for (const entry of list) {
            const subjectId = entry?.subject_id
            if (!Number.isInteger(subjectId) || subjectId <= 0) {
                throw new Error(`收藏列表 subject_id 类型无效: ${String(subjectId)}`)
            }
            if (seen.has(subjectId)) {
                throw new Error(`收藏列表 subject_id 不唯一: ${subjectId}`)
            }
            seen.add(subjectId)
        }
        collectionComplete = true
        collectionTotal = total
        onLog(`收藏列表: ${list.length} 条`, 'success')
        return list
    }

    function applyStaticSubjects(pending, data) {
        let filled = 0
        for (const item of pending) {
            if (item.subject_data != null) continue
            if (!data.has(item.subject_id)) continue
            item.subject_data = data.get(item.subject_id)
            filled += 1
        }
        return filled
    }

    function applyStaticEpisodes(pending, data) {
        let filled = 0
        for (const item of pending) {
            if (item.ep_data != null) continue
            const episodes = data.get(item.subject_id) || []
            const available = external.mainEpisodeCount(episodes)
            if (staticEpisodesShort(available, item.subject_data?.eps)) {
                episodeShortfall += 1
                if (episodeShortfall <= staticEpisodeNoteLimit) {
                    onLog(`静态分集少于条目话数 subject=${item.subject_id}: 本篇 ${available}/${item.subject_data.eps}，留给接口补取`, 'warn')
                }
                continue
            }
            if (!Object.keys(episodes).length) continue
            item.ep_data = episodes
            filled += 1
        }
        if (episodeShortfall > staticEpisodeNoteLimit) {
            onLog(`静态分集少于条目话数 ${episodeShortfall} 条，已交给接口补取`, 'warn')
        }
        return filled
    }

    async function loadStatic(kind, pending, options) {
        const stats = kind === 'subject' ? staticStats.subject : staticStats.episode
        const label = kind === 'subject' ? '条目' : '分集'
        try {
            let filled = 0
            let readStats = null
            let data = null
            if (kind === 'subject') {
                const ids = pending
                    .filter(item => item.subject_data == null)
                    .map(item => item.subject_id)
                const result = await bgm.readSubjects(ids, options)
                readStats = result?.stats
                data = result?.data
            } else {
                const ids = pending
                    .filter(item => item.ep_data == null)
                    .map(item => item.subject_id)
                const result = await bgm.readEpisodes(ids)
                readStats = result?.stats
                data = result?.data
            }
            if (data != null) {
                filled = kind === 'subject'
                    ? applyStaticSubjects(pending, data)
                    : applyStaticEpisodes(pending, data)
            }
            mergeStaticStats(stats, readStats)
            if (filled > 0) {
                onLog(kind === 'subject'
                    ? `静态数据命中条目 ${filled} 条`
                    : `静态分集数据命中 ${filled} 条`, 'success')
            }
            if (staticBroken(readStats)) {
                const broken = readStats
                onLog(`静态${label}数据不完整：分片失败 ${broken.chunk_failures} · 解析失败 ${broken.parse_failures} · 清单读取失败 ${broken.manifest_failures}`, 'warn')
            }
        } catch (error) {
            if (isAbortError(error)) throw abortError()
            stats.manifest_failures += 1
            onLog(`静态${label}数据不可用: ${error.message}`, 'warn')
        }
    }

    async function runSubjects(doneIds) {
        const todo = plan.items.filter(item => !doneIds.has(external.records.identity(item)))
        if (!todo.length) return
        await loadStatic('subject', todo)

        const total = doneIds.size + todo.length
        let done = doneIds.size
        onStage('拉取条目', total)
        onProgress(done)
        for (const item of todo) {
            if (signal.aborted) throw abortError()
            if (item.subject_data == null) item.subject_data = await api.getSubject(item.subject_id)
            await saveItem(item)
            done += 1
            onProgress(done)
            await checkpoint(done, taskStage.subjects, total, item)
        }
    }

    async function runEpisodes(doneIds) {
        const todo = plan.items.filter(item => !doneIds.has(external.records.identity(item)))
        if (!todo.length) return
        const noDetail = todo.filter(item => item.subject_data == null)
        if (noDetail.length) await loadStatic('subject', noDetail, { countMiss: false })
        await loadStatic('episode', todo)

        const total = doneIds.size + todo.length
        let done = doneIds.size
        onStage('拉取分集', total)
        onProgress(done)
        for (const item of todo) {
            if (signal.aborted) throw abortError()
            if (item.ep_data == null) {
                item.ep_data = await external.fetchEpisodeData(api, item.subject_id, {
                    onSkip: type => {
                        issues.episode_skip_types += 1
                        onLog(`跳过不支持的 episode type=${type}`, 'warn')
                    },
                })
            }
            await saveItem(item)
            done += 1
            onProgress(done)
            await checkpoint(done, taskStage.episodes, total, item)
        }
    }

    async function readProgress(subjectId) {
        try {
            return await external.readProgress(api, target, subjectId)
        } catch (error) {
            if (isAbortError(error)) throw error
            if (error.status === 401) {
                const unauthorized = new Error('访问令牌无效或已过期，请重新登录')
                unauthorized.status = 401
                throw unauthorized
            }
            throw error
        }
    }

    async function runProgress(doneIds) {
        if (infoScope !== infoScopes.private) {
            onLog('公开数据不拉取逐集进度', 'info')
            return
        }
        const pending = plan.items.filter(item => plan.needsProgress.has(item.subject_id))
        if (!pending.length) return
        const todo = pending.filter(item => !doneIds.has(external.records.identity(item)))
        if (!todo.length) return
        const total = doneIds.size + todo.length
        let done = doneIds.size
        onStage('拉取观看进度', total)
        onProgress(done)
        for (const item of todo) {
            if (signal.aborted) throw abortError()
            const outcome = await readProgress(item.subject_id)
            if (outcome.ok) {
                item.progress = outcome.progress
                await saveItem(item)
            } else if (outcome.status === 404) {
                issues.progress_not_found += 1
                onLog(`进度接口返回 404，未写入 subject=${item.subject_id}`, 'warn')
            } else {
                issues.progress_bad_response += 1
                onLog(`进度返回体异常，未写入 subject=${item.subject_id}`, 'warn')
            }
            done += 1
            onProgress(done)
            await checkpoint(done, taskStage.progress, total,
                outcome.ok ? item : undefined)
        }
    }

    async function resolveUserInfo() {
        try {
            const info = await api.getUserInfo(target)
            if (info && info.username) return info
            onLog(`获取 ${target} 的账号信息失败: 响应缺少 username，保留原有资料`, 'warn')
        } catch (error) {
            if (isAbortError(error) || signal.aborted) throw abortError()
            onLog(`获取 ${target} 的账号信息失败: ${error.message}，保留原有资料`, 'warn')
        }
        return null
    }

    async function runFinalize() {
        if (signal.aborted) throw abortError()
        requireTask(await advanceTask(target, taskId, {}))
        if (!collectionComplete || plan.items.length !== collectionTotal) {
            throw new Error(`收藏列表不完整，已中止收尾: ${plan.items.length}/${collectionTotal}`)
        }
        onStage('收尾合并', 2)
        const userInfo = await resolveUserInfo()
        if (signal.aborted) throw abortError()
        const kept = new Map(plan.items.map(item => [item.subject_id, external.records.categoryFor(item)]))
        const archived = await finalizeBackup(target, {
            taskId,
            keep: kept,
            user: userInfo,
            completeness: { total: plan.items.length, done: plan.items.length },
        })
        if (archived === null) throw new Error('任务记录已变更，本次执行中止')
        if (archived > 0) onLog(`已保留 ${archived} 条已删除条目`, 'warn')
        onLog(`备份完成: ${plan.items.length} 条`, 'success')
        onProgress(2)
        return archived
    }

    async function execute() {
        const token = await external.requireAccessToken(authUsername, { signal })
        api = new external.BangumiApi({
            token,
            interval: settings.interval,
            maxRetries: settings.maxRetries,
            signal,
            onLog,
            onRetry: (message, attempt, total, delay) => {
                const seconds = Math.round((Number(delay) || external.retryWaitMs) / 1000)
                onLog(`${message} — ${seconds}s 后重试 (${attempt}/${total})`, 'warn')
            },
            onUnauthorized: () => external.refreshAccessToken(authUsername, { signal }),
        })

        await ensureUserRecord(target)
        const task = await openTask()
        taskId = task.task_id
        activeMode = mode === taskResume ? task.mode : mode
        onLog(`开始 ${activeMode === 'full' ? '全量' : '增量'}备份 ${target} · 间隔 ${settings.interval}ms · 重试 ${settings.maxRetries} 次`)
        onLog(`授权身份 ${authUsername} · 信息范围 ${infoScope === infoScopes.private ? '私有' : '公开'}`)

        if (!taskStages.includes(task.stage)) throw new Error('任务阶段无效')
        let currentStage = task.stage
        let doneIds = await readDoneIds(task)

        const list = await fetchCollections(task)
        cachedRecords = await items.getByOwner(target)
        plan = planItems(list, cachedRecords, activeMode, infoScope)
        onLog(`收藏列表 ${list.length} 条 · 本地记录 ${cachedRecords.length} 条`)
        onLog(`续传阶段 ${currentStage} · 本阶段已完成 ${doneIds.size} 条`)

        if (currentStage === taskStage.collections) {
            currentStage = taskStage.subjects
            doneIds = new Set()
            await enterStage(currentStage)
        }
        if (currentStage === taskStage.subjects) {
            await runSubjects(doneIds)
            currentStage = taskStage.episodes
            doneIds = new Set()
            await enterStage(currentStage)
        }
        if (currentStage === taskStage.episodes) {
            await runEpisodes(doneIds)
            currentStage = taskStage.progress
            doneIds = new Set()
            await enterStage(currentStage)
        }
        if (currentStage === taskStage.progress) {
            await runProgress(doneIds)
            currentStage = taskStage.finalize
            doneIds = new Set()
            await enterStage(currentStage)
        }
        const archived = await runFinalize()
        onStage('完成', 1)
        onProgress(1)
        const result = {
            mode: activeMode,
            requestedMode: mode,
            resumed: mode === taskResume,
            count: plan.items.length,
            archived,
            infoScope,
            static: {
                subject: { ...staticStats.subject },
                episode: { ...staticStats.episode },
            },
            issues: { ...issues },
        }
        if (staticBroken(staticStats.subject)) {
            onLog(`静态条目数据不完整，已用接口补齐：分片失败 ${staticStats.subject.chunk_failures} · 解析失败 ${staticStats.subject.parse_failures} · 清单读取失败 ${staticStats.subject.manifest_failures}`, 'warn')
        }
        if (staticBroken(staticStats.episode)) {
            onLog(`静态分集数据不完整，已用接口补齐：分片失败 ${staticStats.episode.chunk_failures} · 解析失败 ${staticStats.episode.parse_failures} · 清单读取失败 ${staticStats.episode.manifest_failures}`, 'warn')
        }
        const unreliable = staticStats.subject.manifest_unreliable + staticStats.episode.manifest_unreliable
        const unreachable = staticStats.subject.snapshot_miss_unreliable + staticStats.episode.snapshot_miss_unreliable
        if (unreliable > 0) {
            const unreachableNote = unreachable > 0 ? ` · 条目与分集合计仍未取得 ${unreachable} 条` : ''
            onLog(`静态清单不可靠，已扫描全部分片：条目 ${staticStats.subject.manifest_unreliable} · 分集 ${staticStats.episode.manifest_unreliable}${unreachableNote}`, 'warn')
        }
        const missedParts = []
        if (staticStats.subject.snapshot_miss > 0) missedParts.push(`条目 ${staticStats.subject.snapshot_miss}`)
        if (staticStats.episode.snapshot_miss > 0) missedParts.push(`缺分集的条目 ${staticStats.episode.snapshot_miss}`)
        if (missedParts.length) {
            onLog(`静态快照未覆盖：${missedParts.join(' · ')}，已交给接口补取`, 'warn')
        }
        if (episodeShortfall > 0) {
            onLog(`静态分集少于条目话数，已用接口补齐：${episodeShortfall} 条`, 'warn')
        }
        return result
    }

    return async function run() {
        if (!target) throw new Error('缺少目标用户名')
        if (!runModes.includes(mode)) throw new Error('未知任务类型')
        bgm.pause()
        try {
            return await execute()
        } finally {
            bgm.close()
        }
    }
}

