import { getCurrentSourceId } from './source-context.js'
import { state } from './app.js'
import { itemName, matchQuery } from './model.js'
import { href } from './config.js'
import { escapeHtml, labelAttrs } from './dom.js'

let _controller = null

export function closeSearch() {
    const panel = document.getElementById('global-search-panel')
    if (!panel) return
    panel.hidden = true
    panel.innerHTML = ''
}

export function initSearch() {
    const input = document.getElementById('global-search')
    const panel = document.getElementById('global-search-panel')
    if (!input || !panel) return
    const search = input.closest('.header-search')
    _controller?.abort()
    _controller = new AbortController()
    const { signal } = _controller

    input.addEventListener('input', () => {
        const q = input.value.trim()
        if (!q) { closeSearch(); return }
        const items = state.data?.items || []
        const hits = []
        for (const it of items) {
            if (matchQuery(it, q)) {
                hits.push(it)
                if (hits.length >= 12) break
            }
        }
        if (!hits.length) {
            panel.hidden = false
            panel.innerHTML = '<div class="search-empty">无匹配结果</div>'
            return
        }
        panel.hidden = false
        panel.innerHTML = hits.map(it => {
            const cover = it.images?.grid || it.images?.small
            const name = itemName(it)
            return `
                <a class="search-hit" ${cover ? labelAttrs(name) : ''}
                    href="${href.detail}?id=${it.id}&amp;category=${encodeURIComponent(it.cat)}&amp;sourceId=${encodeURIComponent(getCurrentSourceId())}&amp;username=${encodeURIComponent(state.data?.user?.username || '')}">
                    ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(name)}">` : ''}
                    <div class="search-hit-body">
                        <div class="search-hit-name">${escapeHtml(name)}</div>
                        <div class="search-hit-sub">${escapeHtml(it.name)}</div>
                    </div>
                </a>
            `
        }).join('')
    }, { signal })

    search.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !panel.hidden) {
            e.preventDefault()
            closeSearch()
            input.focus()
        } else if (e.key === 'Enter' && e.target === input) {
            const first = panel.querySelector('a.search-hit')
            if (first) { e.preventDefault(); first.click() }
        }
    }, { signal })

    const outside = event => {
        if (!panel.hidden && !search.contains(event.target)) closeSearch()
    }
    document.addEventListener('click', outside, { signal, capture: true })
    document.addEventListener('focusin', outside, { signal, capture: true })
}
