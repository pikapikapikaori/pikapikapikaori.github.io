(function () {
    'use strict'

    const App = window.App = window.App || {}
    const layouts = App.layouts = {}

    const storage = App.storage
    const layoutName = storage.names.layout
    const rootId = 'layoutRoot'
    const files = {
        html: 'html/index.html',
        css: 'css/main.css',
        js: 'js/main.js'
    }
    let current = null
    let requestSeq = 0
    const listeners = []
    const retryImports = Object.create(null)

    function normalize(id) {
        return App.config.layouts.indexOf(id) === -1 ? null : id
    }

    function layoutUrl(id, file) {
        return new URL('assets/layout/' + id + '/' + file, document.baseURI).href
    }

    function fetchHtml(url) {
        return fetch(url, { credentials: 'same-origin' }).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status)
            return res.text()
        })
    }

    function loadCss(url) {
        return new Promise(function (resolve, reject) {
            const link = document.createElement('link')
            link.rel = 'stylesheet'
            link.href = url
            link.media = 'not all'
            link.onload = function () { resolve(link) }
            link.onerror = function () {
                link.remove()
                reject(new Error('CSS load failed: ' + url))
            }
            document.head.appendChild(link)
        })
    }

    function removeLink(link) {
        if (link && link.parentNode) link.parentNode.removeChild(link)
    }

    layouts.initId = function () {
        return normalize(storage.get(layoutName)) || normalize(App.config.defaultLayout) || App.config.layouts[0]
    }

    layouts.currentId = function () {
        return current ? current.id : null
    }

    layouts.onChange = function (fn) {
        listeners.push(fn)

        return function () {
            const i = listeners.indexOf(fn)
            if (i !== -1) listeners.splice(i, 1)
        }
    }

    function notify() {
        listeners.slice().forEach(function (fn) {
            try { fn(layouts.currentId()) } catch {}
        })
    }

    function setLayoutAttr(value) {
        if (value) {
            document.documentElement.dataset.layout = value
        } else {
            delete document.documentElement.dataset.layout
        }
    }

    function renderFallback(root) {
        root.innerHTML =
            '<div class="layout-fallback" role="alert">' +
                '<div class="layout-fallback-text" data-i18n="layout.loadFailed"></div>' +
                '<div class="layout-fallback-controls" data-slot="controls"></div>' +
            '</div>'

        App.i18n.refresh()
        App.controls.attach(root.querySelector('.layout-fallback-controls'))
        App.controls.refresh()
    }

    function mountLayout(instance, root, id, link) {
        link.media = 'all'
        setLayoutAttr(id)
        App.i18n.refresh()
        App.site.apply(root)

        const handle = instance.mount(root)

        if (!handle || typeof handle.unmount !== 'function') {
            throw new Error('Layout mount() returned no handle: ' + id)
        }

        App.controls.attach(root.querySelector('[data-slot="controls"]'))
        App.controls.refresh()

        return handle
    }

    layouts.load = function (id) {
        id = normalize(id)

        if (!id) {
            return Promise.resolve({ id: layouts.currentId(), ok: false })
        }

        const request = ++requestSeq
        if (current && current.id === id) {
            return Promise.resolve({ id: id, ok: true, same: true })
        }

        const root = document.getElementById(rootId)

        if (!root) {
            return Promise.resolve({ id: layouts.currentId(), ok: false })
        }

        let cancelled = false
        let newLink = null
        let jsUrl = layoutUrl(id, files.js)

        if (retryImports[id]) jsUrl += '?retry=' + retryImports[id]

        function releaseNewLink() {
            cancelled = true
            removeLink(newLink)
            newLink = null
        }

        return Promise.all([
            fetchHtml(layoutUrl(id, files.html)),
            loadCss(layoutUrl(id, files.css)).then(function (link) {
                newLink = link
                if (cancelled) removeLink(link)
                return link
            }),
            import(jsUrl)
        ]).then(function (values) {
            const html = values[0]
            const link = values[1]
            const module = values[2]
            const instance = module && module.default ? module.default : module

            if (request !== requestSeq) {
                releaseNewLink()
                return { id: layouts.currentId(), ok: false, stale: true }
            }

            if (!instance || typeof instance.mount !== 'function') {
                releaseNewLink()
                throw new Error('Layout module has no mount(): ' + id)
            }

            const previous = current
            const previousNodes = Array.prototype.slice.call(root.childNodes)
            const previousLayout = document.documentElement.dataset.layout || ''
            let handle = null

            try {
                if (previous && previous.handle &&
                    typeof previous.handle.unmount === 'function') {
                    previous.handle.unmount()
                }

                root.innerHTML = html
                handle = mountLayout(instance, root, id, link)
            } catch (err) {
                /* 挂载失败也要换地址重试，否则同 id 重试仍命中浏览器缓存的模块结果。 */
                retryImports[id] = (retryImports[id] || 0) + 1

                if (handle && typeof handle.unmount === 'function') {
                    try { handle.unmount() } catch {}
                }

                releaseNewLink()
                root.innerHTML = ''
                previousNodes.forEach(function (node) { root.appendChild(node) })
                setLayoutAttr(previousLayout)

                if (previous) {
                    try {
                        previous.handle = mountLayout(
                            previous.instance, root, previous.id, previous.link
                        )
                    } catch {
                        previous.handle = null
                        renderFallback(root)
                    }
                } else {
                    renderFallback(root)
                }

                return { id: layouts.currentId(), ok: false, error: err }
            }

            if (previous) removeLink(previous.link)

            current = { id: id, link: link, instance: instance, handle: handle }
            App.controls.refresh()
            if (previous) App.utils.scrollToTopInstant()
            notify()

            return { id: id, ok: true }
        }).catch(function (err) {
            releaseNewLink()

            if (request === requestSeq) {
                retryImports[id] = (retryImports[id] || 0) + 1

                if (!current) renderFallback(root)
            }

            return { id: layouts.currentId(), ok: false, error: err }
        })
    }

    layouts.select = function (id) {
        return layouts.load(id).then(function (result) {
            if (result.ok) storage.set(layoutName, result.id)
            return result
        })
    }
})()
