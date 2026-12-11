import { state, importExport, loadUser, selectUser, beginSelection, isCurrentSelection } from '../app.js'
import { storageFor } from '../storage.js'
import { sourceContext, isCurrentContext, getCurrentSourceId, onSourceChange } from '../source-context.js'
import { getExternal } from '../external.js'
import { loadFromUrl } from '../source.js'
import { getDefaultSource, href } from '../config.js'
import { escapeHtml, unique } from '../dom.js'
import { beginLoading } from './loading.js'

let busy = false
let viewToken = 0
let defaultUsername = ''
let defaultDataUrl = ''
onSourceChange(() => { viewToken++; busy = false })

function setStatus(message, kind = '') {
    const el = document.getElementById('users-status')
    if (!el) return
    el.textContent = message
    el.className = 'form-status' + (kind ? ' is-' + kind : '')
}

export async function renderUsers() {
    const main = document.getElementById('main')
    const token = ++viewToken
    const context = sourceContext()
    const { items, meta } = storageFor(context.sourceId)

    const source = getDefaultSource()
    defaultUsername = source?.username || ''
    defaultDataUrl = source?.dataUrl || ''

    const external = getExternal()
    const [records, accounts] = await Promise.all([meta.list(), external.credentialUi ? external.credentialUi.listAccounts() : []])
    const accountNames = new Set(accounts)
    const recordNameSet = new Set(records.map(record => record.username).filter(Boolean))
    const names = unique([defaultUsername, ...recordNameSet, ...accounts])
        .filter(Boolean)
    const counts = await Promise.all(names.map(name => items.countByOwner(name)))
    if (!isCurrentContext(context) || token !== viewToken || main.dataset.route !== 'users') return
    const current = state.data?.user?.username || ''

    main.innerHTML = `
        <div class="users-wrap">
            <h1 class="users-title">选择用户</h1>
            <div class="user-pick-list" role="listbox" aria-label="本地用户">
                ${names.map((name, index) => {
                    const count = counts[index] || 0
                    const hasAccount = accountNames.has(name)
                    const description = hasAccount ? external.credentialUi.describeUser(count)
                        : { text: count ? '本地缓存 ' + count + ' 条' : '无本地缓存', tags: [] }
                    const metaText = description.text
                    const tags = name === defaultUsername ? ['默认', ...description.tags] : description.tags
                    return `
                        <button type="button" class="user-pick ${name === current ? 'is-current' : ''}"
                            role="option" aria-selected="${name === current}" data-user="${escapeHtml(name)}"
                            data-local-account="${hasAccount ? '1' : '0'}">
                            <span class="avatar avatar-fallback">${escapeHtml(name.slice(0, 1))}</span>
                            <span>
                                <span class="user-pick-name">${escapeHtml(name)}</span>
                                <span class="user-pick-meta">${metaText}</span>
                            </span>
                            ${tags.length ? `<span class="user-pick-tag">${tags.join(' · ')}</span>` : ''}
                        </button>
                    `
                }).join('')}
            </div>
            <div class="form-status" id="users-status" role="status" aria-live="polite"></div>
        </div>
    `

    const buttons = Array.from(main.querySelectorAll('[data-user]'))
    buttons.forEach(button => {
        button.addEventListener('click', () => choose(
            button.dataset.user, buttons, button.dataset.localAccount === '1', main, token, button, context
        ))
    })
}

function redirectIfCurrent(main, token) {
    if (token !== viewToken || main.dataset.route !== 'users') return false
    location.href = href.index
    return true
}

async function choose(name, buttons, hasAccount, main, token, trigger, context) {
    if (!name || busy || !isCurrentContext(context)) return
    const dataUrl = defaultDataUrl
    const defaultName = defaultUsername
    const selection = beginSelection()
    const current = () => isCurrentContext(context) && isCurrentSelection(selection) && token === viewToken && main.dataset.route === 'users'
    busy = true
    buttons.forEach(button => { button.disabled = true })
    const loading = beginLoading('正在切换到 ' + name + '…', { returnFocus: trigger || null })
    try {
        let activeName = name
        let hit = await loadUser(name, context.sourceId)
        if ((!hit || !hit.items.length) && dataUrl && name === defaultName) {
            loading.setLabel('正在加载默认数据…')
            try {
                const raw = await loadFromUrl(dataUrl)
                await importExport(raw, { sourceId: context.sourceId, select: false })
                hit = await loadUser(name, context.sourceId)
                activeName = hit?.user?.username || name
            } catch (error) {
                if (!hasAccount) throw error
                hit = null
            }
        }
        if (!hit) {
            if (hasAccount) {
                const empty = await getExternal(context.sourceId).credentialUi.loadEmptyUser(name)
                if (!current()) return
                state.data = empty
                selectUser(name, context.sourceId)
                redirectIfCurrent(main, token)
                return
            }
            throw new Error('没有该用户的本地数据')
        }
        if (!current()) return
        state.data = hit
        selectUser(activeName, context.sourceId)
        redirectIfCurrent(main, token)
    } catch (error) {
        if (isCurrentContext(context)) setStatus(error?.message || String(error), 'error')
    } finally {
        busy = false
        buttons.forEach(button => { button.disabled = false })
        loading.close()
    }
}
