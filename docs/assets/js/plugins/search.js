import { docsifyClasses, elementStatus, mediaQueries, storagePrefix } from '../utils/constants.js'
import { createEl, getAllEls, getElByClass, onListen, setAttrs, toggleClass } from '../utils/dom.js'
import { article } from '../utils/icons.js'
import { isEditable, isSingleKey } from '../utils/keyboard.js'
import { calLocalized, matchesLocalePath } from '../utils/localization.js'
import { createStorage } from '../utils/storage.js'
import { unwrapTextAnnotations } from './replaceHtmlAnnotation.js'
import { hasTocClass } from './tocPage.js'
import { imageViewerOpenClass } from './viewFullImage.js'

let searchOptions = {
    enable: false,
    paths: 'auto',
    depth: 2,
    maxAge: 86400000,
    localization: {
        homePath: '/',
        placeholder: 'Type to search',
        noData: 'No Results!',
        clearSearch: 'Clear search'
    },
    hideOtherSidebarContent: false,
    requestHeaders: window.$docsify.requestHeaders
}

const searchClass = 'search'
const clearButtonClass = 'clear-button'
const hideClass = 'hide'

function searchText(html) {
    const content = createEl('template', { html: unwrapTextAnnotations(html) }).content
    for (const el of getAllEls('script, style, template, [hidden]', content)) el.remove()
    for (const image of getAllEls('img[alt]', content)) image.replaceWith(image.alt)
    for (const el of getAllEls('br, td, th', content)) el.after(' ')
    return content.textContent.replace(/\s+/g, ' ').trim()
}

function indexPage(router, path, markdown, depth) {
    const sections = []
    const options = window.marked.getDefaults()
    const { slugify } = Docsify
    slugify.clear()
    try {
        for (const token of window.marked.lexer(markdown, options)) {
            if (token.type === 'space') continue
            let html
            if (token.type === 'heading') {
                const id = token.text.match(/(?:^|\s):id=([^\s]+)/)?.[1]
                const title = token.text.replace(/(?:<!--\s*)?\{docsify-ignore(?:-all)?\}(?:\s*-->)?/g, '')
                    .replace(/(?:^|\s):[\w-]+(?:=[^\s]+)?/g, '').trim()
                // 深层标题也会占用同名锚点的序号。
                html = window.marked.parseInline(title)
                const slug = slugify(id || html)
                if (token.depth <= depth) {
                    sections.push({ title: searchText(html), href: router.toURL(path, { id: slug }), body: '' })
                    continue
                }
            } else {
                html = window.marked.parser([token], options)
            }
            const text = searchText(html)
            if (!text) continue
            if (!sections.length) sections.push({ title: path.slice(1), href: router.toURL(path), body: '' })
            const section = sections.at(-1)
            section.body += (section.body ? '\n' : '') + text
        }
    } finally {
        slugify.clear()
    }
    return sections
}

function pagePaths(vm, homePath) {
    const paths = new Set()
    const add = path => {
        if (path !== homePath && matchesLocalePath(path, homePath)) paths.add(path)
    }
    if (Array.isArray(searchOptions.paths)) {
        searchOptions.paths.forEach(add)
    } else {
        for (const link of getAllEls(`.${docsifyClasses.sidebarNav} a[href]:not(.${docsifyClasses.sectionLink}):not([data-nosearch])`)) {
            if (!Docsify.util.isAbsolutePath(link.getAttribute('href'))) add(vm.router.parse(link.href).path)
        }
    }
    // Use the same README route even when the sidebar omits the homepage.
    paths.add(homePath + 'README')
    return paths
}

function cacheKey(homePath) {
    return storagePrefix + 'search:v2:' + homePath + ':' + searchOptions.depth
}

function cachedPages(storage, key, homePath) {
    const cached = storage.getJSON(key)
    if (!cached?.pages || !(cached.expires > Date.now())) return {}
    const pages = {}
    for (const [path, sections] of Object.entries(cached.pages)) {
        if (path === homePath || !path.startsWith(homePath) || !Array.isArray(sections)) continue
        if (sections.every(section => typeof section?.title === 'string' && typeof section.body === 'string' &&
            typeof section.href === 'string' && section.href.startsWith('#' + homePath))) {
            pages[path] = sections
        }
    }
    return pages
}

