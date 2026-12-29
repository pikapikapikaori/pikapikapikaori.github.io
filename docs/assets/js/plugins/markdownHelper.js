import { isSingleKey } from '../utils/keyboard.js'
import { calLocalized } from '../utils/localization.js'
import { mediaQueries, docsifyClasses, docsifyPluginClasses, elementStatus } from '../utils/constants.js'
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
    getElById,
    getElByClass
} from '../utils/dom.js'
import { hasTocClass, setCardHtmlProcessor, tocPageDivClass } from './tocPage.js'
import { viewImageEvent } from './viewFullImage.js'
import { themeLayoutReady } from './widgets.js'

let markdownHelperOptions = {
    enable: false,
    localization: {
        lang: 'en',
        loading: 'Loading',
        skipToContent: 'Skip to main content',
        sidebar: 'Sidebar menu'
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
        hook.afterEach(prepareLazyMedia)
        hook.doneEach(function () {
            cards.disconnect()
            const toc = getElByClass(tocPageDivClass)
            if (toc) cards.observe(toc, { childList: true })
            observeMedia()
        })
    })
}

function findTabAnchor(root, id) {
    const buttons = getAllEls(`.${docsifyPluginClasses.tabs} > button[data-tab]`, root)
    const { slugify } = Docsify
    slugify.clear()
    try {
        return buttons.find(button => slugify(button.textContent) === id)
    } finally {
        slugify.clear()
    }
}

function setupAnchors(hook, vm) {
    // Docsify 4 在 doneEach 前就开始滚动。首次加载沿用 history 的处理，只更新导航。
    const resetEvents = vm.$resetEvents
    vm.$resetEvents = function (source) {
        vm.$resetEvents = resetEvents
        resetEvents.call(vm, source ?? 'history')
    }

    let renderedPath
    let pending

    function cancel() {
        pending?.abort()
        pending = null
    }

    function watchInput() {
        cancel()
        pending = new AbortController()
        for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange', 'pagehide']) {
            onListen(window, type, cancel, { capture: true, passive: true, signal: pending.signal })
        }
    }

    async function followAnchor(initial, link) {
        const route = vm.route
        const { id } = route.query
        if (!id || route.path !== renderedPath) return

        const root = getElByClass(docsifyClasses.markdownSection)
        const heading = getElById(id)
        const target = heading || findTabAnchor(root, id)
        if (!target || !root.contains(target)) return cancel()
        if (heading && !initial) {
            if (hasClass(link, docsifyClasses.sectionLink)) {
                cancel()
                const top = heading.getBoundingClientRect().top - window.$docsify.topMargin
                window.scrollBy({ top, behavior: 'smooth' })
            }
            return
        }
        if (!heading) target.click()

        if (!initial) watchInput()
        if (!pending) return
        const { signal } = pending
        const restoring = initial && performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
        const position = restoring ? history.state?.articlePosition : null
        const savedTop = position?.hash === location.hash ? position.top : undefined
        if (restoring && document.readyState !== 'complete') {
            await new Promise(resolve => onListen(window, 'pageshow', resolve, { once: true, signal }))
        }
        await new Promise(requestAnimationFrame)
        const layout = themeLayoutReady
        await layout
        if (signal.aborted) return
        if (restoring && savedTop === undefined && window.scrollY) return cancel()

        function align() {
            if (signal.aborted) return
            if (route !== vm.route || !target.isConnected || layout !== themeLayoutReady) return cancel()
            const rect = target.getBoundingClientRect()
            const { topMargin } = window.$docsify
            if (savedTop === undefined && !heading && rect.top >= topMargin && rect.bottom <= window.innerHeight) return
            const top = savedTop ?? Math.round(window.scrollY + rect.top - topMargin)
            if (top !== window.scrollY) window.scrollTo({ top, behavior: 'instant' })
        }

        const observer = new ResizeObserver(align)
        signal.addEventListener('abort', () => observer.disconnect(), { once: true })
        observer.observe(root)
        const cover = getElByClass(docsifyClasses.cover)
        if (cover) observer.observe(cover)
        onListen(root, 'animationend', event => {
            if (event.target.contains(target)) align()
        }, { signal })
        document.fonts.ready.then(align)
    }

    hook.doneEach(function () {
        const initial = renderedPath === undefined
        renderedPath = vm.route.path
        followAnchor(initial)
    })

    hook.mounted(function () {
        if (vm.route.query.id) watchInput()
        // WebKit may have switched history entries by the time pagehide fires.
        onListen(window, 'scrollend', () => {
            if (!vm.route.query.id || vm.route.path !== renderedPath) return
            const previous = history.state?.articlePosition
            if (previous?.hash === location.hash && previous.top === window.scrollY) return
            const articlePosition = { hash: location.hash, top: window.scrollY }
            history.replaceState({ ...history.state, articlePosition }, '')
        })
        onListen(window, 'hashchange', () => followAnchor(false))
        onListen(document, 'click', event => {
            if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
            const link = event.target.closest('a[href]')
            if (link?.href === location.href) followAnchor(false, link)
        })
    })
}

