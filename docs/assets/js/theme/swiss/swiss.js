import { takeSlots, setupPlugin, isPluginPlate, isImageButton, isPluginMedia } from './plugin.js'
import { createStorage } from '../../utils/storage.js'
import { docsifyClasses, elementStatus, mediaQueries, storagePrefix } from '../../utils/constants.js'
import { article } from '../../utils/icons.js'
import {
    onListen,
    addClass,
    removeClass,
    toggleClass,
    hasClass,
    createEl,
    getEl,
    getAllEls,
    getElByClass,
    getElById,
    setCssVar,
    removeCssVar,
    setAttrs,
    getData,
    setData
} from '../../utils/dom.js'

const colsKey = storagePrefix + 'swiss-cols'
const colsStorage = createStorage('local')
const docsifyScrollDuration = 500
const dateRe = /\d{4}\s*[.\-/]\s*\d{1,2}\s*(?:[.\-/]\s*\d{1,2})?/

const colsIcons = {
    1: article.colsOne,
    2: article.colsTwo
}

let firstRender = true

function isBlankText(node) {
    return node.nodeType === 3 && !node.textContent.trim()
}

function imgIn(el) {
    if (!el || el.nodeType !== 1) return null
    if (el.tagName === 'IMG') return el
    if (el.matches('center, a, picture') || isImageButton(el)) {
        return getEl('img', el)
    }
    return null
}

function isImageParagraph(el) {
    if (!el || el.tagName !== 'P') return false
    const kids = Array.from(el.childNodes).filter(node => !isBlankText(node))
    if (kids.length !== 1) return false
    const only = kids[0]
    if (imgIn(only)) return !only.textContent.trim()
    return false
}

function isMediaContent(node) {
    if (node.nodeType === 3) return !node.textContent.trim()
    if (node.nodeType !== 1) return false
    if (node.matches('img, video, iframe, source, br, figcaption') || isPluginMedia(node)) return true
    if (!node.matches('p, div, center, a, picture, figure') && !isImageButton(node)) return false
    return Array.from(node.childNodes).every(isMediaContent)
}

function isMediaBlock(el) {
    return isMediaContent(el) && (el.matches('img, video, iframe') || Boolean(getEl('img, video, iframe', el)))
}

function isPlate(el) {
    if (!el || el.nodeType !== 1) return false
    return el.matches('iframe, video, pre, table, figure, hr, footer') || isPluginPlate(el) || isMediaBlock(el)
}

function quoteLines(el) {
    const box = getEl('p', el) || el
    const clone = box.cloneNode(true)
    for (const br of getAllEls('br', clone)) br.replaceWith('\n')
    return clone.textContent.split('\n').map(line => line.trim()).filter(Boolean)
}

function datedLineCount(lines) {
    return lines.filter(line => dateRe.test(line)).length
}

function isBylineQuote(el) {
    if (!el || el.tagName !== 'BLOCKQUOTE') return false
    const lines = quoteLines(el)
    if (lines.length < 2 || lines.length > 4) return false
    return datedLineCount(lines) >= 1
}

function isDatelineQuote(el) {
    if (!el || el.tagName !== 'BLOCKQUOTE') return false
    if (el.textContent.trim().length > 80) return false
    const lines = quoteLines(el)
    if (!lines.length || lines.length > 3) return false
    return datedLineCount(lines) >= 1
}

function joinQuoteLines(el) {
    const box = getEl('p', el) || el
    const clone = box.cloneNode(true)
    for (const br of getAllEls('br', clone)) br.replaceWith(' · ')
    return clone.innerHTML.trim()
}

function plateFor(el) {
    const media = isMediaBlock(el)
    const figure = createEl(media ? 'figure' : 'div', { className: 'sw-plate' })
    if (media) {
        addClass(figure, 'sw-media')
        if (el.tagName === 'IMG' || getAllEls('img', el).length === 1) addClass(figure, 'sw-image')
    }
    figure.appendChild(el)
    return figure
}

function readCols() {
    return colsStorage.getItem(colsKey) === '1' ? 1 : 2
}

function applyCols(root, cols, text) {
    if (!root) return
    setData(root, 'swCols', cols)
    const label = cols === 2 ? text.singleColumn : text.twoColumns
    for (const btn of getAllEls('.sw-cols button', root)) {
        toggleClass(btn, elementStatus.isActive, cols === 2)
        btn.innerHTML = colsIcons[cols]
        setAttrs(btn, { title: label, 'aria-label': label })
    }
}

