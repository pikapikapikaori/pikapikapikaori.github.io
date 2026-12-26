import { docsifyClasses } from '../utils/constants.js'
import { arrow } from '../utils/icons.js'
import { calLocalized } from '../utils/localization.js'
import { is404Page } from '../utils/common.js'
import { createEl, getEl, getAllEls } from '../utils/dom.js'

let paginationOptions = {
    enable: false,
    localization: {
        previousText: 'PREVIOUS',
        nextText: 'NEXT'
    },
    crossChapter: false,
    crossChapterText: false
}

export const paginationContainerClass = 'docsify-pagination-container'

function routeOf(href) {
    const path = href.split('?')[0]
    try {
        return decodeURIComponent(path)
    } catch {
        return path
    }
}

function renderLink(link, previous, label, showChapter) {
    const item = createEl('div', {
        className: 'pagination-item pagination-item--' + (previous ? 'previous' : 'next')
    })
    const anchor = createEl('a', { attrs: { href: link.getAttribute('href') } })
    if (link.target === '_blank') {
        anchor.target = '_blank'
        anchor.rel = 'noopener'
    }
    const caption = createEl('div', { className: 'pagination-item-label' })
    const icon = createEl('span', { className: 'pagination-item-icon', html: previous ? arrow.prev : arrow.next })
    const text = createEl('span', { text: label })
    if (previous) caption.append(icon, text)
    else caption.append(text, icon)
    anchor.append(caption, createEl('div', { className: 'pagination-item-title', text: link.textContent.trim() }))
    if (showChapter) {
        const chapter = link.closest(`.${docsifyClasses.sidebarNav} > ul > li`)
        const name = getEl(':scope > p', chapter)?.textContent || ''
        anchor.append(createEl('div', { className: 'pagination-item-subtitle', text: name }))
    }
    item.append(anchor)
    return item
}

function plugin(hook, vm) {
    if (!paginationOptions.enable) return

    hook.afterEach(html => html + `<div class="${paginationContainerClass}"></div>`)
    hook.doneEach(function () {
        const container = getEl('.' + paginationContainerClass)
        if (!container || is404Page()) return
        const path = routeOf(vm.router.toURL(vm.route.path))
        const links = getAllEls(`.${docsifyClasses.sidebarNav} li a[href]:not(.${docsifyClasses.sectionLink})`)
        const current = links.find(link => routeOf(link.getAttribute('href')) === path)
        if (!current) return

        const group = current.closest('ul')
        const { crossChapter, crossChapterText } = paginationOptions
        const pages = crossChapter ? links : links.filter(link => link.closest('ul') === group)
        const index = pages.indexOf(current)
        const { previousText, nextText } = calLocalized(paginationOptions.localization, vm.route.path)
        if (index > 0) container.append(renderLink(pages[index - 1], true, previousText, crossChapterText))
        if (pages[index + 1]) container.append(renderLink(pages[index + 1], false, nextText, crossChapterText))
    })
}

window.$docsify['pagination'] = Object.assign(
    paginationOptions,
    window.$docsify['pagination']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
