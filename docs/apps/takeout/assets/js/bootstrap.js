import { tryCache } from './app.js'
import { loadDefaultSource, oauthSourceId, selectedSourceKey } from './config.js'
import { selectSource, selectedSourceId } from './external.js'
import { hideInitialMask } from './ui/loading.js'

export async function boot({ render }) {
    const appEl = document.getElementById('app')
    appEl.hidden = false

    const params = new URLSearchParams(location.search)
    const hasCallback = params.has('code') || params.has('error')
    try {
        const external = await selectSource(hasCallback ? oauthSourceId : selectedSourceId())
        if (hasCallback) localStorage.setItem(selectedSourceKey, oauthSourceId)
        const callback = await external.consumeAuthorizationCallback?.()
        if (callback === 'redirected') return
        if (callback) history.replaceState(history.state, '', location.pathname + location.search + '#/backup')
        await loadDefaultSource()
        try {
            await tryCache()
        } catch {}

        await render()
        // 遮罩只在页面渲染完成后收起，期间失败则保留遮罩并显示错误
        hideInitialMask()
    } catch (error) {
        const mask = document.getElementById('loading-mask')
        if (mask) mask.classList.add('is-error')
        const label = mask?.querySelector('.loading-text')
        if (label) label.textContent = '加载失败，请刷新页面。'
        throw error
    }
}
