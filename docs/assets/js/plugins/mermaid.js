import mermaid from '../../sources/npm/mermaid@10/dist/mermaid.esm.min.mjs'
import { docsifyClasses } from '../utils/constants.js'
import { createEl, getEl, getAllEls, getElByClass, onListen } from '../utils/dom.js'
import { article } from '../utils/icons.js'
import { calLocalized } from '../utils/localization.js'

let mermaidOptions = {
    enable: false,
    minZoom: 1,
    maxZoom: 5,
    localization: {
        zoomChart: 'Enable diagram zoom',
        resetChart: 'Reset diagram view'
    }
}

function createControl(icon, label) {
    return createEl('button', {
        attrs: { type: 'button', title: label, 'aria-label': label },
        html: icon
    })
}

function setupZoom(container, text, activeCharts) {
    const chart = getEl('svg', container)
    const d3 = window.d3
    const svg = d3.select(chart)

    // Move only the drawing, keeping the accessible title and description on the SVG.
    const drawing = getAllEls(':scope > :not(title, desc, style, defs)', chart)
    const layer = svg.append('g')
    layer.node().append(...drawing)

    const zoom = d3.zoom()
        .scaleExtent([mermaidOptions.minZoom, mermaidOptions.maxZoom])
        .on('zoom', event => layer.attr('transform', event.transform))

    function enableZoom() {
        activeCharts.set(container, resetZoom)
        svg.call(zoom)
    }

    function resetZoom() {
        activeCharts.delete(container)
        svg.on('.zoom', null)
        svg.transition().call(zoom.transform, d3.zoomIdentity)
    }

    const controls = createEl('div', { className: 'mermaid-controls' })
    const enable = createControl(article.zoomChart, text.zoomChart)
    const reset = createControl(article.resetChart, text.resetChart)
    onListen(chart, 'click', enableZoom)
    onListen(enable, 'click', enableZoom)
    onListen(reset, 'click', resetZoom)
    controls.append(enable, reset)
    container.append(controls)
}

async function renderCharts(charts, text, activeCharts) {
    for (const container of charts) {
        if (!container.isConnected) return
        try {
            await mermaid.run({ nodes: [container] })
            if (!container.isConnected) return
            setupZoom(container, text, activeCharts)
        } catch (error) {
            if (!container.isConnected) return
            console.error('[mermaid]', error)
        }
    }
}

function plugin(hook, vm) {
    if (!mermaidOptions.enable) return

    mermaid.initialize({ startOnLoad: false })
    let stopScroll

    hook.afterEach(function (html) {
        if (!html.includes('mermaid')) return html

        const template = createEl('template', { html })
        for (const block of getAllEls('pre[data-lang="mermaid"]', template.content)) {
            block.replaceWith(createEl('div', { className: 'mermaid', text: block.textContent }))
        }
        return template.innerHTML
    })

    hook.doneEach(function () {
        stopScroll?.()
        stopScroll = null

        const section = getElByClass(docsifyClasses.markdownSection)
        const charts = getAllEls('.mermaid:not([data-processed])', section)
        if (!charts.length) return

        const activeCharts = new Map()
        stopScroll = onListen(document, 'scroll', function () {
            for (const [container, reset] of activeCharts) {
                const rect = container.getBoundingClientRect()
                if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= window.innerHeight || rect.left >= window.innerWidth) reset()
            }
        }, { passive: true })

        renderCharts(charts, calLocalized(mermaidOptions.localization, vm.route.path), activeCharts)
    })
}

window.$docsify['mermaid'] = Object.assign(
    mermaidOptions,
    window.$docsify['mermaid']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
