import { calLocalized } from '../utils/localization.js'
import { docsifyClasses, elementStatus } from '../utils/constants.js'
import { getPixel } from '../utils/common.js'
import {
    onListen,
    observeRem,
    addClass,
    removeClass,
    createEl,
    getEl,
    getAllEls,
    getElByClass
} from '../utils/dom.js'

let tocSwitcherOptions = {
    enable: false,
    localization: {
        toc: 'Contents',
        list: 'Articles',
    },
}

export const tocActiveOffsetRem = 6.25

function plugin(hook, vm) {
    if (!tocSwitcherOptions.enable) return

    // 目录高亮由 tocSwitcher 接管，避免 Docsify 留存旧目录节点。
    hook.init(function () {
        if (!vm.config.autoHeader) vm._bindEventOnRendered = () => {}
    })

    let updateActive
    let ticking = false
    let offset

    function scheduleUpdate() {
        if (ticking || !updateActive) return
        ticking = true
        requestAnimationFrame(() => {
            ticking = false
            updateActive?.()
        })
    }

    onListen(window, 'scroll', scheduleUpdate)
    onListen(window, 'hashchange', scheduleUpdate)
    onListen(window, 'resize', scheduleUpdate)
    observeRem(tocActiveOffsetRem, pixels => {
        offset = pixels
        scheduleUpdate()
    })

    hook.doneEach(function () {
        updateActive = null
        let tempLocalization = calLocalized(tocSwitcherOptions.localization, undefined)

        const sidebarNav = getElByClass(docsifyClasses.sidebarNav)
        if (!sidebarNav) return

        let switchWrap = getElByClass('switch-toc-wrap-div') || createEl('div')

        addClass(switchWrap, 'switch-toc-wrap-div')
        switchWrap.innerHTML = `<button class="toc-btn active-btn">${tempLocalization.toc}</button><button class="default-btn">${tempLocalization.list}</button>`

        sidebarNav.before(switchWrap)

        const tocBtn = getEl('.toc-btn', switchWrap)
        const defaultBtn = getEl('.default-btn', switchWrap)

        const activeBtnClass = 'active-btn'

        onListen(tocBtn, 'click', e => {
            e.stopPropagation()
            addClass(tocBtn, activeBtnClass)
            removeClass(defaultBtn, activeBtnClass)
        })

        onListen(defaultBtn, 'click', e => {
            e.stopPropagation()
            addClass(defaultBtn, activeBtnClass)
            removeClass(tocBtn, activeBtnClass)
        })

        const root = getElByClass(docsifyClasses.markdownSection)
        const links = new Map(getAllEls('a[href]', sidebarNav).map(a => [a.hash, a.closest('li')]))
        const file = vm.route.file.replace(/^\/?/, '#/').replace(/\.md$/, '')
        const article = links.get('#' + vm.route.path) || links.get(file)
        const items = []
        for (const heading of getAllEls('h1, h2, h3, h4, h5, h6', root)) {
            const anchor = getEl('a[data-id]', heading)
            const li = links.get(anchor?.hash) || (heading.tagName === 'H1' ? article : null)
            if (li) items.push({ li, heading })
        }

        if (items.length === 0) return

        const tolerance = getPixel() * 2
        updateActive = () => {
            const doc = document.scrollingElement || document.documentElement
            const atBottom = doc.scrollTop + window.innerHeight >= doc.scrollHeight - tolerance
            const { topMargin } = window.$docsify
            const threshold = Math.max(offset, topMargin)
            const { id } = vm.route.query
            let current = items[0]
            for (const item of items) {
                const top = Math.round(item.heading.getBoundingClientRect().top)
                if (top > threshold && !atBottom) break
                if (item.heading.id === id && top >= topMargin - tolerance) {
                    current = item
                    break
                }
                if (top <= threshold) current = item
            }

            items.forEach(it => removeClass(it.li, elementStatus.active))
            if (current) addClass(current.li, elementStatus.active)
        }

        updateActive()
    })
}

window.$docsify['tocSwitcher'] = Object.assign(
    tocSwitcherOptions,
    window.$docsify['tocSwitcher']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
