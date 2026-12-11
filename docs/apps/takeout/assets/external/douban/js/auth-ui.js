import { escapeHtml, makeMenuButton, paintMenuButton } from '../../../js/dom.js'
import { isAbortError, abortError } from '../../../js/abort.js'
import { sourceContext, isCurrentContext, onSourceChange } from '../../../js/source-context.js'
import { storageFor } from '../../../js/storage.js'
import { startBackup } from '../../../js/backup/runner.js'
import { listCredentials, prepareLogin, submit, logout, cancelPending } from './auth.js'
import { allScopes } from './backup.js'
import { displayAvatarUrl } from './media.js'
import { openMenu, closeMenu } from '../../../js/ui/menu.js'
import { captchaTimeoutMs, smsCooldownMs, captchaHosts, requestIntervalKey, requestRetryKey, requestIntervalOptions, requestRetryOptions, normalizeRequestSettings, stageLabels, categories, statusLabels } from './config.js'

let activeChallenge
let activeController
let runHandle
let sentIdentity = ''
let cooldownUntil = 0
let generation = 0
let viewGeneration = 0
let runNotice = ''
let logs = []
let backupProgress = { index: -1, label: '就绪', done: 0, total: null, group: null }
let backupView = null
function readSettings() {
    try { return normalizeRequestSettings({ interval: localStorage.getItem(requestIntervalKey), maxRetries: localStorage.getItem(requestRetryKey) }) }
    catch { return normalizeRequestSettings() }
}
function stageStripHtml() {
    const parts = []
    for (let i = 0; i < stageLabels.length; i += 1) {
        parts.push(`<span class="stage-node" data-stage="${i}" title="${stageLabels[i]}"></span>`)
        if (i < stageLabels.length - 1) parts.push('<span class="stage-bar"></span>')
    }
    return parts.join('')
}
onSourceChange(() => { generation++; viewGeneration++; activeController?.abort(); activeChallenge?.(); runHandle?.stop(); sentIdentity = ''; logs = []; runNotice = ''; backupProgress = { index: -1, label: '就绪', done: 0, total: null, group: null }; backupView = null; closeMenu() })

