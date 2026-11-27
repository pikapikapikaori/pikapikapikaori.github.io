import { applySourceColors } from './theme.js'
import { applySourceConfig, storagePrefix, selectedSourceKey } from './config.js'
import { activateSource, getCurrentSourceId, sourceContext } from './source-context.js'

const loaders = new Map([
    ['bangumi', () => import('../external/bangumi/js/index.js')],
    ['douban', () => import('../external/douban/js/index.js')],
])
const configLoaders = new Map([
    ['bangumi', () => import('../external/bangumi/js/config.js')],
    ['douban', () => import('../external/douban/js/config.js')],
])
const loaded = new Map()
const pending = new Map()
const styled = new Set()
let selection = 0

export function selectedSourceId() {
    try {
        const sourceId = localStorage.getItem(selectedSourceKey)
        if (loaders.has(sourceId)) return sourceId
    } catch {}
    return 'bangumi'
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

async function ensureStyles(sourceId, hrefs) {
    if (styled.has(sourceId)) return
    await Promise.all((hrefs || []).map(href => new Promise(resolve => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.dataset.sourceId = sourceId
        link.media = 'not all'
        link.addEventListener('load', resolve, { once: true })
        // 加载失败也须结束等待，样式缺失不应阻断来源激活
        link.addEventListener('error', resolve, { once: true })
        setTimeout(resolve, 3000)
        document.head.appendChild(link)
    })))
    styled.add(sourceId)
}

export async function selectSource(sourceId) {
    const ticket = ++selection
    const module = await loadExternal({ sourceId })
    if (ticket !== selection) return module
    applySourceConfig(module.config)
    await ensureStyles(sourceId, module.styles)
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
