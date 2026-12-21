import { docsifyClasses } from '../utils/constants.js'
import { createEl, getAllEls, getElByClass, onListen } from '../utils/dom.js'
import { article } from '../utils/icons.js'
import { isSingleKey } from '../utils/keyboard.js'
import { calLocalized } from '../utils/localization.js'

let mermaidOptions = {
    enable: false,
    minZoom: 1,
    maxZoom: 5,
    localization: {
        zoomHint: 'Use the arrow keys to pan, comma to zoom in, period to zoom out and R to reset.',
        resetChart: 'Reset diagram view'
    }
}

const keyboardZoomFactor = 1.2
const keyboardPanStep = 40
const panDirections = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
}
const cacheLimit = 32
const chartCache = new Map()
let renderer
let chartId = 0

async function loadMermaid() {
    const fonts = createEl('link', { attrs: {
        rel: 'stylesheet',
        href: new URL('../../css/fonts/fonts.css', import.meta.url)
    } })
    const stylesReady = new Promise(resolve => {
        fonts.onload = fonts.onerror = resolve
        document.head.append(fonts)
    })
    const { default: mermaid } = await import('../../sources/npm/mermaid@10/dist/mermaid.esm.min.mjs')
    mermaid.initialize({ startOnLoad: false })
    await stylesReady
    return mermaid
}

async function createRenderer() {
    const frame = createEl('iframe', { className: 'mermaid-renderer', attrs: { inert: '', tabindex: -1 } })
    document.body.append(frame)
    const doc = frame.contentDocument
    const script = doc.createElement('script')
    script.type = 'module'
    script.src = import.meta.url

    try {
        const mermaid = await new Promise((resolve, reject) => {
            script.onload = () => resolve(frame.contentWindow.mermaidReady)
            script.onerror = reject
            doc.head.append(script)
        })
        return { doc, mermaid }
    } catch (error) {
        frame.remove()
        renderer = null
        throw error
    }
}

async function syncFont(doc, font, source) {
    if (doc.body.style.font === font) return
    doc.body.style.font = font
    const sample = doc.createElement('span')
    sample.textContent = source
    doc.body.append(sample)
    sample.getBoundingClientRect()
    await doc.fonts.ready
    sample.remove()
}

