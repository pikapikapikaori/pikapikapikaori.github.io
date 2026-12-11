import { listCredentials, removeCredential } from './auth.js'
import { storageFor } from '../../../js/storage.js'
import { state, loadUser } from '../../../js/app.js'
import { makeMenuButton, paintMenuButton } from '../../../js/dom.js'
import { openMenu } from '../../../js/ui/menu.js'
import { onSourceChange } from '../../../js/source-context.js'

let selected = ''
onSourceChange(() => { selected = '' })

export async function listAccounts() { return (await listCredentials()).map(item => item.username) }
export const countLabel = count => ' · 本地凭证 ' + count + ' 个'
export const cacheClearNote = '本机已保存凭证的账号会保留账号记录与凭证。'
export const cacheClearedNotice = '已清除缓存；已保存凭证的账号记录与凭证仍保留'
export function reset() { selected = '' }

export function describeUser(count) {
    return { text: count > 0 ? '本地缓存 ' + count + ' 条 · 已保存凭证' : '无本地缓存 · 已保存凭证', tags: count ? [] : ['仅有凭证'] }
}

export async function loadEmptyUser(username) {
    await storageFor('bangumi').updateMeta(username, record => {
        if (record) return { record: null, value: false }
        return { record: { username, user: { username }, generated_at: 0, updated_at: Date.now(),
            completeness: { total: 0, done: 0 }, task: null }, value: true }
    })
    return loadUser(username, 'bangumi')
}

export function renderPanel(accounts, busy) {
    if (!accounts.includes(selected)) selected = accounts.includes(state.data?.user?.username) ? state.data.user.username : accounts[0] || ''
    return `<section class="data-card"><h2>凭证管理</h2>
        <div class="data-row"><span class="data-key">账号</span><span id="credential-target-slot"></span></div>
        <div class="data-action-row"><h3>本机凭证</h3><button type="button" class="btn" id="remove-credential" ${selected && !busy ? '' : 'disabled'}>移除本地凭证</button></div>
    </section>`
}

export function bindPanel(main, accounts, { isBusy, setBusy, isCurrent, refresh, setStatus }) {
    const button = makeMenuButton(selected || '暂无账号', { disabled: !accounts.length || isBusy() })
    main.querySelector('#credential-target-slot').append(button)
    button.addEventListener('click', () => {
        if (button.disabled || !isCurrent()) return
        openMenu({ anchor: button, items: accounts.map(name => ({ value: name, label: name })), current: selected,
            onPick: value => {
                if (isBusy() || !isCurrent()) return
                selected = value
                paintMenuButton(button, value)
                main.querySelector('#remove-credential').disabled = false
            },
        })
    })
    main.querySelector('#remove-credential').addEventListener('click', async () => {
        if (!selected || isBusy() || !isCurrent()) return
        const name = selected
        setBusy(true)
        setStatus('正在移除凭证…')
        try {
            await removeCredential(name)
            setBusy(false)
            if (!isCurrent()) return
            selected = ''
            await refresh()
            setStatus(`已移除 ${name} 的本地凭证；数据保留`)
        } catch (error) {
            setBusy(false)
            if (isCurrent()) setStatus(error.message, 'error')
        }
    })
}
