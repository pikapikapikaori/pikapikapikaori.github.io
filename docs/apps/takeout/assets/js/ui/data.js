import { clearCurrentUser, state } from '../app.js'
import { storageFor } from '../storage.js'
import { sourceContext, isCurrentContext } from '../source-context.js'
import { exportUserData, downloadBlob } from '../backup/exporter.js'
import { getExternal } from '../external.js'
import { makeMenuButton, paintMenuButton } from '../dom.js'
import { syncHeader } from '../layout.js'
import { closeMenu, openMenu } from './menu.js'
import { beginLoading } from './loading.js'

let exportTarget = ''
let busy = false

function setStatus(message, kind = '') {
    const el = document.getElementById('data-status')
    if (!el) return
    el.textContent = message
    el.className = 'form-status' + (kind ? ' is-' + kind : '')
}

export async function renderData() {
    const main = document.getElementById('main')
    if (main.dataset.route !== 'data') return
    closeMenu()

    const context = sourceContext()
    const { clearCachedData, items, meta } = storageFor(context.sourceId)
    const external = getExternal(context.sourceId)
    const [records, accounts] = await Promise.all([meta.list(), external.credentialUi ? external.credentialUi.listAccounts() : []])
    const recordNames = records.map(record => record.username).filter(Boolean)
    const counts = await Promise.all(recordNames.map(name => items.countByOwner(name)))
    if (!isCurrentContext(context) || main.dataset.route !== 'data') return
    const cache = new Map()
    recordNames.forEach((name, index) => {
        if (counts[index] > 0 || external.config.capabilities.emptyCollections) cache.set(name, counts[index])
    })
    const cacheNames = Array.from(cache.keys())
    const totalItems = cacheNames.reduce((sum, name) => sum + cache.get(name), 0)

    if (!cache.has(exportTarget)) {
        const viewUser = state.data?.user?.username
        exportTarget = cache.has(viewUser) ? viewUser : (cacheNames[0] || '')
    }

    const exportCount = cache.get(exportTarget) || 0

    main.innerHTML = `
        <div class="data-wrap">
            <h1 class="data-title">数据管理</h1>

            <section class="data-card">
                <h2>导出备份</h2>
                <div class="data-row">
                    <span class="data-key">导出目标</span>
                    <span id="export-target-slot"></span>
                </div>
                <div class="data-action-row">
                    <h3>该账号缓存条目</h3>
                    <button type="button" class="btn btn-primary" id="export-now"
                        ${exportTarget && !busy ? '' : 'disabled'}>导出备份</button>
                </div>
                <div class="data-subline" id="export-count">${exportCount} 条</div>
            </section>

            <section class="data-card">
                <h2>清除缓存</h2>
                <div class="data-action-row">
                    <h3>缓存数据</h3>
                    <button type="button" class="btn" id="clear-cache" ${cacheNames.length && !busy ? '' : 'disabled'}>清除缓存</button>
                </div>
                <div class="data-subline">有缓存账号 ${cacheNames.length} 个 · ${totalItems} 条${external.credentialUi ? external.credentialUi.countLabel(accounts.length) : ''}</div>
            </section>

            ${external.credentialUi ? external.credentialUi.renderPanel(accounts, busy) : ''}

            <div class="form-status" id="data-status" role="status" aria-live="polite"></div>
        </div>
    `

    const exportSlot = main.querySelector('#export-target-slot')
    const exportButton = makeMenuButton(
        exportTarget ? exportTarget : '无可导出账号',
        { disabled: !cacheNames.length || busy }
    )
    exportSlot.appendChild(exportButton)
    exportButton.addEventListener('click', () => {
        if (exportButton.disabled) return
        openMenu({
            anchor: exportButton,
            items: cacheNames.map(name => ({
                value: name,
                label: name,
                tag: cache.get(name) + ' 条',
            })),
            current: exportTarget,
            onPick: value => {
                exportTarget = value
                paintMenuButton(exportButton, value)
                const countEl = main.querySelector('#export-count')
                if (countEl) countEl.textContent = (cache.get(value) || 0) + ' 条'
                const exportNow = main.querySelector('#export-now')
                if (exportNow) exportNow.disabled = busy
            },
        })
    })

    main.querySelector('#export-now').addEventListener('click', async () => {
        if (!exportTarget || busy || !isCurrentContext(context)) return
        busy = true
        const trigger = main.querySelector('#export-now')
        trigger.disabled = true
        const loading = beginLoading('正在导出备份…', { returnFocus: trigger })
        try {
            const result = await exportUserData(exportTarget, context.sourceId)
            if (!isCurrentContext(context)) return
            downloadBlob(result.blob, result.filename)
            setStatus(`已导出 ${result.count} 条`)
        } catch (error) {
            setStatus(error?.message || String(error), 'error')
        } finally {
            busy = false
            if (trigger.isConnected) trigger.disabled = false
            loading.close()
        }
    })

    main.querySelector('#clear-cache').addEventListener('click', async () => {
        if (busy || !isCurrentContext(context)) return
        if (!window.confirm('确定清除当前来源的本地收藏缓存与断点吗？' + (external.credentialUi?.cacheClearNote || ''))) return
        busy = true
        const loading = beginLoading('正在清除缓存…', {
            returnFocus: () => document.getElementById('clear-cache'),
            fallbackFocus: () => document.getElementById('data-status'),
        })
        try {
            await clearCachedData()
            clearCurrentUser(context.sourceId)
            if (!isCurrentContext(context)) return
            exportTarget = ''
            external.credentialUi?.reset()
            busy = false
            syncHeader()
            await renderData()
            setStatus(external.credentialUi?.cacheClearedNotice || '已清除缓存')
        } catch (error) {
            busy = false
            setStatus(error?.message || String(error), 'error')
        } finally {
            loading.close()
        }
    })

    external.credentialUi?.bindPanel(main, accounts, {
        isBusy: () => busy, setBusy: value => { busy = value },
        isCurrent: () => isCurrentContext(context) && main.dataset.route === 'data',
        refresh: renderData, setStatus,
    })
}
