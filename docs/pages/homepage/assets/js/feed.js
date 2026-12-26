(function () {
    'use strict'

    const App = window.App = window.App || {}
    const feed = App.feed = {}
    const config = App.config
    const i18n = App.i18n

    let boilerplateRe = null

    function boilerplatePattern() {
        if (boilerplateRe) return boilerplateRe

        const phrases = i18n.mergedList('feed.boilerplate')
        if (!phrases.length) return null

        boilerplateRe = new RegExp(phrases.map(function (phrase) {
            return String(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        }).join('|'), 'i')

        return boilerplateRe
    }

    function extractContent(html, excerptLen) {
        try {
            const doc = new DOMParser().parseFromString(html, 'text/html')
            const boilerplate = boilerplatePattern()

            const imgEl = doc.querySelector('figure img, img')
            const cover = imgEl ? (imgEl.getAttribute('src') || '') : ''

            doc.querySelectorAll('h1, figure, script, style').forEach(function (el) {
                el.remove()
            })
            doc.querySelectorAll('blockquote').forEach(function (el) {
                if (boilerplate && boilerplate.test(el.textContent)) el.remove()
            })

            const fullText = (doc.body.textContent || '')
                .replace(/\{docsify-[a-z-]+\}/gi, '')
                .replace(/\s+/g, ' ')
                .trim()

            return { cover, excerpt: fullText.slice(0, excerptLen) }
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
        const map = config.fallbackPosts || {}
        return map[lang] || map[i18n.defaultLang] || []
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
