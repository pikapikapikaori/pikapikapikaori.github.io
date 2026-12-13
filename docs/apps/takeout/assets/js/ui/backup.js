import { sourceContext, isCurrentContext, onSourceChange } from '../source-context.js'
import { storageFor } from '../storage.js'
import { tasksFor } from '../tasks.js'
import { getExternal } from '../external.js'
import { refreshAfterBackup } from '../app.js'
import { startBackup } from '../backup/runner.js'
import { isAbortError } from '../abort.js'
import { escapeHtml, makeMenuButton, paintMenuButton } from '../dom.js'
import { openMenu, closeMenu } from './menu.js'

const modeLabels = { full: '全量备份', incremental: '增量备份' }
let active
let viewSequence = 0

onSourceChange(() => {
    active?.handle?.stop()
    active?.account.dispose()
    active = null
    viewSequence++
})

const current = session => active === session && isCurrentContext(session.context)
const busy = session => !!session.operation || session.account.busy

function createSession() {
    const context = sourceContext()
    const external = getExternal(context.sourceId)
    const session = { context, external, task: null, taskTarget: '', taskSequence: 0, cacheCount: 0,
        operation: '', handle: null, notice: '', logs: [], view: null,
        progress: { index: -1, label: '就绪', done: 0, total: null }, settings: {} }
    for (const [name, key, limits] of [
        ['interval', external.config.requestIntervalKey, external.config.requestIntervalLimits],
        ['maxRetries', external.config.requestRetryKey, external.config.requestRetryLimits],
    ]) {
        let value
        try {
            const stored = localStorage.getItem(external.backupUi.settingKey(key))
            value = stored === null ? limits.fallback : Number(stored)
        } catch {}
        session.settings[name] = Number.isFinite(value) && value >= limits.min && value <= limits.max ? value : limits.fallback
    }
    session.account = external.backupUi.createAccount({
        isCurrent: () => current(session),
        isBusy: () => !!session.operation,
        paint: () => session.view?.paint(),
        refresh: reset => refreshView(session, reset),
        changed: (load = true) => {
            session.taskTarget = ''
            session.task = null
            session.view?.paint()
            if (load) updateTask(session, true).catch(error => showError(session, error))
        },
    })
    return session
}

function showError(session, error) {
    if (!current(session)) return
    session.notice = error.message
    session.view?.paint()
}

async function updateTask(session, restore) {
    const username = session.account.username
    const ticket = ++session.taskSequence
    const storage = storageFor(session.context.sourceId)
    const record = username ? await storage.meta.get(username) : null
    const task = record?.task || null
    const progress = restore ? await session.external.backupUi.restoreTask(task, record) : null
    const count = restore && username ? await storage.items.countByOwner(username) : 0
    if (!current(session) || ticket !== session.taskSequence || username !== session.account.username) return
    session.task = task
    session.taskTarget = username
    if (restore) { session.progress = progress; session.cacheCount = count }
    session.view?.paint()
}

async function refreshView(session, reset = false) {
    if (!current(session)) return
    if (reset) { session.notice = ''; session.logs = []; session.task = null; session.taskTarget = '' }
    if (session.view?.current()) await renderBackup({ isCurrent: session.view.isCurrent })
}

function availability(session) {
    const { account, task } = session
    const idle = !busy(session) && !!account.username && session.taskTarget === account.username
    const start = idle && account.ready && !task?.incomplete
    return { full: start, incremental: start && session.cacheCount > 0,
        resume: idle && account.ready && !!task?.incomplete && task.auth_username === account.authUsername,
        discard: idle && !!task?.incomplete, stop: !!session.handle }
}

