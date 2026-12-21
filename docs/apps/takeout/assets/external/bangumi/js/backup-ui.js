import { state } from '../../../js/app.js'
import { storageFor } from '../../../js/storage.js'
import { getDefaultSource } from '../../../js/config.js'
import { scopedKey } from '../../../js/source-context.js'
import { escapeHtml, labelAttrs, makeMenuButton, paintMenuButton, unique } from '../../../js/dom.js'
import { openMenu } from '../../../js/ui/menu.js'
import { listCredentials, takeAuthorizationResult } from './auth.js'
import { renderPanel, bindAuth, paintAuth } from './auth-ui.js'
import { stageLabels, stageIndexByName, taskStageIndex, targetPlaceholder } from './config.js'

export const settingKey = key => scopedKey(key, 'bangumi')
export const runOptions = () => ({})
export const completionNotice = '备份完成'
export const stoppedNotice = '已停止，任务保持未完成'
export const taskAccount = (task, account) => (task?.auth_username || account.authUsername || '—') + ' → ' + (task?.username || account.username || '—')
export const taskCount = task => task.progress.done + ' / ' + task.progress.total

export function stageProgress(label, total, group, previous) {
    if (label === '完成') return { index: stageLabels.length, label, done: 1, total: 1 }
    const base = label.split('（')[0]
    const mapped = stageIndexByName[base]
    const index = mapped ?? previous.index
    return { index, name: label, label: mapped === undefined ? label : stageLabels[mapped] + label.slice(base.length),
        done: label === previous.name && index === previous.index ? previous.done : 0, total }
}

export async function restoreTask(task, record) {
    if (!task) return { index: -1, label: '就绪', done: 0, total: null }
    if (!task.incomplete) {
        const total = task.progress.total || record.completeness?.done || task.progress.done
        task.progress = { done: total, total }
        return { index: stageLabels.length, label: '完成', ...task.progress }
    }
    const index = taskStageIndex[task.stage]
    return { index, label: stageLabels[index], ...task.progress }
}

export function createAccount({ isBusy, isCurrent, refresh, changed, paint }) {
    let defaultUsername = ''
    let usernames = []
    let timer
    const account = {
        username: '', authUsername: '', credentials: [], verifying: false, verifyController: null, notice: '',
        get running() { return isBusy() },
        get busy() { return this.verifying },
        get ready() { return this.credentials.some(item => item.username === this.authUsername) },
        async load() {
            const [records, credentials] = await Promise.all([storageFor('bangumi').meta.list(), listCredentials()])
            if (!isCurrent()) return
            this.credentials = credentials
            defaultUsername = getDefaultSource()?.username || ''
            if (!this.username) this.username = state.data?.user?.username || defaultUsername
            usernames = unique([defaultUsername, ...records.map(record => record.username)].filter(Boolean))
            const result = takeAuthorizationResult()
            if (result?.error) this.notice = result.error
            else if (result) { this.authUsername = result.username; this.notice = '已授权 ' + result.username }
            if (!credentials.some(item => item.username === this.authUsername)) {
                this.authUsername = credentials.find(item => item.username === state.data?.user?.username)?.username || credentials[0]?.username || ''
            }
        },
        render() {
            return `<section class="panel"><h2 class="panel-title">备份目标</h2>
                <div class="field field-target"><span class="field-label">username</span><div class="target-control">
                    <span id="target-select-slot"></span><input id="target-input" value="${escapeHtml(this.username)}" placeholder="${escapeHtml(targetPlaceholder)}" autocomplete="off" ${labelAttrs('备份目标 username')}>
                </div></div></section>${renderPanel(this)}`
        },
        bind(root) {
            const current = () => isCurrent() && root.isConnected
            const input = root.querySelector('#target-input')
            const button = makeMenuButton(usernames.includes(this.username) ? this.username : '其他')
            button.id = 'target-select-btn'
            root.querySelector('#target-select-slot').append(button)
            button.addEventListener('click', () => {
                if (isBusy() || this.busy || !current()) return
                openMenu({ anchor: button, items: [{ value: '__other__', label: '其他' }, ...usernames.map(name => ({ value: name, label: name, tag: name === defaultUsername ? '默认' : '' }))], current: usernames.includes(this.username) ? this.username : '__other__',
                    onPick: value => {
                        if (!current() || isBusy() || this.busy) return
                        if (value === '__other__') { paintMenuButton(button, '其他'); input.focus(); return }
                        this.username = value
                        input.value = value
                        paintMenuButton(button, value)
                        changed()
                    },
                })
            })
            input.addEventListener('input', () => {
                this.username = input.value.trim()
                paintMenuButton(button, usernames.includes(this.username) ? this.username : '其他')
                changed(false)
                clearTimeout(timer)
                timer = setTimeout(changed, 250)
            })
            bindAuth(root, this, { renderBackup: refresh, setNotice: text => { this.notice = text }, paintStatus: paint, paintButtons: paint })
        },
        paint(root, disabled) {
            root.querySelector('#target-input').disabled = disabled
            root.querySelector('#target-select-btn').disabled = disabled
            paintAuth(root, this)
            root.querySelector('#auth-status').textContent = this.notice
        },
        dispose() { clearTimeout(timer); this.verifyController?.abort() },
    }
    return account
}
