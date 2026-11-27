import { tryCache } from './app.js'
import { loadDefaultSource, selectedSourceKey } from './config.js'
import { selectSource, selectedSourceId } from './external.js'

export async function boot({ render }) {
    const appEl = document.getElementById('app')
    if (appEl) appEl.hidden = false

    const params = new URLSearchParams(location.search)
    const hasCallback = params.has('code') || params.has('error')
    const external = await selectSource(hasCallback ? 'bangumi' : selectedSourceId())
    if (hasCallback) localStorage.setItem(selectedSourceKey, 'bangumi')
    const callback = await external.consumeAuthorizationCallback?.()
    if (callback === 'redirected') return
    if (callback) history.replaceState(history.state, '', location.pathname + location.search + '#/backup')
    await loadDefaultSource()
    try {
        await tryCache()
    } catch {}

    await render()
}