export async function renderBackup({ isCurrent }) {
    const session = active || (active = createSession())
    const ticket = ++viewSequence
    if (!session.operation) await session.account.load()
    if (!current(session) || ticket !== viewSequence || !isCurrent()) return
    await updateTask(session, !session.operation)
    if (!current(session) || ticket !== viewSequence || !isCurrent()) return
    closeMenu()
    const main = document.getElementById('main')
    const { config } = session.external
    const modes = config.capabilities.incremental ? ['full', 'incremental'] : ['full']
    main.innerHTML = `
        <div class="backup-head"><h1>备份</h1></div><div class="backup-grid">
            <div class="backup-col" id="backup-account">${session.account.render()}</div>
            <section class="panel"><h2 class="panel-title">请求设置</h2>
                <div class="settings-row"><span>请求间隔</span><span id="interval-slot"></span></div>
                <div class="settings-row"><span>失败后额外重试</span><span id="retry-slot"></span></div>
            </section>
            <section class="panel"><h2 class="panel-title">任务记录</h2><div id="task-record"></div></section>
            <section class="panel"><h2 class="panel-title">执行</h2>
                <div class="stage-strip" id="stage-strip">${config.stageLabels.map((label, index) => `${index ? '<span class="stage-bar"></span>' : ''}<span class="stage-node" data-stage="${index}" title="${escapeHtml(label)}"></span>`).join('')}</div>
                <div class="progress-block"><div class="progress-line"><span id="progress-stage"></span><span id="progress-ratio"></span></div>
                    <div class="progress-bar" id="progress-bar" role="progressbar" aria-label="备份进度"><div class="progress-fill" id="progress-fill"></div></div>
                    <div class="progress-meta"><span id="progress-count"></span></div></div>
                <div class="row-actions">
                    ${modes.map(mode => `<button class="task-btn" data-mode="${mode}">${modeLabels[mode]}</button>`).join('')}
                    <span class="resume-actions"><button class="task-btn" data-mode="resume">继续</button><button class="task-btn" id="b-discard">放弃断点</button></span><button class="task-btn" id="b-stop">停止备份</button>
                </div><div class="form-status" id="run-status" role="status" aria-live="polite"></div>
            </section>
            <section class="panel"><h2 class="panel-title">日志</h2><div class="log" id="backup-log"></div></section>
        </div>`
    const root = main.querySelector('.backup-grid')
    const accountRoot = main.querySelector('#backup-account')
    const byId = id => root.querySelector('#' + id)
    const viewCurrent = () => current(session) && ticket === viewSequence && isCurrent() && root.isConnected
    const settingButtons = []
    const appendLog = line => {
        if (!viewCurrent()) return
        const log = byId('backup-log')
        const atBottom = log.scrollHeight - log.clientHeight - log.scrollTop <= 4
        const element = document.createElement('div')
        element.className = 'log-line is-' + line.type
        element.textContent = '[' + line.time + '] ' + line.message
        log.append(element)
        while (log.children.length > 120) log.firstElementChild.remove()
        if (atBottom) log.scrollTop = log.scrollHeight
    }
    const paint = () => {
        if (!viewCurrent()) return
        const available = availability(session)
        const { task, account, progress } = session
        const state = session.operation === 'running' || session.operation === 'starting' ? '运行中' : task?.incomplete ? '未完成' : task ? '已完成' : '无任务'
        const rows = [
            ['状态', state], ['模式', task ? modeLabels[task.mode] : session.operation ? modeLabels[session.mode] : '—'],
            ['授权与目标', session.external.backupUi.taskAccount(task, account)],
            ['进度', task ? session.external.backupUi.taskCount(task) : '—'],
            ['更新', task ? new Date(task.updated_at).toLocaleString() : '—'],
        ]
        byId('task-record').innerHTML = rows.map(([label, value]) => `<div class="task-row"><span>${label}</span><strong>${escapeHtml(value)}</strong></div>`).join('')
            + (available.resume ? '<p class="hint">可继续该断点。</p>' : '')
        root.querySelectorAll('[data-mode]').forEach(button => { button.disabled = !available[button.dataset.mode] })
        byId('b-discard').disabled = !available.discard
        byId('b-stop').disabled = !available.stop
        settingButtons.forEach(button => { button.disabled = busy(session) })
        account.paint(accountRoot, busy(session))
        root.querySelectorAll('.stage-node').forEach((node, index) => {
            node.classList.toggle('is-done', index < progress.index)
            node.classList.toggle('is-cur', index === progress.index)
        })
        root.querySelectorAll('.stage-bar').forEach((bar, index) => bar.classList.toggle('is-fill', index < progress.index))
        const known = Number.isFinite(progress.total) && progress.total > 0
        const emptyComplete = progress.label === '完成' && progress.total === 0
        const ratio = emptyComplete ? 100 : known ? Math.min(100, Math.round(progress.done / progress.total * 100)) : null
        const count = known ? progress.done + ' / ' + progress.total + ' 条' : progress.total === 0 ? '0 条' : '已完成 ' + progress.done + ' 条'
        const group = progress.group
        byId('progress-stage').textContent = progress.label
        byId('progress-ratio').textContent = ratio === null ? '' : ratio + '%'
        byId('progress-fill').style.width = (ratio ?? 0) + '%'
        byId('progress-count').textContent = group ? group.step + ' / ' + group.steps + ' 组 · ' + group.name + (progress.total === null ? '' : ' ' + count) : count
        const bar = byId('progress-bar')
        bar.setAttribute('aria-valuetext', progress.label + ' · ' + byId('progress-count').textContent)
        for (const [key, value] of [['aria-valuenow', emptyComplete ? 100 : progress.done], ['aria-valuemin', 0], ['aria-valuemax', emptyComplete ? 100 : progress.total]]) {
            if (ratio === null) bar.removeAttribute(key)
            else bar.setAttribute(key, String(value))
        }
        byId('run-status').textContent = session.notice
    }
    session.view = { current: viewCurrent, isCurrent, paint, appendLog }
    session.account.bind(accountRoot)
    for (const [name, key, choices, slot] of [
        ['interval', config.requestIntervalKey, config.requestIntervalOptions, 'interval-slot'],
        ['maxRetries', config.requestRetryKey, config.requestRetryOptions, 'retry-slot'],
    ]) {
        const label = () => choices.find(item => item.value === session.settings[name])?.label || String(session.settings[name])
        const button = makeMenuButton(label())
        settingButtons.push(button)
        byId(slot).append(button)
        const settingName = byId(slot).previousElementSibling.textContent
        button.setAttribute('aria-label', settingName + ' ' + label())
        button.addEventListener('click', () => {
            if (!viewCurrent() || busy(session)) return
            openMenu({ anchor: button, items: choices.map(item => ({ ...item, value: String(item.value) })), current: String(session.settings[name]),
                onPick: value => {
                    if (!viewCurrent() || busy(session)) return
                    session.settings[name] = Number(value)
                    try { localStorage.setItem(session.external.backupUi.settingKey(key), value) } catch {}
                    paintMenuButton(button, label())
                    button.setAttribute('aria-label', settingName + ' ' + label())
                },
            })
        })
    }
    root.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => run(session, button.dataset.mode)))
    byId('b-discard').addEventListener('click', () => discard(session))
    byId('b-stop').addEventListener('click', () => session.handle?.stop())
    session.logs.forEach(appendLog)
    paint()
}