function scopeIds(chart) {
    const prefix = 'mermaid-' + ++chartId + '-'
    const ids = new Set()
    for (const node of [chart, ...getAllEls('[id]', chart)]) {
        ids.add(node.id)
        node.id = prefix + node.id
    }
    const replace = (match, id) => ids.has(id) ? '#' + prefix + id : match
    for (const style of getAllEls('style', chart)) {
        style.textContent = style.textContent.replace(/#([\w-]+)/g, replace)
    }
    for (const node of getAllEls('[marker-start], [marker-mid], [marker-end], [*|href], [fill], [stroke], [clip-path], [mask], [filter], [style]', chart)) {
        for (const attr of node.attributes) {
            if (attr.value.includes('url(#') || attr.localName === 'href') attr.value = attr.value.replace(/#([\w-]+)/g, replace)
        }
    }
    for (const key of ['aria-labelledby', 'aria-describedby']) {
        if (chart.hasAttribute(key)) chart.setAttribute(key, prefix + chart.getAttribute(key))
    }
}

function isOffscreen(element) {
    const rect = element.getBoundingClientRect()
    return rect.bottom <= 0 || rect.right <= 0 || rect.top >= window.innerHeight || rect.left >= window.innerWidth
}

function setupZoom(container, chart, text, activeCharts) {
    const viewport = chart.parentElement
    const d3 = window.d3
    const svg = d3.select(chart)

    // Move only the drawing, keeping the accessible title and description on the SVG.
    const drawing = getAllEls(':scope > :not(title, desc, style, defs)', chart)
    const layer = svg.append('g')
    layer.node().append(...drawing)

    const zoom = d3.zoom()
        .scaleExtent([mermaidOptions.minZoom, mermaidOptions.maxZoom])
        .on('zoom', event => layer.attr('transform', event.transform))

    function panByKey([dx, dy]) {
        const view = viewport.getBoundingClientRect()
        const bounds = layer.node().getBoundingClientRect()
        const matrix = layer.node().getScreenCTM()
        const horizontal = dx < 0 ? bounds.right - view.left : view.right - bounds.left
        const vertical = dy < 0 ? bounds.bottom - view.top : view.bottom - bounds.top
        const step = Math.max(0, Math.min(keyboardPanStep, (dx ? horizontal : vertical) - 24))
        svg.call(zoom.translateBy, dx * step / matrix.a, dy * step / matrix.d)
    }

    function enableZoom() {
        if (activeCharts.has(container)) return
        activeCharts.set(container, resetZoom)
        svg.call(zoom)
    }

    function resetZoom() {
        activeCharts.delete(container)
        svg.on('.zoom', null)
        svg.transition().call(zoom.transform, d3.zoomIdentity)
    }

    const reset = createEl('button', {
        className: 'mermaid-reset-button',
        attrs: { type: 'button', title: text.resetChart, 'aria-label': text.resetChart },
        html: article.resetChart
    })
    onListen(chart, 'click', enableZoom)
    onListen(viewport, 'keydown', function (event) {
        if (event.target !== viewport || !isSingleKey(event)) return
        const pan = panDirections[event.code]
        const direction = event.code === 'Comma' ? 1 : event.code === 'Period' ? -1 : 0
        const resetByKey = event.code === 'KeyR'
        if ((!pan && !direction && !resetByKey) || isOffscreen(viewport)) return

        event.preventDefault()
        if (resetByKey) {
            if (!event.repeat) resetZoom()
            return
        }
        enableZoom()
        if (pan) panByKey(pan)
        else svg.call(zoom.scaleBy, keyboardZoomFactor ** direction)
    })
    onListen(reset, 'click', resetZoom)
    container.prepend(reset)
}

async function renderCharts(charts, text, activeCharts, isCurrent) {
    const font = getComputedStyle(charts[0]).font
    for (const container of charts) {
        if (!isCurrent() || !container.isConnected) return
        try {
            const source = container.textContent.trim()
            const key = font + '\n' + source
            let result = chartCache.get(key)
            if (!result) {
                renderer ??= createRenderer()
                const { doc, mermaid } = await renderer
                if (!isCurrent() || !container.isConnected) return
                await syncFont(doc, font, source)
                if (!isCurrent() || !container.isConnected) return
                result = await mermaid.render('mermaid-chart', source, doc.body)
                if (chartCache.size >= cacheLimit) chartCache.delete(chartCache.keys().next().value)
                chartCache.set(key, result)
            }
            if (!isCurrent() || !container.isConnected) return
            const chart = createEl('template', { html: result.svg }).content.firstElementChild
            scopeIds(chart)
            const viewport = createEl('div', {
                className: 'mermaid-viewport',
                attrs: {
                    tabindex: 0,
                    role: 'group',
                    'aria-labelledby': chart.getAttribute('aria-labelledby'),
                    'aria-description': text.zoomHint,
                    'aria-keyshortcuts': 'ArrowLeft ArrowRight ArrowUp ArrowDown , . R'
                }
            })
            viewport.append(chart)
            container.replaceChildren(viewport)
            container.dataset.processed = 'true'
            result.bindFunctions?.(container)
            setupZoom(container, chart, text, activeCharts)
        } catch (error) {
            if (!container.isConnected) return
            console.error('[mermaid]', error)
        }
    }
}

function plugin(hook, vm) {
    if (!mermaidOptions.enable) return

    let stopScroll
    let generation = 0

    hook.afterEach(function (html) {
        if (!html.includes('mermaid')) return html

        const template = createEl('template', { html })
        for (const block of getAllEls('pre[data-lang="mermaid"]', template.content)) {
            block.replaceWith(createEl('div', { className: 'mermaid', text: block.textContent }))
        }
        return template.innerHTML
    })

    hook.doneEach(function () {
        const current = ++generation
        stopScroll?.()
        stopScroll = null

        const section = getElByClass(docsifyClasses.markdownSection)
        const charts = getAllEls('.mermaid:not([data-processed])', section)
        if (!charts.length) return

        const activeCharts = new Map()
        stopScroll = onListen(document, 'scroll', function () {
            for (const [container, reset] of activeCharts) {
                if (isOffscreen(container)) reset()
            }
        }, { passive: true })

        renderCharts(charts, calLocalized(mermaidOptions.localization, vm.route.path), activeCharts, () => current === generation)
    })
}

if (window.frameElement?.classList.contains('mermaid-renderer')) {
    window.mermaidReady = loadMermaid()
} else {
    window.$docsify['mermaid'] = Object.assign(
        mermaidOptions,
        window.$docsify['mermaid']
    )
    window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
}
