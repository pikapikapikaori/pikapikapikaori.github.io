import { applySourceColors } from './theme.js'
import { applySourceConfig, defaultSourceId, sourceIds, storagePrefix, selectedSourceKey } from './config.js'
import { activateSource, getCurrentSourceId, sourceContext } from './source-context.js'

const loaders = new Map(sourceIds.map(name => [name, () => import('../external/' + name + '/js/index.js')]))
const configLoaders = new Map(sourceIds.map(name => [name, () => import('../external/' + name + '/js/config.js')]))
const loaded = new Map()
const pending = new Map()
// 默认来源的样式已写在 index.html，按其 link 标记预先登记
const styled = new Set(Array.from(document.querySelectorAll('link[data-source-id]'), link => link.dataset.sourceId))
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

export function registerSource(sourceId, loader) {
    sourceContext('', '', sourceId)
    if (loaders.has(sourceId) || typeof loader !== 'function') throw new Error('来源已存在或加载入口无效')
    loaders.set(sourceId, loader)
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
    if (styled.has(sourceId)) return
    for (const href of (hrefs || [])) {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.dataset.sourceId = sourceId
        document.head.appendChild(link)
    }
    styled.add(sourceId)
}

export async function selectSource(sourceId) {
    const ticket = ++selection
    const module = await loadExternal({ sourceId })
    if (ticket !== selection) return module
    applySourceConfig(module.config)
    ensureStyles(sourceId, module.styles)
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