async function discard(session) {
    if (!current(session) || !availability(session).discard) return
    const username = session.account.username
    const taskId = session.task.task_id
    session.operation = 'discarding'
    session.view?.paint()
    try {
        await tasksFor(session.context.sourceId).discardTask(username, taskId)
        if (!current(session)) return
        session.notice = ''
        session.logs = []
    } catch (error) { showError(session, error) } finally {
        if (current(session)) {
            session.operation = ''
            await refreshView(session)
        }
    }
}

async function run(session, mode) {
    if (!current(session) || !availability(session)[mode]) return
    session.mode = mode
    session.operation = 'starting'
    session.notice = ''
    session.logs = []
    session.view?.paint()
    session.view?.current() && document.getElementById('backup-log').replaceChildren()
    try {
        await session.account.load()
        await updateTask(session, true)
        if (!current(session)) return
        const { account, task } = session
        if (!account.ready) throw new Error('没有有效授权，不能开始备份')
        if (mode === 'resume') {
            if (!task?.incomplete) throw new Error('该目标没有可继续的断点')
            if (task.auth_username !== account.authUsername) throw new Error('断点属于授权账号 ' + task.auth_username + '，可先放弃断点再重新开始')
        } else if (task?.incomplete) throw new Error('该目标已有未完成任务，请先继续或放弃断点')
        if (mode === 'incremental' && !session.cacheCount) throw new Error('本机没有该目标的收藏缓存，无法增量备份')
        const username = account.username
        session.operation = 'running'
        session.progress = { index: -1, label: '准备中', done: 0, total: null }
        const handle = startBackup({ sourceId: session.context.sourceId, username, authUsername: account.authUsername,
            mode, ...session.settings, ...session.external.backupUi.runOptions(),
            onStage: (label, total, group) => {
                if (!current(session)) return
                session.progress = session.external.backupUi.stageProgress(label, total, group, session.progress)
                session.view?.paint()
            },
            onProgress: done => {
                if (!current(session)) return
                session.progress.done = done
                session.view?.paint()
                if (session.progress.label !== '完成') updateTask(session, false).catch(error => showError(session, error))
            },
            onLog: (message, type = 'info') => {
                if (!current(session)) return
                const line = { message, type, time: new Date().toLocaleString() }
                session.logs.push(line)
                if (session.logs.length > 120) session.logs.shift()
                session.view?.appendLog(line)
            },
        })
        session.handle = handle
        session.view?.paint()
        await handle.promise
        if (!current(session)) return
        await refreshAfterBackup(username, session.context.sourceId)
        if (current(session)) session.notice = session.external.backupUi.completionNotice
    } catch (error) {
        if (current(session)) session.notice = isAbortError(error) ? session.external.backupUi.stoppedNotice : error.message
    } finally {
        if (current(session)) {
            session.handle = null
            session.operation = ''
            await updateTask(session, true)
            await refreshView(session)
        }
    }
}
