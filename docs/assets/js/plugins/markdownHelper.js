import { bindShortcuts } from '../utils/shortcut.js'
import { calLocalized } from '../utils/localization.js'
import { mediaQueries, docsifyClasses, elementStatus } from '../utils/constants.js'
import {
    onListen,
    addClass,
    removeClass,
    toggleClass,
    hasClass,
    createEl,
    setAttrs,
    getElById,
    getEl,
    getAllEls,
    getElByClass
} from '../utils/dom.js'
import { hasTocClass } from './tocPage.js'

let markdownHelperOptions = {
    enable: false,
    localization: {
        skipToContent: 'Skip to main content',
        sidebar: 'Sidebar menu',
        clearSearch: 'Clear search',
        zoomChart: 'Enable diagram zoom',
        resetChart: 'Reset diagram view',
        searchPlaceholder: 'Type to search'
    },
    highlightNavMenuCurrent: false
}

const appNavToggleClass = 'app-nav-toggle'
const appNavToggleInnerClass = 'app-nav-toggle-inner'
const appNavToggleGhostClass = 'app-nav-toggle-ghost'

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return

    function searchInput() {
        return getEl(`.${docsifyClasses.sidebar} .${docsifyClasses.search} input[type="search"]`)
    }

    function openSidebar() {
        const isNarrow = window.matchMedia(mediaQueries.narrow).matches

        toggleClass(document.body, elementStatus.close, isNarrow)
    }

    function focusSearch() {
        const input = searchInput()
        if (!input) return

        openSidebar()
        input.focus()
    }

    function leaveSearch() {
        const input = searchInput()
        if (!input || document.activeElement !== input) return

        const clearButton = getEl(`.${docsifyClasses.sidebar} .${docsifyClasses.search} .${docsifyClasses.clearButton}`)

        if (clearButton && hasClass(clearButton, elementStatus.show)) {
            clearButton.click()
        }
        else {
            input.value = ''
            input.dispatchEvent(new Event('input', { bubbles: true }))
        }

        input.blur()
    }

    function updateSticky() {
        const cover = getEl(`section.${docsifyClasses.cover}.${elementStatus.show}`)
        const threshold = cover ? cover.getBoundingClientRect().height : 0
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0
        toggleClass(document.body, elementStatus.sticky, scrollTop >= threshold)
    }

    let chevronObserver = null
    let chevronWatched = null

    function watchChevronVisibility() {
        const cover = getEl(`section.${docsifyClasses.cover}`)
        const wrap = getEl('.cover-page-scroll-down-chevron-div')
        if (!cover || !wrap || (chevronWatched && chevronWatched.cover === cover && chevronWatched.wrap === wrap)) return

        if (chevronObserver) chevronObserver.disconnect()

        chevronWatched = { cover: cover, wrap: wrap }
        chevronObserver = new IntersectionObserver(function (entries) {
            const onScreen = entries.some(entry => entry.isIntersecting)
            toggleClass(wrap, elementStatus.isOffscreen, !onScreen)
        }, { threshold: 0 })
        chevronObserver.observe(cover)
    }

    let rowSpanCache = new WeakMap()
    let hoveredCell = null
    let groupRows = []
    let rowCells = []

    function rowSpanCoverage(table) {
        let coverage = rowSpanCache.get(table)
        if (coverage) return coverage

        const rows = [...table.rows]
        coverage = rows.map(function () { return new Set() })

        rows.forEach(function (row, r) {
            for (const cell of row.cells) {
                const span = Math.min(cell.rowSpan || 1, rows.length - r)
                for (let i = r; i < r + span; i++) {
                    for (let j = r; j < r + span; j++) coverage[i].add(j)
                }
            }
        })

        rowSpanCache.set(table, coverage)
        return coverage
    }

    function clearHover() {
        for (const r of groupRows) removeClass(r, elementStatus.isGroupHover)
        for (const c of rowCells) removeClass(c, elementStatus.isRowHover)
        groupRows = []
        rowCells = []
    }

    function setHover(cell) {
        if (cell === hoveredCell) return
        hoveredCell = cell
        clearHover()

        if (!cell) return

        const row = cell.closest('tr')
        const table = row && row.closest('table')
        if (!table) return

        for (const index of rowSpanCoverage(table)[row.rowIndex]) {
            const r = table.rows[index]
            if (!r) continue
            addClass(r, elementStatus.isGroupHover)
            groupRows.push(r)
        }

        if ((cell.rowSpan || 1) > 1) return

        for (const c of row.cells) {
            if ((c.rowSpan || 1) > 1) continue
            addClass(c, elementStatus.isRowHover)
            rowCells.push(c)
        }
    }

    function setMenuOpen(li, open) {
        toggleClass(li, elementStatus.isOpen, open)
        setAttrs(getEl(`:scope > .${appNavToggleClass}`, li), { 'aria-expanded': open })
    }

    let navObserver = null
    let navScheduled = false

    function observeNav() {
        const nav = getEl(`.${docsifyClasses.appNav}`)
        if (!nav || navObserver) return

        navObserver = new MutationObserver(function () {
            if (navScheduled) return
            navScheduled = true
            setTimeout(function () {
                navScheduled = false
                setupNavMenus()
            }, 0)
        })
        navObserver.observe(nav, { childList: true, subtree: true })
    }

    function setupNavMenus() {
        const current = (location.hash || '#/').split('?')[0].replace(/\/+$/, '')

        const nav = getElByClass(docsifyClasses.appNav)
        if (!nav) return

        cleanLinkTitles(nav)

        for (const list of getAllEls(`.${docsifyClasses.appNav} > ul`)) {
            for (const li of list.children) {
                if (li.tagName !== 'LI') continue

                const menu = getEl(':scope > ul', li)
                if (!menu) continue

                if (!getEl(`:scope > .${appNavToggleClass}`, li)) {
                    if (li.firstChild === menu || getEl(':scope > a', li)) continue

                    const toggle = createEl('button', {
                        className: appNavToggleClass,
                        attrs: { type: 'button', 'aria-expanded': false }
                    })
                    while (li.firstChild && li.firstChild !== menu) toggle.appendChild(li.firstChild)
                    li.insertBefore(toggle, menu)

                    const inner = createEl('span', { className: appNavToggleInnerClass })
                    while (toggle.firstChild) inner.appendChild(toggle.firstChild)
                    const ghost = inner.cloneNode(true)
                    ghost.className = `${appNavToggleInnerClass} ${appNavToggleGhostClass}`
                    setAttrs(ghost, { 'aria-hidden': true })
                    toggle.appendChild(inner)
                    toggle.appendChild(ghost)

                    onListen(toggle, 'click', function () {
                        setMenuOpen(li, !hasClass(li, elementStatus.isOpen))
                    })

                    onListen(li, 'keydown', function (event) {
                        if (event.key !== 'Escape' || !hasClass(li, elementStatus.isOpen)) return
                        setMenuOpen(li, false)
                        toggle.focus()
                    })

                    onListen(li, 'focusout', function (e) {
                        if (!e.relatedTarget || li.contains(e.relatedTarget)) return
                        setMenuOpen(li, false)
                    })
                }

                if (markdownHelperOptions.highlightNavMenuCurrent) {
                    toggleClass(li, elementStatus.isCurrent, getAllEls('a', menu).some(function (a) {
                        const href = (a.getAttribute('href') || '').split('?')[0].replace(/\/+$/, '')
                        return href === current
                    }))
                }
                else {
                    removeClass(li, elementStatus.isCurrent)
                }
            }
        }
    }

    const mermaidConfig = window.$docsify.mermaidConfig
    if (mermaidConfig && mermaidConfig.postRenderCallback) {
        const setupZoom = mermaidConfig.postRenderCallback
        mermaidConfig.postRenderCallback = function (id) {
            const chart = getElById(id)
            if (!chart) return

            // 缩放插件用 offset 尺寸的一半作为复位中心。SVG 缺少这两个属性，D3 使用 viewBox 坐标。
            const box = chart.viewBox.baseVal
            if (chart.offsetWidth === undefined) {
                Object.defineProperties(chart, {
                    offsetWidth: { get: () => box.width + 2 * box.x },
                    offsetHeight: { get: () => box.height + 2 * box.y }
                })
            }

            setupZoom(id)
            const originalControls = chart.nextElementSibling
            if (!originalControls) return

            // 缩放插件在鼠标移出时隐藏原容器，移动按钮以保留原有的点击事件。
            const [zoom, reset] = getAllEls('button', originalControls)
            const controls = createEl('div', { className: 'mermaid-controls' })
            controls.append(zoom, reset)
            originalControls.replaceWith(controls)
            const text = calLocalized(markdownHelperOptions.localization, vm.route.path)
            for (const icon of getAllEls('svg', controls)) setAttrs(icon, { 'aria-hidden': true })
            setAttrs(zoom, { type: 'button', style: null, title: text.zoomChart, 'aria-label': text.zoomChart })
            setAttrs(reset, { type: 'button', style: null, title: text.resetChart, 'aria-label': text.resetChart })

            // 插件只复位内部图层，重新启用时 SVG 上的缩放比例也需要复位。
            const svg = window.d3.select(chart)
            function resetScale() {
                svg.call(window.d3.zoom().transform, window.d3.zoomIdentity)
            }
            onListen(reset, 'click', resetScale)
        }
    }

    const skipToContent = createEl('button', {
        attrs: { id: 'skip-to-content', type: 'button' },
        text: calLocalized(markdownHelperOptions.localization).skipToContent
    })

    hook.mounted(function () {
        document.body.prepend(skipToContent)
        onListen(skipToContent, 'click', function () {
            const main = getElByClass(docsifyClasses.markdownSection)
            if (!main.hasAttribute('tabindex')) {
                main.tabIndex = -1
                onListen(main, 'blur', () => main.removeAttribute('tabindex'), { once: true })
            }
            main.focus({ preventScroll: true })
            main.scrollIntoView({ block: 'start' })
        })

        // 键盘聚焦后直接点击同一个开关，浏览器可能保留原有焦点环。
        const sidebarToggle = getElByClass(docsifyClasses.sidebarToggle)
        onListen(sidebarToggle, 'pointerdown', function () {
            if (sidebarToggle.matches(':focus-visible')) sidebarToggle.blur()
        })

        const status = createEl('div', { className: 'copy-status', attrs: { role: 'status' } })
        let clearStatus
        document.body.appendChild(status)
        onListen(document, 'click', function (event) {
            const button = event.target.closest('.docsify-copy-code-button')
            if (!button) return

            const message = getEl(':scope.success .success, :scope.error .error', button)
            if (!message) return

            clearTimeout(clearStatus)
            status.textContent = message.textContent
            clearStatus = setTimeout(() => { status.textContent = '' }, 1000)
        })

        bindShortcuts({
            Slash: focusSearch,
            Escape: { allowInInput: true, handler: leaveSearch }
        }, { when: () => !hasClass(document.body, hasTocClass) })

        onListen(window, 'scroll', updateSticky, { passive: true })
        onListen(window, 'resize', updateSticky, { passive: true })

        const cover = getEl(`section.${docsifyClasses.cover}`)
        if (cover) new MutationObserver(updateSticky).observe(cover, { attributes: true, attributeFilter: ['class'] })

        watchChevronVisibility()

        onListen(document, 'mouseover', function (e) {
            setHover(e.target.closest(`.${docsifyClasses.markdownSection} tbody td, .${docsifyClasses.markdownSection} tbody th`))
        })

        onListen(document, 'click', function (e) {
            for (const li of getAllEls(`.${docsifyClasses.appNav} > ul > li.${elementStatus.isOpen}`)) {
                if (!li.contains(e.target)) setMenuOpen(li, false)
            }
        })

        observeNav()

        updateSticky()
    })

    function updatePluginLabels() {
        const text = calLocalized(markdownHelperOptions.localization, vm.route.path)
        skipToContent.textContent = text.skipToContent
        cleanLinkTitles(getElByClass(docsifyClasses.sidebarNav))
        setAttrs(getElByClass(docsifyClasses.sidebarToggle), { title: text.sidebar, 'aria-label': text.sidebar })

        const search = getElByClass(docsifyClasses.search)
        if (search) {
            const input = getEl('input[type="search"]', search)
            setAttrs(input, { title: text.searchPlaceholder, 'aria-label': text.searchPlaceholder, placeholder: text.searchPlaceholder })

            let clear = getElByClass(docsifyClasses.clearButton, search)
            if (clear && clear.tagName !== 'BUTTON') {
                const button = createEl('button', { className: clear.className, attrs: { type: 'button' } })
                button.append(...clear.childNodes)
                setAttrs(getEl('svg', button), { 'aria-hidden': true })
                clear.replaceWith(button)
                onListen(button, 'click', () => input.focus())
                clear = button
            }
            setAttrs(clear, { title: text.clearSearch, 'aria-label': text.clearSearch })
        }

        for (const message of getAllEls('.docsify-copy-code-button :is(.error, .success)')) {
            setAttrs(message, { 'aria-hidden': true })
        }
    }

    let labelFrame = 0

    hook.doneEach(function () {
        const sidebar = getElByClass(docsifyClasses.sidebar)
        const appName = sidebar && getElByClass(docsifyClasses.appName, sidebar)
        const search = sidebar && getElByClass(docsifyClasses.search, sidebar)

        if (appName && search) search.before(appName)

        setupNavMenus()
        watchChevronVisibility()

        rowSpanCache = new WeakMap()
        hoveredCell = null
        clearHover()
        updateSticky()

        // 等搜索框和复制按钮由各自的插件生成。
        cancelAnimationFrame(labelFrame)
        labelFrame = requestAnimationFrame(updatePluginLabels)
    })
}

function cleanLinkTitles(nav) {
    if (!nav) return

    for (const link of getAllEls('a[title]', nav)) {
        const title = link.title.trim()
        if (title ? title === link.textContent.trim() : !link.parentElement.closest('[title]')) {
            link.removeAttribute('title')
        }
    }
}

window.$docsify['markdownHelper'] = Object.assign(
    markdownHelperOptions,
    window.$docsify['markdownHelper']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
