import {
    widgetsContainerId,
    widgetsRowClass,
    widgetItemClass,
    widgetPopupClass,
    widgetHiddenClass,
    progressWidgetId
} from '../../plugins/widgets.js'
import { breadcrumbClass } from '../../plugins/breadcrumb.js'
import { countWordsBlockId } from '../../plugins/countWords.js'
import { multiImagesContainerSectionClass, briefCommentsContainerClass } from '../../plugins/replaceHtmlAnnotation.js'
import { imageButtonClass, imageCaptionClass } from '../../plugins/viewFullImage.js'
import { videoPlayerClass } from '../../plugins/videoPlayer.js'
import { tocPageDivClass, tocPaginatorDivClass } from '../../plugins/tocPage.js'
import { paginationContainerClass } from '../../plugins/articlePagination.js'
import { tocActiveOffsetRem } from '../../plugins/tocSwitcher.js'
import { docsifyClasses, docsifyPluginClasses, elementStatus } from '../../utils/constants.js'
import { getPixel } from '../../utils/common.js'
import { arrow } from '../../utils/icons.js'
import {
    onListen,
    observeRem,
    addClass,
    removeClass,
    hasClass,
    createEl,
    setAttrs,
    getEl,
    getAllEls,
    getData,
    getElById,
    getElByClass
} from '../../utils/dom.js'

const doubleUpArrow = arrow.doubleUpArrow
const plateClasses = [
    docsifyPluginClasses.tabs,
    tocPageDivClass,
    tocPaginatorDivClass,
    paginationContainerClass,
    docsifyPluginClasses.examplePanels,
    multiImagesContainerSectionClass,
    briefCommentsContainerClass
]

export function isPluginPlate(el) {
    return plateClasses.some(name => hasClass(el, name))
}

export function isImageButton(el) {
    return hasClass(el, imageButtonClass)
}

export function isPluginMedia(el) {
    return hasClass(el, imageCaptionClass) || hasClass(el, videoPlayerClass)
}

function setupWidgetsRow() {
    const container = getElById(widgetsContainerId)
    if (!container) return null

    const rowSelector = `:scope > .${widgetsRowClass}`
    const hiddenSelector = `.${widgetHiddenClass}`

    let row = getEl(rowSelector, container)
    if (!row) {
        row = createEl('div', { className: widgetsRowClass })
        container.insertBefore(row, container.firstChild)
    }

    for (const el of getAllEls(`:scope > .${widgetItemClass}, :scope > .${widgetPopupClass}`, container)) {
        row.appendChild(el)
    }

    let hidden = getAllEls(hiddenSelector, row).length

    const anchor = new MutationObserver(() => {
        const now = getAllEls(hiddenSelector, row).length
        const wasHidden = hidden > 0
        hidden = now
        if (!wasHidden || now > 0) return
        requestAnimationFrame(() => {
            row.scrollLeft = row.scrollWidth
        })
    })
    anchor.observe(row, { subtree: true, attributes: true, attributeFilter: ['class'] })

    return function stop() {
        anchor.disconnect()
    }
}

function setupReadProgress(text) {
    const el = getElById(progressWidgetId)
    if (!el) return null
    setAttrs(el, { title: text.toTop, 'aria-label': text.toTop, 'aria-pressed': null })

    let icon = getEl('.sw-top-arrow', el)
    if (!icon) {
        const holder = createEl('span')
        holder.innerHTML = doubleUpArrow
        icon = holder.firstElementChild
        addClass(icon, 'sw-top-arrow')
        el.appendChild(icon)
    }

    const onClick = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const stopClick = onListen(el, 'click', onClick)

    return function stop() {
        stopClick()
        if (icon.isConnected) icon.remove()
    }
}

