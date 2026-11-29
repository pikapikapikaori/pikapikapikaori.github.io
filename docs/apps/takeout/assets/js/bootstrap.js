import { tryCache } from './app.js'
import { loadDefaultSource, oauthSourceId, selectedSourceKey } from './config.js'
import { selectSource, selectedSourceId } from './external.js'
import { hideInitialMask, initLoadingMask } from './ui/loading.js'

export async function boot({ render }) {
    initLoadingMask()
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
        if (mask) {
            const message = error?.message || '加载失败，请刷新页面。'
            const card = mask.querySelector('.loading-card')
            const sr = mask.querySelector('.loading-sr')
            let visible = card?.querySelector('.loading-error')
            if (card && !visible) {
                visible = document.createElement('p')
                visible.className = 'loading-error'
                visible.setAttribute('aria-hidden', 'true')
                card.append(visible)
            }
            if (visible) visible.textContent = message
            mask.classList.add('is-error')
            mask.setAttribute('aria-busy', 'false')
            mask.removeAttribute('aria-label')
            mask.setAttribute('role', 'alert')
            mask.setAttribute('aria-live', 'assertive')
            if (sr) sr.textContent = message
        }
        appEl.setAttribute('inert', '')
        throw error
    }
}
