import { isEditable, isSingleKey } from '../utils/keyboard.js'
import { calLocalized, matchesLocalePath } from '../utils/localization.js'
import { article } from '../utils/icons.js'
import { mediaQueries, docsifyClasses, elementStatus } from '../utils/constants.js'
import {
    onListen,
    observeRem,
    addClass,
    removeClass,
    toggleClass,
    hasClass,
    createEl,
    setAttrs,
    getData,
    getEl,
    getAllEls,
    getElByClass
} from '../utils/dom.js'
import { hasTocClass, setCardHtmlProcessor, tocPageDivClass } from './tocPage.js'
import { imageViewerOpenClass, viewImageEvent } from './viewFullImage.js'
import { themeLayoutReady } from './widgets.js'

let markdownHelperOptions = {
    enable: false,
    localization: {
        lang: 'en',
        loading: 'Loading...',
        skipToContent: 'Skip to main content',
        sidebar: 'Sidebar menu',
        clearSearch: 'Clear search',
        searchPlaceholder: 'Type to search'
    },
    highlightNavMenuCurrent: false
}

const lazyLoadMarginRem = 18.75
const adjacentImageCount = 2

const appNavToggleClass = 'app-nav-toggle'
const appNavToggleInnerClass = 'app-nav-toggle-inner'
const appNavToggleGhostClass = 'app-nav-toggle-ghost'

let mediaObserver

export function getMediaSrc(el) {
    return getData(el, 'lazySrc') ?? el.getAttribute('src') ?? ''
}

function setMediaDeferred(el, deferred) {
    function move(target, attr) {
        const dataAttr = 'data-lazy-' + attr
        const from = deferred ? attr : dataAttr
        if (!target.hasAttribute(from)) return
        target.setAttribute(deferred ? dataAttr : attr, target.getAttribute(from))
        target.removeAttribute(from)
    }

    if (el.matches('video, audio')) {
        move(el, 'poster')
        if (deferred) el.preload = 'none'
        else if (el.preload === 'none') el.preload = 'metadata'
        return
    }

    if (el.parentElement?.matches('picture')) {
        for (const source of getAllEls('source', el.parentElement)) move(source, 'srcset')
    }
    move(el, 'srcset')
    move(el, 'src')
}

function prepareLazyMedia(html) {
    if (!/<(?:img|iframe|video|audio)\b/i.test(html)) return html

    const template = createEl('template', { html })
    for (const el of getAllEls('img, iframe, video, audio', template.content)) {
        if (el.matches('[loading="eager"]')) continue
        el.removeAttribute('loading')
        if (!el.autoplay) setMediaDeferred(el, true)
    }
    return template.innerHTML
}

export function loadMedia(el) {
    if (!el.isConnected) return
    mediaObserver?.unobserve(el)
    setMediaDeferred(el, false)
}