function setupTocSpy() {
    const root = getElByClass(docsifyClasses.markdownSection)
    const nav = getElByClass(docsifyClasses.sidebarNav)
    if (!nav || !root) return null

    const tolerance = getPixel() * 2
    let threshold
    let items = []
    let currentLink = null
    let ticking = false
    let frame = 0

    const collect = () => {
        const links = new Map(getAllEls('a[href]', nav).map(link => [link.hash, link]))
        const path = location.hash.split('?')[0]
        const file = getData(document.body, 'page', '').replace(/^\/?/, '#/').replace(/\.md$/, '')
        const article = links.get(path) || links.get(file)
        const found = []
        for (const heading of getAllEls('h1, h2, h3, h4, h5, h6', root)) {
            const anchor = getEl('a[data-id]', heading)
            const link = links.get(anchor?.hash) || (heading.tagName === 'H1' ? article : null)
            const li = link?.closest('li')
            if (li) found.push({ li, link, heading })
        }
        return found
    }

    const apply = () => {
        if (!items.length) items = collect()
        if (!items.length) return

        const doc = document.scrollingElement || document.documentElement
        const { topMargin } = window.$docsify
        const offset = Math.max(threshold, topMargin)
        const atBottom = doc.scrollTop + window.innerHeight >= doc.scrollHeight - tolerance
        const id = new URLSearchParams(location.hash.split('?')[1]).get('id')
        let current = atBottom ? items.at(-1) : items[0]
        let nearest = -Infinity

        // 双栏标题的纵坐标不按文档顺序递增，同一行优先匹配当前锚点。
        for (const item of items) {
            const top = Math.round(item.heading.getBoundingClientRect().top)
            if (item.heading.id === id && top >= topMargin - tolerance && (atBottom || top <= offset)) {
                current = item
                break
            }
            if (!atBottom && top <= offset && top > nearest) {
                current = item
                nearest = top
            }
        }

        // Docsify 和 tocSwitcher 在滚动时会重写 li.active，目录高亮只跟随实际标题变化。
        if (currentLink !== current.link) {
            currentLink?.removeAttribute('aria-current')
            currentLink = current.link
            currentLink.setAttribute('aria-current', 'location')
        }

        for (const li of getAllEls(`li.${elementStatus.active}`, nav)) {
            if (li !== current.li) removeClass(li, elementStatus.active)
        }
        if (!hasClass(current.li, elementStatus.active)) addClass(current.li, elementStatus.active)
    }

    const onScroll = () => {
        if (ticking) return
        ticking = true
        frame = requestAnimationFrame(() => {
            apply()
            ticking = false
        })
    }

    const fixer = new MutationObserver(() => apply())
    fixer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] })

    // 再次点击同一个锚点不会触发 Docsify 的 hashchange。
    const stopClick = onListen(nav, 'click', event => {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const link = event.target.closest(`a.${docsifyClasses.sectionLink}`)
        if (link?.href !== location.href) return
        const item = items.find(item => item.link === link)
        if (!item) return
        const top = item.heading.getBoundingClientRect().top - window.$docsify.topMargin
        window.scrollBy({ top, behavior: 'smooth' })
    })
    const stopScroll = onListen(document, 'scroll', onScroll, { capture: true, passive: true })
    const stopHash = onListen(window, 'hashchange', onScroll)
    const stopResize = onListen(window, 'resize', onScroll)
    const stopReveal = onListen(root, 'animationend', event => {
        if (event.animationName === 'sw-reveal') onScroll()
    })
    const stopOffset = observeRem(tocActiveOffsetRem, pixels => {
        threshold = pixels
        onScroll()
    })

    return function cleanup() {
        window.cancelAnimationFrame(frame)
        fixer.disconnect()
        currentLink?.removeAttribute('aria-current')
        stopClick()
        stopScroll()
        stopHash()
        stopResize()
        stopReveal()
        stopOffset()
    }
}

export function takeSlots(root) {
    if (!root) return []

    return [
        {
            at: 'line',
            take: () => getEl(`:scope > ul.${breadcrumbClass}`, root)
        },
        {
            at: 'meta',
            take: () => getEl(`:scope > #${countWordsBlockId}`, root)
        }
    ]
}

export function setupPlugin(text) {
    const stops = [setupWidgetsRow(), setupReadProgress(text), setupTocSpy()].filter(Boolean)

    return function stopPlugin() {
        stops.forEach(function (stop) { stop() })
    }
}