function normalize(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function findResults(pages, query) {
    const terms = normalize(query).split(/[\s\-，\\/]+/).filter(Boolean)
    if (terms.length > 1) terms.unshift(normalize(query))
    const patterns = terms.map(term => ({
        length: term.length,
        pattern: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    }))
    const results = []
    for (const sections of Object.values(pages)) {
        for (const section of sections) {
            const title = normalize(section.title.trim())
            if (!title) continue
            const body = normalize(section.body.trim())
            let score = 0
            const excerpts = []
            for (const { length, pattern } of patterns) {
                const offset = body.search(pattern)
                if (title.search(pattern) >= 0) score += 3
                else if (offset !== -1) score += 2
                else continue

                if (body) {
                    const start = Math.max(0, offset - 10)
                    const end = start === 0 ? 70 : offset + length + 60
                    excerpts.push({ text: body.slice(start, end), pattern })
                }
            }
            if (score) results.push({ title, href: section.href, score, excerpts })
        }
    }
    return results.sort((a, b) => b.score - a.score)
}

function renderResult({ title, href, excerpts }) {
    const post = createEl('div', { className: 'matching-post' })
    const link = createEl('a', { attrs: { href } })
    const description = createEl('p')
    for (const { text, pattern } of excerpts) {
        let cursor = 0
        description.append('...')
        for (const match of text.matchAll(pattern)) {
            description.append(text.slice(cursor, match.index), createEl('em', {
                className: 'search-keyword', text: match[0]
            }))
            cursor = match.index + match[0].length
        }
        description.append(text.slice(cursor), '...')
    }
    link.append(createEl('h2', { text: title }), description)
    post.append(link)
    return post
}

function bindKeys(input, clear) {
    const narrow = window.matchMedia(mediaQueries.narrow)
    let heldKey = null
    onListen(document, 'keydown', event => {
        if (!isSingleKey(event)) return
        if (document.body.classList.contains(hasTocClass) || document.body.classList.contains(imageViewerOpenClass)) return
        if (event.key === 'Escape' && event.target === input) {
            event.preventDefault()
            clear()
            input.blur()
            return
        }
        if (event.code !== 'Slash' && event.code !== 'NumpadDivide') return
        if (event.repeat) {
            if (heldKey === event.code && event.target === input) event.preventDefault()
            return
        }
        if (isEditable(event.target)) return
        event.preventDefault()
        heldKey = event.code
        toggleClass(document.body, elementStatus.close, narrow.matches)
        queueMicrotask(() => input.focus())
    })
    onListen(document, 'keyup', event => {
        if (heldKey === event.code) heldKey = null
    })
    onListen(window, 'blur', () => { heldKey = null })
}

function plugin(hook, vm) {
    if (!searchOptions.enable) return

    const storage = createStorage('local')
    const root = createEl('div', { className: searchClass })
    const input = createEl('input', { attrs: { type: 'search' } })
    const button = createEl('button', {
        className: clearButtonClass, attrs: { type: 'button' }, html: article.clearSearch
    })
    const panel = createEl('div', { className: 'results-panel', data: { fadeEdge: '' } })
    const list = createEl('div', { className: 'results-list' })
    panel.append(list)
    let pages = {}
    let labels
    let homePath
    let timer
    let pending
    let lastQuery = ''

    function render() {
        const query = input.value.trim()
        const show = Boolean(query)
        toggleClass(button, elementStatus.show, show)
        toggleClass(panel, elementStatus.show, show)
        if (searchOptions.hideOtherSidebarContent) {
            toggleClass(getElByClass(docsifyClasses.sidebarNav), hideClass, show)
        }
        if (query !== lastQuery) panel.scrollTop = 0
        lastQuery = query
        if (!query) {
            list.replaceChildren()
            return
        }
        const results = findResults(pages, query)
        if (results.length) list.replaceChildren(...results.map(renderResult))
        else list.replaceChildren(createEl('p', { className: 'empty', text: labels.noData }))
    }

    function clear() {
        clearTimeout(timer)
        input.value = ''
        render()
    }

    hook.mounted(() => {
        const wrap = createEl('div', { className: 'input-wrap' })
        wrap.append(input, button)
        root.append(wrap, panel)
        const sidebar = getElByClass(docsifyClasses.sidebar)
        const name = getElByClass(docsifyClasses.appName, sidebar)
        if (name) name.after(root)
        else sidebar.prepend(root)
        bindKeys(input, clear)
        onListen(button, 'click', () => {
            clear()
            input.focus()
        })
        onListen(root, 'click', event => {
            if (!event.target.closest('a')) event.stopPropagation()
        })
        onListen(input, 'input', () => {
            clearTimeout(timer)
            timer = setTimeout(render, 100)
        })
    })

    hook.beforeEach(content => {
        pending?.abort()
        clearTimeout(timer)
        return content
    })

    hook.doneEach(async () => {
        const path = vm.route.path
        labels = calLocalized(searchOptions.localization, path)
        const query = vm.route.query.s
        if (query != null || labels.homePath !== homePath) input.value = query || ''
        homePath = labels.homePath
        const { placeholder, clearSearch } = labels
        setAttrs(input, { title: placeholder, 'aria-label': placeholder, placeholder })
        setAttrs(button, { title: clearSearch, 'aria-label': clearSearch })

        // 每批请求独占索引与缓存键。切回同一语言时，上一批任务仍然失效。
        pending?.abort()
        pending = new AbortController()
        const { signal } = pending
        const stale = () => signal.aborted || vm.route.path !== path
        const key = cacheKey(homePath)
        const index = cachedPages(storage, key, homePath)
        pages = index
        render()
        const missing = [...pagePaths(vm, homePath)].filter(url => !index[url])
        if (!missing.length) return
        const loaded = await Promise.allSettled(missing.map(async url => {
            const response = await fetch(vm.router.getFile(url), { headers: searchOptions.requestHeaders, signal })
            if (!response.ok || stale()) return
            const markdown = await response.text()
            if (!stale()) return indexPage(vm.router, url, markdown, searchOptions.depth)
        }))
        if (stale()) return
        loaded.forEach((result, i) => {
            if (result.status === 'fulfilled' && result.value) index[missing[i]] = result.value
        })
        storage.setJSON(key, { pages: index, expires: Date.now() + searchOptions.maxAge })
        if (input.value) render()
    })
}

if (Array.isArray(window.$docsify['search'])) {
    window.$docsify['search'] = { enable: true, paths: window.$docsify['search'] }
}
window.$docsify['search'] = Object.assign(
    searchOptions,
    window.$docsify['search']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