function persistCols(cols) {
    colsStorage.setItem(colsKey, String(cols))
}

function buildColsControl(root, text) {
    const wrap = createEl('div', { className: 'sw-cols' })
    const btn = createEl('button', { attrs: { type: 'button' } })
    onListen(btn, 'click', () => {
        const cols = Number(getData(root, 'swCols')) === 1 ? 2 : 1
        applyCols(root, cols, text)
        persistCols(cols)
    })
    wrap.appendChild(btn)

    return wrap
}

function demoteSidebarTitle() {
    const el = getEl(`.${docsifyClasses.sidebar} > h1.${docsifyClasses.appName}`)
    if (!el) return

    const box = createEl('div', { className: docsifyClasses.appName })
    while (el.firstChild) box.appendChild(el.firstChild)
    el.replaceWith(box)
}

function setupNav(onCleanup) {
    const nav = getElByClass(docsifyClasses.appNav)
    const side = getEl(`.${docsifyClasses.sidebar} .${docsifyClasses.appName} a`)
    if (!nav || !side) return

    const link = getEl('.sw-wordmark', nav) || createEl('a', { className: 'sw-wordmark' })
    link.href = side.getAttribute('href')
    link.textContent = side.textContent.trim()
    if (!link.isConnected) nav.prepend(link)

    const narrow = window.matchMedia(mediaQueries.narrow)
    const topMargin = window.$docsify.topMargin
    const observer = new ResizeObserver(([entry]) => {
        const height = Math.ceil(entry.borderBoxSize[0].blockSize)
        setCssVar('--sw-nav-height', height + 'px')
        window.$docsify.topMargin = height
    })

    function reset() {
        observer.disconnect()
        removeCssVar('--sw-nav-height')
        window.$docsify.topMargin = topMargin
    }

    function update() {
        if (narrow.matches) observer.observe(nav, { box: 'border-box' })
        else reset()
    }

    const stop = onListen(narrow, 'change', update)
    update()
    onCleanup(() => {
        stop()
        reset()
    })
}

function alignInitialAnchor(root, onCleanup) {
    const id = new URLSearchParams(location.hash.split('?')[1]).get('id')
    if (!id) return
    const navigation = performance.getEntriesByType('navigation')[0]
    if (navigation?.name !== location.href || navigation.type === 'back_forward' || navigator.userActivation?.hasBeenActive) return

    const target = getElById(id)
    if (!target || !root.contains(target)) return

    const controller = new AbortController()
    let frame
    let start

    function cancel() {
        cancelAnimationFrame(frame)
        controller.abort()
    }

    function align(time) {
        if (!target.isConnected || location.href !== navigation.name) return cancel()
        // Docsify 4 在分栏前启动 500ms 滚动。触底时 scrollY 不变，动画仍可能继续写入。
        start ??= time
        if (time - start < docsifyScrollDuration) {
            frame = requestAnimationFrame(align)
            return
        }

        cancel()
        const block = target.closest('[data-sw-in]')
        const transform = block && getComputedStyle(block).transform
        const shift = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m42 : 0
        const offset = Math.round(target.getBoundingClientRect().top - shift - window.$docsify.topMargin)
        if (offset) window.scrollBy({ top: offset, behavior: 'instant' })
    }

    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange']) {
        onListen(window, type, cancel, { capture: true, passive: true, signal: controller.signal })
    }
    onCleanup(cancel)
    frame = requestAnimationFrame(align)
}

function buildMast(root, slots, text) {
    const h1 = getEl(':scope > h1', root)

    const slotsAt = at => (slots || []).reduce((out, slot) => {
        if (slot.at !== at) return out
        const el = slot.take()
        if (el) out.push(el)
        return out
    }, [])

    let coverParagraph = null
    let bylineQuote = null

    if (h1) {
        let node = h1.nextElementSibling
        let steps = 0
        while (node && steps < 4) {
            if (/^H[2-6]$/.test(node.tagName)) break
            if (!coverParagraph && isImageParagraph(node)) {
                coverParagraph = node
                node = node.nextElementSibling
                steps++
                continue
            }
            if (!bylineQuote && isBylineQuote(node)) bylineQuote = node
            break
        }
    }

    const mast = createEl('div', { className: 'sw-mast' })
    if (h1) mast.appendChild(h1)

    const line = createEl('div', { className: 'sw-mastline' })
    slotsAt('line').forEach(el => line.appendChild(el))

    const meta = createEl('div', { className: 'sw-meta' })
    slotsAt('meta').forEach(el => meta.appendChild(el))

    meta.appendChild(buildColsControl(root, text))
    line.appendChild(meta)

    if (bylineQuote) {
        const byline = createEl('p', { className: 'sw-byline' })
        byline.innerHTML = joinQuoteLines(bylineQuote)
        line.appendChild(byline)
        bylineQuote.remove()
    }

    mast.appendChild(line)

    root.insertBefore(mast, root.firstElementChild)

    if (coverParagraph) {
        const cover = plateFor(coverParagraph)
        addClass(cover, 'sw-cover')
        mast.after(cover)
    }
}