function setupCoverAvatar(vm) {
    const compileCover = vm.compiler.cover.bind(vm.compiler)
    vm.compiler.cover = function (markdown) {
        const html = compileCover(markdown)
        if (vm.route.path !== '/') return html

        const template = createEl('template', { html })
        const avatar = getEl('img.cover-avatar[data-origin^="../"]', template.content)
        if (!avatar) return html

        const { getParentPath, getPath } = Docsify.util
        const directory = getParentPath(vm.router.getFile('/_coverpage'))
        setAttrs(avatar, { src: getPath(directory, getData(avatar, 'origin')) })
        return template.innerHTML
    }
}

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return
    setupLazyMedia(hook)
    setupAnchors(hook, vm)

    const fetch404 = vm._fetch404.bind(vm)
    vm._fetch404 = (_, query, callback) => fetch404(vm.route.path, query, callback)

    // Docsify 4 按子串匹配站名链接，切换锚点时也会重写。只暴露一个键，按路由首段取值。
    hook.init(function () {
        const { nameLink } = window.$docsify
        if (!nameLink || typeof nameLink !== 'object') return

        window.$docsify.nameLink = {
            get '/'() {
                return calLocalized({ nameLink }, vm.route.path).nameLink || nameLink['/']
            }
        }
    })

    const narrow = window.matchMedia(mediaQueries.narrow)

    if (window.Docsify.util.isMobile) {
        vm.initEvent = function () {
            onListen(getElByClass(docsifyClasses.sidebarToggle), 'click', event => {
                event.stopPropagation()
                toggleClass(document.body, elementStatus.close)
            })
            onListen(getElByClass(docsifyClasses.sidebar), 'click', event => {
                const link = event.target
                if (link.tagName === 'A' && hasClass(link.nextElementSibling, docsifyClasses.appSubSidebar)) {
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

    function dismissSidebar(event) {
        if (!narrow.matches || !hasClass(document.body, elementStatus.close) || hasClass(document.body, hasTocClass)) return
        if (event.target.closest(`.${docsifyClasses.sidebar}`) && !event.target.closest('a[href]')) return
        removeClass(document.body, elementStatus.close)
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
        const link = getEl('a.cover-page-scroll-down-chevron', cover)
        if (!link) return
        if (link.title) setAttrs(link, { 'aria-label': link.title })
        if (chevronWatched === link) return

        if (chevronObserver) chevronObserver.disconnect()

        chevronWatched = link
        chevronObserver = new IntersectionObserver(function (entries) {
            const onScreen = entries.some(entry => entry.isIntersecting)
            toggleClass(link, elementStatus.isOffscreen, !onScreen)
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

    function highlightHomeAlias() {
        if (vm.route.path !== '/') return
        const href = vm.router.toURL(vm.config.alias['/'])
        addClass(getEl(`.${docsifyClasses.appNav} > ul > li > a[href="${href}"]`), elementStatus.active)
    }

    function setupNavMenus() {
        const current = (location.hash || '#/').split('?')[0].replace(/\/+$/, '')

        const nav = getElByClass(docsifyClasses.appNav)
        if (!nav) return

        highlightHomeAlias()
        cleanLinkTitles(nav)
        setAttrs(getEl(`a.${elementStatus.isCurrent}`, nav), { 'aria-current': true })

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

                if (markdownHelperOptions.highlightNavMenuCurrent) {
                    const links = getAllEls('a', menu)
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

        const sidebarToggle = getElByClass(docsifyClasses.sidebarToggle)
        onListen(sidebarToggle, 'pointerdown', function () {
            if (sidebarToggle.matches(':focus-visible')) sidebarToggle.blur()
        })

        onListen(window, 'scroll', updateSticky, { passive: true })
        onListen(window, 'resize', updateSticky, { passive: true })

        const cover = getEl(`section.${docsifyClasses.cover}`)
        if (cover) {
            setupCoverAvatar(vm)
            new MutationObserver(updateSticky).observe(cover, { attributes: true, attributeFilter: ['class'] })
            new MutationObserver(watchChevronVisibility).observe(cover, { childList: true, subtree: true })
        }

        watchChevronVisibility()

        onListen(document, 'mouseover', function (e) {
            setHover(e.target.closest(`.${docsifyClasses.markdownSection} tbody td, .${docsifyClasses.markdownSection} tbody th`))
        })

        onListen(document, 'click', function (e) {
            const link = e.target.closest(`.${docsifyClasses.appNav} a.${elementStatus.isCurrent}`)
            if (link) e.preventDefault()
            closeOutsideMenus(e)
            dismissSidebar(e)
        })
        // WebKit 点击菜单项后焦点可能留在 body，下一次 Tab 不会触发菜单的 focusout。
        onListen(document, 'focusin', closeOutsideMenus)

        observeNav()
        onListen(window, 'hashchange', highlightHomeAlias)

        updateSticky()
    })

    function updatePluginLabels() {
        const text = calLocalized(markdownHelperOptions.localization, vm.route.path)
        skipToContent.textContent = text.skipToContent
        cleanLinkTitles(getElByClass(docsifyClasses.sidebarNav))
        setAttrs(getElByClass(docsifyClasses.sidebarToggle), { title: text.sidebar, 'aria-label': text.sidebar })
    }

    hook.doneEach(function () {
        setupNavMenus()
        fixSidebarLists()
        watchChevronVisibility()

        rowSpanCache = new WeakMap()
        hoveredCell = null
        clearHover()
        updateSticky()

        updatePluginLabels()
    })
}

function fixSidebarLists() {
    const { sidebarNav, appSubSidebar } = docsifyClasses
    for (const list of getAllEls(`.${sidebarNav} .${appSubSidebar} > li + ul.${appSubSidebar}`)) {
        list.previousElementSibling.append(list)
    }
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
