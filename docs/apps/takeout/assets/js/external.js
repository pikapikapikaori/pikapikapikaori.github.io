import { applySourceColors } from './theme.js'
import { applySourceConfig, defaultSourceId, sourceIds, storagePrefix, selectedSourceKey } from './config.js'
import { activateSource, getCurrentSourceId } from './source-context.js'

const loaders = new Map(sourceIds.map(name => [name, () => import('../external/' + name + '/js/index.js')]))
const configLoaders = new Map(sourceIds.map(name => [name, () => import('../external/' + name + '/js/config.js')]))
const loaded = new Map()
const pending = new Map()
const styling = new Map()
const styled = new Set()
let selection = 0

export function selectedSourceId() {
    try {
        const sourceId = localStorage.getItem(selectedSourceKey)
        if (loaders.has(sourceId)) return sourceId
    } catch {}
    return sourceIds.includes(defaultSourceId) ? defaultSourceId : sourceIds[0]
}

export async function sourceOptions() {
    return Promise.all([...loaders.keys()].map(async sourceId => {
        try {
            const config = await configLoaders.get(sourceId)?.()
            return { sourceId, label: config?.displayName || sourceId, icon: config?.sourceIcon || '' }
        } catch {
            return { sourceId, label: sourceId }
        }
    }))
}

export function loadExternal({ sourceId = getCurrentSourceId() } = {}) {
    if (loaded.has(sourceId)) return Promise.resolve(loaded.get(sourceId))
    if (!loaders.has(sourceId)) return Promise.reject(new Error('不支持此来源'))
    if (!pending.has(sourceId)) {
        pending.set(sourceId, Promise.resolve().then(loaders.get(sourceId)).then(module => {
            if (module.config.sourceId !== sourceId) throw new Error('来源模块标识不匹配')
            module.configureExternal?.({ storagePrefix: `${storagePrefix}${sourceId}:` })
            loaded.set(sourceId, module)
            return module
        }).catch(error => {
            pending.delete(sourceId)
            throw error
        }))
    }
    return pending.get(sourceId)
}

function ensureStyles(sourceId, hrefs) {
    if (styled.has(sourceId)) return Promise.resolve()
    if (!styling.has(sourceId)) {
        let failed = false
        const waits = (hrefs || []).map(href => {
            const link = document.createElement('link')
            link.rel = 'stylesheet'
            link.href = href
            // 等待期间先停用，选择结束后由 selectSource 统一启用，避免新旧来源同时生效
            link.media = 'not all'
            link.dataset.sourceId = sourceId
            const wait = new Promise(resolve => {
                link.addEventListener('load', resolve, { once: true })
                link.addEventListener('error', () => {
                    failed = true
                    resolve()
                }, { once: true })
            })
            document.head.appendChild(link)
            return wait
        })
        // 全部加载成功才登记，任一失败时移除本次插入的 link 并允许下次重试；同时切换两次时共用同一次等待
        const promise = Promise.all(waits).then(() => {
            if (!failed) {
                styled.add(sourceId)
                return
            }
            document.querySelectorAll(`link[data-source-id="${sourceId}"]`).forEach(link => link.remove())
        }).finally(() => styling.delete(sourceId))
        styling.set(sourceId, promise)
    }
    return styling.get(sourceId)
}

export async function selectSource(sourceId) {
    const ticket = ++selection
    const module = await loadExternal({ sourceId })
    if (ticket !== selection) return module
    applySourceConfig(module.config)
    await ensureStyles(sourceId, module.styles)
    // 等待样式期间可能已切到别的来源，此时本次选择不再改动颜色、链接与当前来源
    if (ticket !== selection) return module
    applySourceColors(module.config.primaryColors)
    document.querySelectorAll('link[data-source-id]').forEach(link => {
        const active = link.dataset.sourceId === sourceId
        link.media = active ? 'all' : 'not all'
        link.disabled = !active
    })
    activateSource(sourceId)
    return module
}

export function getExternal(sourceId = getCurrentSourceId()) {
    if (!loaded.has(sourceId)) throw new Error('来源模块尚未加载')
    return loaded.get(sourceId)
}
