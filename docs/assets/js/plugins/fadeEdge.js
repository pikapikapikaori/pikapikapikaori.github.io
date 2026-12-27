import { docsifyClasses, elementStatus } from '../utils/constants.js'
import { getPixel } from '../utils/common.js'
import { onListen, toggleClass, hasClass, createEl, getEl, getAllEls, getElByClass } from '../utils/dom.js'

let fadeEdgeOptions = {
    enable: false
}

function plugin(hook, vm) {
    if (!fadeEdgeOptions.enable) return

    const pixel = getPixel()

    function isSelfScrollable(el) {
        const oy = getComputedStyle(el).overflowY
        if (oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') return false
        return el.scrollHeight > el.clientHeight + pixel
    }

    function containerEdgeState(container) {
        if (isSelfScrollable(container)) {
            const max = container.scrollHeight - container.clientHeight
            return {
                atTop: container.scrollTop <= pixel,
                atBottom: container.scrollTop >= max - pixel
            }
        }

        const cRect = container.getBoundingClientRect()
        let contentBottom = cRect.bottom

        for (const child of container.children) {
            if (hasClass(child, 'fade-edge')) continue
            const r = child.getBoundingClientRect()
            if (r.bottom > contentBottom) contentBottom = r.bottom
        }

        return {
            atTop: cRect.top >= -pixel,
            atBottom: contentBottom <= window.innerHeight + pixel
        }
    }

    function attachSidebarFadeEdge(container) {
        if (!container) return

        const top = createEl('div', { className: 'fade-edge top' })
        const bottom = createEl('div', { className: 'fade-edge bottom' })

        const update = () => {
            const max = container.scrollHeight - container.clientHeight
            toggleClass(top, elementStatus.show, container.scrollTop > pixel)
            toggleClass(bottom, elementStatus.show, container.scrollTop < max - pixel)
        }

        const resize = new ResizeObserver(() => requestAnimationFrame(update))
        const attach = () => {
            if (top.isConnected) return
            resize.disconnect()
            resize.observe(container)
            for (const child of container.children) resize.observe(child)
            container.prepend(top)
            container.append(bottom)
            update()
        }

        // Docsify replaces the navigation list on each route change.
        if (hasClass(container, docsifyClasses.sidebarNav)) {
            new MutationObserver(attach).observe(container, { childList: true })
        }
        onListen(container, 'scroll', update, { passive: true })
        attach()
    }

    function attachContentFadeEdge(container) {
        if (!container) return

        if (getEl('.content-fade-edge', document.body)) return

        const top = createEl('div', { className: 'fade-edge content-fade-edge top' })

        const bottom = createEl('div', { className: 'fade-edge content-fade-edge bottom' })

        document.body.prepend(top)
        document.body.append(bottom)

        const update = () => {
            let atTop, atBottom

            const cover = getEl(`section.${docsifyClasses.cover}.${elementStatus.show}`)

            if (cover) {
                const scrollTop = document.scrollingElement.scrollTop
                const max = document.scrollingElement.scrollHeight - window.innerHeight
                atTop = scrollTop <= pixel
                atBottom = scrollTop >= max - pixel
            } else {
                const state = containerEdgeState(container)
                atTop = state.atTop
                atBottom = state.atBottom
            }

            toggleClass(top, elementStatus.show, !atTop)
            toggleClass(bottom, elementStatus.show, !atBottom)
        }

        onListen(container, 'scroll', update, { passive: true })
        onListen(window, 'scroll', update, { passive: true })
        onListen(window, 'resize', update, { passive: true })
        new ResizeObserver(() => requestAnimationFrame(update)).observe(container)
        update()
    }

    hook.ready(function () {
        const sidebar = getElByClass(docsifyClasses.sidebar)
        attachSidebarFadeEdge(sidebar)
        attachSidebarFadeEdge(getElByClass(docsifyClasses.sidebarNav, sidebar))
        getAllEls('[data-fade-edge]', sidebar).forEach(attachSidebarFadeEdge)
    })

    hook.doneEach(function () {
        attachContentFadeEdge(getElByClass(docsifyClasses.content))
    })
}

window.$docsify['fadeEdge'] = Object.assign(
    fadeEdgeOptions,
    window.$docsify['fadeEdge']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