function setupLazyMedia(hook) {
    async function observeMedia() {
        mediaObserver?.disconnect()
        const section = getElByClass(docsifyClasses.markdownSection)
        const pending = 'img[data-lazy-src], img[data-lazy-srcset], picture > source[data-lazy-srcset] ~ img, ' +
            'video[preload="none"], audio[preload="none"]'
        for (const el of getAllEls(pending, section)) mediaObserver.observe(el)

        const frames = getAllEls('iframe[data-lazy-src]', section)
        if (!frames.length) return
        await themeLayoutReady
        for (const frame of frames) {
            if (frame.isConnected && frame.hasAttribute('data-lazy-src')) mediaObserver.observe(frame)
        }
    }

    function updateMargin(margin) {
        mediaObserver?.disconnect()
        mediaObserver = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.isIntersecting) loadMedia(entry.target)
            }
        }, { rootMargin: margin + 'px 0px' })
        observeMedia()
    }

    onListen(document, viewImageEvent, ({ detail: { images, index } }) => {
        loadMedia(images[index])
        for (let i = 1; i <= adjacentImageCount; i++) {
            if (images[index - i]) loadMedia(images[index - i])
            if (images[index + i]) loadMedia(images[index + i])
        }
    })

    const cards = new MutationObserver(observeMedia)
    hook.init(function () {
        setCardHtmlProcessor(prepareLazyMedia)
        observeRem(lazyLoadMarginRem, updateMargin)
        // 在自定义标记转为媒体标签之后、正文插入文档之前暂存地址。
        hook.afterEach(prepareLazyMedia)
        hook.doneEach(function () {
            cards.disconnect()
            const toc = getElByClass(tocPageDivClass)
            if (toc) cards.observe(toc, { childList: true })
            observeMedia()
        })
    })
}

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return
    setupLazyMedia(hook)

    const narrow = window.matchMedia(mediaQueries.narrow)

    // 避免 Docsify 4 的移动端自动收起事件在切换到宽屏后仍然生效。
    if (window.Docsify.util.isMobile) {
        vm.initEvent = function () {
            onListen(getElByClass(docsifyClasses.sidebarToggle), 'click', event => {
                event.stopPropagation()
                toggleClass(document.body, elementStatus.close)
            })
            onListen(getElByClass(docsifyClasses.sidebar), 'click', event => {
                const link = event.target
                if (link.tagName === 'A' && hasClass(link.nextElementSibling, 'app-sub-sidebar')) {
                    toggleClass(link.parentElement, 'collapse')
                }
            })
        }
    }

    function observeProgress() {
        let progress
        let path
        const observer = new MutationObserver(syncProgress)

        function syncProgress() {
            if (!progress) {
                progress = getEl(`body > .${docsifyClasses.progress}`)
                if (!progress) return
                progress.setAttribute('role', 'progressbar')
                observer.observe(document.body, { attributes: true, attributeFilter: ['data-page'] })
                observer.observe(progress, { attributes: true, attributeFilter: ['style'] })
            }

            const hidden = progress.style.opacity === '0'
            if (progress.hasAttribute('aria-hidden') !== hidden) {
                setAttrs(progress, { 'aria-hidden': hidden ? true : null })
            }
            if (path === vm.route.path) return
            path = vm.route.path
            const text = calLocalized(markdownHelperOptions.localization, path)
            setAttrs(progress, { lang: text.lang, 'aria-label': text.loading })
        }

        observer.observe(document.body, { childList: true })
        syncProgress()
    }

    function searchInput() {
        return getEl(`.${docsifyClasses.sidebar} .${docsifyClasses.search} input[type="search"]`)
    }

    function openSidebar() {
        toggleClass(document.body, elementStatus.close, narrow.matches)
    }

    function dismissSidebar(event) {
        if (!narrow.matches || !hasClass(document.body, elementStatus.close) || hasClass(document.body, hasTocClass)) return
        if (event.target.closest(`.${docsifyClasses.sidebar}`) && !event.target.closest('a[href]')) return
        removeClass(document.body, elementStatus.close)
    }

    function leaveSearch(input) {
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

    function bindSearchKeys() {
        let heldKey = null
        onListen(document, 'keydown', event => {
            if (!isSingleKey(event)) return
            if (hasClass(document.body, hasTocClass) || hasClass(document.body, imageViewerOpenClass)) return
            if (event.key === 'Escape' && event.target === searchInput()) {
                event.preventDefault()
                leaveSearch(event.target)
                return
            }
            if (event.code !== 'Slash' && event.code !== 'NumpadDivide') return
            if (event.repeat) {
                if (heldKey === event.code && event.target === searchInput()) event.preventDefault()
                return
            }
            if (isEditable(event.target)) return
            const input = searchInput()
            if (!input) return

            event.preventDefault()
            heldKey = event.code
            openSidebar()
            // 侧栏的 MutationObserver 会先解除 inert。
            queueMicrotask(() => input.focus())
        })
        onListen(document, 'keyup', event => {
            if (event.code === heldKey) heldKey = null
        })
        onListen(window, 'blur', () => { heldKey = null })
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

    function closeOutsideMenus(event) {
        for (const li of getAllEls(`.${docsifyClasses.appNav} > ul > li.${elementStatus.isOpen}`)) {
            if (!li.contains(event.target)) setMenuOpen(li, false)
        }
    }

    const localePaths = Object.keys(markdownHelperOptions.localization.lang || {}).filter(path => path.startsWith('/'))
    let currentLanguageLink = null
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
        currentLanguageLink?.removeAttribute('aria-current')
        currentLanguageLink = null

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
                        if (!isSingleKey(event)) return
                        event.preventDefault()
                        setMenuOpen(li, false)
                        toggle.focus()
                    })

                    onListen(li, 'focusout', function (e) {
                        if (!e.relatedTarget || li.contains(e.relatedTarget)) return
                        setMenuOpen(li, false)
                    })
                }

                const links = getAllEls('a', menu)
                if (links.length === localePaths.length && localePaths.every(path => getEl(`a[href="#${path}"]`, menu))) {
                    const locale = localePaths.find(path => matchesLocalePath(vm.route.path, path)) || '/'
                    currentLanguageLink = getEl(`a[href="#${locale}"]`, menu)
                    setAttrs(currentLanguageLink, { 'aria-current': true })
                }

                if (markdownHelperOptions.highlightNavMenuCurrent) {
                    toggleClass(li, elementStatus.isCurrent, links.some(function (a) {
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

    const skipToContent = createEl('button', {
        attrs: { id: 'skip-to-content', type: 'button' },
        text: calLocalized(markdownHelperOptions.localization).skipToContent
    })

    hook.mounted(function () {
        observeProgress()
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

        bindSearchKeys()

        onListen(window, 'scroll', updateSticky, { passive: true })
        onListen(window, 'resize', updateSticky, { passive: true })

        const cover = getEl(`section.${docsifyClasses.cover}`)
        if (cover) new MutationObserver(updateSticky).observe(cover, { attributes: true, attributeFilter: ['class'] })

        watchChevronVisibility()

        onListen(document, 'mouseover', function (e) {
            setHover(e.target.closest(`.${docsifyClasses.markdownSection} tbody td, .${docsifyClasses.markdownSection} tbody th`))
        })

        onListen(document, 'click', function (e) {
            if (currentLanguageLink?.contains(e.target)) e.preventDefault()
            closeOutsideMenus(e)
            dismissSidebar(e)
        })
        // WebKit 点击菜单项后焦点可能留在 body，下一次 Tab 不会触发菜单的 focusout。
        onListen(document, 'focusin', closeOutsideMenus)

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
                const button = createEl('button', { className: clear.className, attrs: { type: 'button' }, html: article.clearSearch })
                clear.replaceWith(button)
                onListen(button, 'click', () => input.focus())
                clear = button
            }
            setAttrs(clear, { title: text.clearSearch, 'aria-label': text.clearSearch })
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

        // 等搜索插件生成搜索框。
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