function buildSections(root) {
    const content = Array.from(root.children)
        .filter(el => !hasClass(el, 'sw-mast') && !hasClass(el, 'sw-cover'))

    if (!content.length) return

    const fragment = document.createDocumentFragment()
    let section = null
    let run = null
    let justOpened = false

    function openSection(heading) {
        section = createEl('section', { className: 'sw-sec' })
        setCssVar('--sw-delay', '0ms', section)
        run = null
        justOpened = Boolean(heading)

        if (heading) {
            const head = createEl('div', { className: 'sw-sec-head' })
            head.appendChild(heading)
            section.appendChild(head)
        }

        fragment.appendChild(section)
    }

    function openRun() {
        run = createEl('div', { className: 'sw-run' })
        section.appendChild(run)
        return run
    }

    for (const el of content) {
        // 移动 iframe 或其祖先会重载内嵌页面，在原位保留整个内容块。
        if (el.matches('iframe, :has(iframe)')) {
            root.insertBefore(fragment, el)
            addClass(el, 'sw-plate')
            if (isMediaBlock(el)) addClass(el, 'sw-media')
            section = null
            continue
        }

        if (el.tagName === 'H2') {
            openSection(el)
            continue
        }

        if (!section) openSection(null)

        if (justOpened && isDatelineQuote(el)) {
            addClass(el, 'sw-dateline')
            getEl('.sw-sec-head', section).appendChild(el)
            justOpened = false
            continue
        }
        justOpened = false

        if (isPlate(el)) {
            run = null
            section.appendChild(plateFor(el))
            continue
        }

        if (!run) openRun()
        run.appendChild(el)
    }

    root.appendChild(fragment)

    for (const group of getAllEls('.sw-run', root)) {
        if (!group.children.length) continue
        const onlyHeads = Array.from(group.children).every(el => /^H[3-6]$/.test(el.tagName))
        if (onlyHeads) addClass(group, 'sw-run--head')
    }
}

function setupMotion(root) {
    addClass(document.documentElement, 'sw-motion')

    const targets = []

    const title = getEl('.sw-mast > h1', root)
    if (title) targets.push(title)

    let index = 0
    for (const el of getAllEls(':scope > .sw-plate:not(.sw-cover), :scope > .sw-sec > *', root)) {
        if (hasClass(el, 'sw-sec-head')) index = 0
        setCssVar('--sw-delay', Math.min(index, 3) * 70 + 'ms', el)
        targets.push(el)
        index++
    }

    const cover = getEl('.sw-cover', root)
    if (!targets.length && !cover) return

    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue
            requestAnimationFrame(() => {
                addClass(entry.target, 'sw-in')
            })
            observer.unobserve(entry.target)
        }
    })

    for (const el of targets) {
        setData(el, 'swIn', '')
        observer.observe(el)
    }
    if (cover) observer.observe(cover)

    return observer
}

export function renderTheme(options) {
    const onCleanup = options && options.onCleanup
    const root = getElByClass(docsifyClasses.markdownSection)
    let observer = null
    let titleTimer = 0

    if (root && getData(root, 'swOn') !== '1') {
        setData(root, 'swOn', '1')
        demoteSidebarTitle()
        setupNav(onCleanup)
        buildMast(root, takeSlots(root), options.text.themeLocal)
        buildSections(root)
        applyCols(root, readCols(), options.text.themeLocal)
        addClass(document.documentElement, 'sw-active')
        observer = setupMotion(root)
        if (firstRender) alignInitialAnchor(root, onCleanup)

        const title = getEl('.sw-mast > h1', root)
        if (title) titleTimer = window.setTimeout(() => addClass(title, 'sw-in'), 60)
    }

    firstRender = false
    const stopPlugin = setupPlugin(options.text)

    onCleanup(() => {
        window.clearTimeout(titleTimer)
        if (observer) observer.disconnect()
        stopPlugin()
        removeClass(document.documentElement, 'sw-active sw-motion')
    })
}
