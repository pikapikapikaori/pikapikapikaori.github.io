(function () {
    'use strict'

    const App = window.App = window.App || {}
    const feed = App.feed = {}
    const config = App.config
    const i18n = App.i18n

    function extractContent(html, excerptLen) {
        try {
            const doc = new DOMParser().parseFromString(html, 'text/html')
            const imgEl = doc.querySelector('figure img, img')
            const cover = imgEl ? (imgEl.getAttribute('src') || '') : ''

            const paragraphs = []
            let remaining = excerptLen
            for (const el of doc.body.children) {
                if (paragraphs.length === 2 || remaining <= 0) break
                if (el.tagName !== 'P') continue

                el.querySelectorAll('script, style').forEach(node => node.remove())
                const text = el.textContent
                    .replace(/\{docsify-[a-z-]+\}/gi, '')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .slice(0, remaining)
                if (!text) continue

                paragraphs.push(text)
                remaining -= text.length
            }

            return { cover, excerpt: paragraphs.join('\n') }
        } catch {
            return { cover: '', excerpt: '' }
        }
    }

    function filterEntriesByLang(entries, lang) {
        if (!i18n.languages.includes(lang)) return []

        const prefix = `/${lang}/`
        const matches = []
        for (const entry of entries) {
            const link = entry.querySelector(':scope > link')?.getAttribute('href')
            if (link?.split('#')[1]?.startsWith(prefix)) matches.push({ entry, link })
        }
        return matches
    }

    function parseAtom(xml, lang) {
        const doc = new DOMParser().parseFromString(xml, 'application/xml')
        if (doc.querySelector('parsererror')) throw new Error('XML parse error')

        const entries = [].slice.call(doc.querySelectorAll('entry'), 0, config.blog.scanLimit)

        return filterEntriesByLang(entries, lang).map(function ({ entry, link }) {
            const titleEl = entry.querySelector('title')
            const cEl = entry.querySelector('content')
            const uEl = entry.querySelector('updated')

            const title = titleEl ? titleEl.textContent.trim() : ''
            const raw = cEl ? cEl.textContent : ''
            const upd = uEl ? uEl.textContent : ''

            const info = extractContent(raw, config.blog.excerptLength)

            return {
                title: title,
                link: link,
                cover: info.cover,
                excerpt: info.excerpt,
                date: upd.slice(0, 10).replace(/-/g, '.')
            }
        }).filter(function (p) { return p.title })
    }

    function getFallback(lang) {
        return i18n.list('common.fallbackPosts', lang) || []
    }

    feed.loadPosts = function (lang) {
        lang = lang || i18n.defaultLang

        return fetch(i18n.t('common.feed.href'), { mode: 'cors', credentials: 'omit' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status)
                return res.text()
            })
            .then(function (text) {
                const filtered = parseAtom(text, lang)

                if (!filtered.length) {
                    return getFallback(lang)
                }

                return filtered.slice(0, config.blog.postLimit)
            })
            .catch(function () {
                return getFallback(lang)
            })
    }
})()