function captchaScriptUrl(value) {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash
        || !captchaHosts.includes(url.hostname)) throw new Error('图形验证地址不受支持。')
    return url.href
}
export function challenge(payload, signal) {
    return new Promise((resolve, reject) => {
        let instance
        let script
        let settled = false
        const finish = (error, result) => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            signal?.removeEventListener('abort', abort)
            if (script) { script.onload = null; script.onerror = null; script.remove() }
            try { instance?.destroy?.() } catch {}
            activeChallenge = null
            error ? reject(error) : resolve(result)
        }
        const abort = () => finish(abortError())
        const timer = setTimeout(() => finish(new Error('图形验证已过期，请重新操作。')), captchaTimeoutMs)
        activeChallenge = abort
        signal?.addEventListener('abort', abort, { once: true })
        const open = () => {
            if (signal?.aborted) { abort(); return }
            try {
                instance = new window.TencentCaptcha(String(payload.tc_app_id), result => {
                    if (result.ret !== 0 || typeof result.ticket !== 'string' || !result.ticket || typeof result.randstr !== 'string' || !result.randstr) { finish(new Error('图形验证未完成。')); return }
                    finish(null, { ticket: result.ticket, randstr: result.randstr, tc_app_id: String(payload.tc_app_id) })
                })
                instance.show()
            } catch { finish(new Error('图形验证未完成。')) }
        }
        try {
            const src = captchaScriptUrl(payload.touch_cap_url)
            if (!/^\d+$/.test(String(payload.tc_app_id))) throw new Error('图形验证配置无效。')
            if (signal?.aborted) { abort(); return }
            if (typeof window.TencentCaptcha === 'function') open()
            else {
                script = document.createElement('script')
                script.src = src
                script.onload = open
                script.onerror = () => finish(new Error('图形验证加载失败。'))
                document.head.append(script)
            }
        } catch (error) { finish(error) }
    })
}
export async function renderAcquire({ isCurrent = () => true } = {}) {
    if (activeController || activeChallenge) {
        generation++
        const controller = activeController
        activeController = null
        controller?.abort()
        activeChallenge?.()
        cancelPending()
        sentIdentity = ''
    }
    const view = ++viewGeneration
    const context = sourceContext()
    const current = () => view === viewGeneration && isCurrent() && isCurrentContext(context)
    const main = document.getElementById('main')
    const credentials = await listCredentials()
    if (!current() || !main) return
    const username = credentials[0]?.username || ''
    let task = username ? (await storageFor('douban').meta.get(username))?.task : null
    if (!current()) return
    if (!runHandle) {
        let restored = { index: -1, label: '就绪', done: 0, total: null, group: null }
        if (task?.incomplete) {
            const data = await storageFor('douban').stagedBackup.load(username, task.task_id)
            if (!current()) return
            const position = task.scope.findIndex(key => !data.groups.find(group => group.key === key)?.complete)
            if (position !== -1) {
                const key = task.scope[position]
                const saved = data.groups.find(group => group.key === key)
                const [category, status] = key.split(':')
                restored = { index: 1, label: stageLabels[1], done: saved?.start ?? 0, total: saved?.total ?? null,
                    group: { step: position + 1, steps: task.scope.length, name: categories.find(item => item.key === category).label + ' ' + statusLabels[category][status] } }
                task.stage = 'collections'
                task.progress = { done: data.groups.filter(group => group.complete).length, total: task.scope.length }
            } else {
                restored = { index: 2, label: stageLabels[2], done: data.records.filter(record => record.detail).length, total: data.records.length, group: null }
                task.stage = 'details'
                task.progress = { done: restored.done, total: restored.total }
            }
        } else if (task) {
            restored = { index: stageLabels.length, label: '完成', done: task.progress.done, total: task.progress.total, group: null }
        }
        backupProgress = restored
    }
    let running = !!runHandle
    let busy = running
    const settings = readSettings()
    const avatar = displayAvatarUrl(credentials[0]?.avatar?.small)
    const account = () => `${avatar ? `<img class="avatar" src="${escapeHtml(avatar)}" alt="">` : ''}<span class="d-account-text"><span class="account-name">${escapeHtml(credentials[0]?.nickname || username || '未登录')}</span>${credentials[0]?.nickname ? `<span class="account-sub">${escapeHtml(username)}</span>` : ''}</span>`
    main.innerHTML = `
        <div class="backup-head"><h1>备份</h1></div>
        <div class="backup-grid douban-backup">
            <div class="backup-col">
                <section class="panel"><h2 class="panel-title">备份目标与授权账号</h2>
                    ${username ? `<div class="account-line">${account()}<button class="btn" id="d-logout">退出</button></div>` : `
                    <div class="field-row">
                        <div class="phone-field" role="group" aria-label="手机号">
                            <span class="phone-plus" aria-hidden="true">+</span>
                            <input class="phone-area" id="d-area" value="86" inputmode="numeric" autocomplete="tel-country-code" aria-label="国家代码">
                            <span class="phone-sep" aria-hidden="true"></span>
                            <input class="phone-number" id="d-phone" inputmode="tel" autocomplete="tel-national" placeholder="手机号" aria-label="手机号">
                        </div>
                        <button class="btn" id="d-send">发送短信</button>
                    </div>
                    <div class="field-row">
                        <input id="d-code" inputmode="numeric" autocomplete="one-time-code" placeholder="短信验证码" aria-label="短信验证码">
                        <button class="btn" id="d-verify" disabled>验证登录</button>
                        <button class="btn" id="d-cancel">取消</button>
                    </div>`}
                    <div id="auth-status" class="form-status" role="status" aria-live="polite"></div>
                </section>
                <section class="panel"><h2 class="panel-title">请求设置</h2>
                    <div class="settings-row"><span>请求间隔</span><span id="d-interval-slot"></span></div>
                    <div class="settings-row"><span>失败后额外重试</span><span id="d-retry-slot"></span></div>
                </section>
                <section class="panel"><h2 class="panel-title">任务记录</h2><div id="d-task"></div></section>
            </div>
            <div class="backup-col"><section class="panel"><h2 class="panel-title">执行</h2>
                <div class="stage-strip" id="d-stage-strip">${stageStripHtml()}</div>
                <div class="progress-block">
                    <div class="progress-line"><span id="d-progress-stage"></span><span id="d-progress-ratio"></span></div>
                    <div class="progress-bar" id="d-progress-bar" role="progressbar" aria-label="豆瓣备份进度"><div class="progress-fill" id="d-progress-fill"></div></div>
                    <div class="progress-meta"><span id="d-progress-count"></span></div>
                </div>
                <div class="row-actions"><button class="task-btn" id="b-full" ${username && !task?.incomplete ? '' : 'disabled'}>全量备份</button><button class="task-btn" id="b-resume" ${username && task?.incomplete ? '' : 'disabled'}>继续</button><button class="task-btn" id="d-discard" ${task?.incomplete && !busy ? '' : 'disabled'}>放弃断点</button><button class="task-btn" id="b-stop" ${busy ? '' : 'disabled'}>停止备份</button></div>
                <div id="d-result" class="form-status" role="status">${escapeHtml(runNotice)}</div>
            </section><section class="panel"><h2 class="panel-title">日志</h2><div id="d-log" class="log">${logs.map(line => `<div class="log-line is-${line.type}">${escapeHtml(line.message)}</div>`).join('')}</div></section></div>
        </div>`
    const byId = id => main.querySelector('#' + id)
    const show = text => { if (current()) byId('auth-status').textContent = text }
    const paintTask = () => {
        if (!current()) return
        const state = running ? '运行中' : task?.incomplete ? '未完成' : task ? '已完成' : '无任务'
        const count = task ? task.progress.done + ' / ' + task.progress.total + (task.incomplete && task.stage === 'collections' ? ' 组' : ' 条') : '—'
        byId('d-task').innerHTML = `
            <div class="task-row"><span>状态</span><strong>${state}</strong></div>
            <div class="task-row"><span>模式</span><strong>${task || running ? '全量备份' : '—'}</strong></div>
            <div class="task-row"><span>授权与目标</span><strong>${escapeHtml(username || '—')}</strong></div>
            <div class="task-row"><span>进度</span><strong>${count}</strong></div>
            <div class="task-row"><span>更新</span><strong>${task ? escapeHtml(new Date(task.updated_at).toLocaleString()) : '—'}</strong></div>
            ${task?.incomplete && !busy ? '<p class="hint">可继续该断点。</p>' : ''}
        `
    }
    const paintProgress = () => {
        if (!current()) return
        const { index, label, done, total, group } = backupProgress
        const known = Number.isFinite(total) && total > 0
        const completedEmpty = label === '完成' && total === 0 && done === 0
        const determinate = known || completedEmpty
        const ratio = completedEmpty ? 100 : known ? Math.min(100, Math.round(done / total * 100)) : null
        main.querySelectorAll('#d-stage-strip .stage-node').forEach(node => {
            const position = Number(node.dataset.stage)
            node.classList.toggle('is-done', position < index)
            node.classList.toggle('is-cur', position === index)
        })
        main.querySelectorAll('#d-stage-strip .stage-bar').forEach((bar, position) => bar.classList.toggle('is-fill', position < index))
        byId('d-progress-stage').textContent = label
        byId('d-progress-ratio').textContent = determinate ? ratio + '%' : ''
        byId('d-progress-fill').style.width = determinate ? ratio + '%' : '0%'
        byId('d-progress-count').textContent = group
            ? group.step + ' / ' + group.steps + ' 组 · ' + group.name + (known ? ' ' + done + ' / ' + total + ' 条' : total === 0 ? ' 0 条' : '')
            : completedEmpty ? '0 条' : known ? done + ' / ' + total + ' 条' : '已完成 ' + done + ' 条'
        const bar = byId('d-progress-bar')
        bar.setAttribute('aria-valuetext', label + ' · ' + byId('d-progress-count').textContent)
        for (const [name, value] of [['aria-valuenow', completedEmpty ? 100 : done], ['aria-valuemin', 0], ['aria-valuemax', completedEmpty ? 100 : total]]) {
            if (determinate) bar.setAttribute(name, String(value))
            else bar.removeAttribute(name)
        }
    }
    const addLog = (message, type = 'info') => {
        if (!isCurrentContext(context)) return
        const line = { message: String(message), type: ['info', 'success', 'warn', 'error'].includes(type) ? type : 'info' }
        logs.push(line)
        if (logs.length > 120) logs.shift()
        backupView?.appendLog(line)
    }
    backupView = {
        paintProgress,
        async refreshTask() {
            const record = await storageFor('douban').meta.get(username)
            if (!current()) return
            task = record?.task
            paintTask()
        },
        async refresh() {
            if (current()) await renderAcquire({ isCurrent })
        },
        appendLog(line) {
            if (!current()) return
            const element = document.createElement('div')
            element.className = 'log-line is-' + line.type
            element.textContent = line.message
            const log = byId('d-log')
            const atBottom = log.scrollHeight - log.clientHeight - log.scrollTop <= 4
            log.append(element)
            while (log.children.length > 120) log.firstElementChild.remove()
            if (atBottom) log.scrollTop = log.scrollHeight
        },
    }
    const settingButtons = []
    for (const [name, key, choices, slot] of [
        ['interval', requestIntervalKey, requestIntervalOptions, 'd-interval-slot'],
        ['maxRetries', requestRetryKey, requestRetryOptions, 'd-retry-slot'],
    ]) {
        const label = choices.find(item => item.value === settings[name])?.label || String(settings[name])
        const settingName = byId(slot).previousElementSibling.textContent
        const button = makeMenuButton(label)
        button.setAttribute('aria-label', settingName + ' ' + label)
        settingButtons.push(button)
        byId(slot).append(button)
        button.addEventListener('click', () => {
            if (busy || !current()) return
            openMenu({ anchor: button, items: choices.map(item => ({ ...item, value: String(item.value) })), current: String(settings[name]),
                onPick: value => {
                    if (busy || !current()) return
                    settings[name] = Number(value)
                    try { localStorage.setItem(key, value) } catch {}
                    const label = choices.find(item => item.value === settings[name]).label
                    paintMenuButton(button, label)
                    button.setAttribute('aria-label', settingName + ' ' + label)
                },
            })
        })
    }
    paintProgress()
    const identity = () => (byId('d-area')?.value.trim() || '') + '|' + (byId('d-phone')?.value.trim() || '')
    const paint = () => {
        if (!current()) return
        paintTask()
        for (const id of ['d-area', 'd-phone', 'd-code', 'd-send', 'd-logout', 'd-discard', 'b-full', 'b-resume']) {
            const element = byId(id)
            if (element) element.disabled = busy || (id === 'd-send' && Date.now() < cooldownUntil)
                || (id === 'b-full' && (!username || task?.incomplete)) || (id === 'b-resume' && (!username || !task?.incomplete))
                || (id === 'd-discard' && !task?.incomplete)
        }
        if (byId('d-verify')) byId('d-verify').disabled = busy || sentIdentity !== identity() || !sentIdentity
        for (const button of settingButtons) button.disabled = busy
    }
    const execute = async action => {
        if (busy) return
        busy = true
        const token = ++generation
        const controller = new AbortController()
        activeController = controller
        paint()
        let focusTarget
        try { focusTarget = await action(controller.signal); if (token !== generation || !current()) return } catch (error) {
            if (token === generation && current()) show(isAbortError(error) ? '操作已取消。' : error.message)
        } finally {
            if (token === generation && current()) { busy = false; activeController = null; paint(); if (focusTarget) byId(focusTarget)?.focus() }
        }
    }
    byId('d-send')?.addEventListener('click', () => execute(async signal => {
        const area = byId('d-area').value.trim()
        const number = byId('d-phone').value.trim()
        if (!/^\d{1,4}$/.test(area) || !/^\d{6,15}$/.test(number)) throw new Error('请填写有效手机号。')
        sentIdentity = ''
        const sent = identity()
        await prepareLogin({ signal })
        await submit('request_phone_code', { area_code: area, number, analytics: 'analytics_log' }, { signal, challenge })
        if (!current() || signal.aborted) return
        sentIdentity = sent
        cooldownUntil = Date.now() + smsCooldownMs
        show('短信已发送。')
        setTimeout(paint, smsCooldownMs)
        return 'd-code'
    }))
    byId('d-verify')?.addEventListener('click', () => execute(async signal => {
        if (!sentIdentity || sentIdentity !== identity()) throw new Error('请先发送短信。')
        const code = byId('d-code').value.trim()
        if (!/^\d{4,10}$/.test(code)) throw new Error('请填写短信验证码。')
        await submit('verify_phone_code', { area_code: byId('d-area').value.trim(), number: byId('d-phone').value.trim(), code }, { signal, challenge })
        if (!current() || signal.aborted) return
        byId('d-code').value = ''
        await renderAcquire({ isCurrent })
        const status = main.querySelector('#auth-status')
        if (status) status.textContent = '会话已初始化，请备份后核对。'
        main.querySelector('#b-full')?.focus()
    }))
    for (const id of ['d-area', 'd-phone']) byId(id)?.addEventListener('input', () => { sentIdentity = ''; byId('d-code').value = ''; paint() })
    const phoneArea = byId('d-area')
    const fitPhoneArea = () => {
        if (!phoneArea) return
        const digits = Math.max(1, phoneArea.value.replace(/\D/g, '').length)
        phoneArea.style.width = (digits + 1) + 'ch'
    }
    if (phoneArea) {
        phoneArea.addEventListener('input', fitPhoneArea)
        fitPhoneArea()
    }
    main.querySelector('.phone-field')?.addEventListener('click', event => {
        if (event.target.closest('input')) return
        byId('d-phone')?.focus()
    })
    byId('d-cancel')?.addEventListener('click', () => {
        generation++; activeController?.abort(); activeController = null; activeChallenge?.(); cancelPending(); busy = false; sentIdentity = ''; byId('d-code').value = ''; show('操作已取消。'); paint(); (byId('d-send').disabled ? byId('d-phone') : byId('d-send')).focus()
    })
    byId('d-logout')?.addEventListener('click', async () => { if (busy) return; logout(); sentIdentity = ''; runNotice = ''; logs = []; backupProgress = { index: -1, label: '就绪', done: 0, total: null, group: null }; await renderAcquire({ isCurrent }); main.querySelector('#d-phone')?.focus() })
    byId('d-discard').addEventListener('click', () => execute(async () => {
        const taskId = task.task_id
        const { tasksFor } = await import('../../../js/tasks.js')
        if (!current()) return
        await tasksFor('douban').discardTask(username, taskId)
        if (!isCurrentContext(context)) return
        runNotice = ''
        logs = []
        if (current()) await renderAcquire({ isCurrent })
    }))
    const run = async mode => {
        if (busy) return
        running = true
        busy = true
        runNotice = ''
        logs = []
        paint()
        byId('b-stop').disabled = false
        closeMenu()
        byId('d-log').replaceChildren()
        backupProgress = { index: -1, label: '准备中', done: 0, total: null, group: null }
        paintProgress()
        const app = await import('../../../js/app.js')
        if (!current()) { running = false; busy = false; return }
        const handle = startBackup({ sourceId: 'douban', username, mode, scope: allScopes, ...settings,
            onStage: (label, total, group) => {
                if (!isCurrentContext(context)) return
                if (backupProgress.label !== label || backupProgress.total !== total) backupProgress.done = 0
                backupProgress.label = label
                backupProgress.total = total
                backupProgress.index = label === '完成' ? stageLabels.length : stageLabels.indexOf(label)
                backupProgress.group = group || null
                backupView?.paintProgress()
            },
            onProgress: async done => {
                if (!isCurrentContext(context)) return
                backupProgress.done = done
                backupView?.paintProgress()
                if (backupProgress.label !== '完成') await backupView?.refreshTask()
            },
            onLog: addLog,
        })
        runHandle = handle
        try {
            await handle.promise
            if (!isCurrentContext(context)) return
            await app.refreshAfterBackup(username, 'douban')
            if (!isCurrentContext(context)) return
            runNotice = '三类九组收藏及详情备份完成。'
            if (current()) byId('d-result').textContent = runNotice
        } catch (error) {
            if (!isCurrentContext(context)) return
            backupProgress.label = isAbortError(error) ? '已停止' : '失败'
            backupView?.paintProgress()
            runNotice = isAbortError(error) ? '已停止，旧备份保持不变。' : error.message
            if (current()) byId('d-result').textContent = runNotice
        } finally {
            if (runHandle === handle) runHandle = null
            running = false
            busy = false
            if (isCurrentContext(context)) await backupView?.refresh()
        }
    }
    byId('b-full').addEventListener('click', () => run('full'))
    byId('b-resume').addEventListener('click', () => run('resume'))
    byId('b-stop').addEventListener('click', () => runHandle?.stop())
    paint()
    const log = byId('d-log')
    log.scrollTop = log.scrollHeight
}
