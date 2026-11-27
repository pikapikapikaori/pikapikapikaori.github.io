import { getExternal } from '../external.js'
import { sourceContext, isCurrentContext } from '../source-context.js'
import { acquireServiceWorkerPause } from '../worker/messages.js'

export function describeMissing(data) {
    if (!data || !Array.isArray(data.missing) || typeof data.offlineComplete !== 'boolean') return ''
    const missing = data.missing.filter(path => typeof path === 'string' && path.length > 0)
    if (!missing.length) return data.offlineComplete ? '离线缓存已完整' : '离线缓存尚未完整'
    const samples = missing.slice(0, 3)
    const rest = missing.length > samples.length ? `，另有 ${missing.length - samples.length} 个` : ''
    return `缓存缺失 ${missing.length} 个文件：${samples.join('、')}${rest}`
}

export function startBackup(options = {}) {
    const context = sourceContext(options.username, '', options.sourceId)
    const external = getExternal(context.sourceId)
    const controller = new AbortController()
    const releasePause = acquireServiceWorkerPause()
    let active = true
    const serviceWorker = navigator.serviceWorker
    const onMessage = event => {
        if (!active || !isCurrentContext(context) || controller.signal.aborted) return
        if (event.source !== serviceWorker.controller) return
        if (!['CACHE_MISSING', 'CACHE_DONE'].includes(event.data?.type)) return
        const text = describeMissing(event.data)
        if (text) options.onLog?.('静态缓存通知：' + text, event.data.offlineComplete ? 'info' : 'warn')
    }
    serviceWorker?.addEventListener('message', onMessage)
    const cleanup = () => {
        active = false
        serviceWorker?.removeEventListener('message', onMessage)
    }
    return {
        context,
        stop() { controller.abort(); cleanup() },
        promise: Promise.resolve().then(() => external.createRun({ ...options, sourceId: context.sourceId }, controller.signal)()).finally(() => {
            cleanup()
            releasePause()
        }),
    }
}
