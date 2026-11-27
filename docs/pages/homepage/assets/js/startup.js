(function () {
    'use strict'

    const themes = {
        light: 'light',
        dark: 'dark'
    }
    const pageColors = {
        light: '#F2EDE4',
        dark: '#101214'
    }
    const mediaDark = '(prefers-color-scheme: dark)'

    function systemTheme() {
        const dark = window.matchMedia && window.matchMedia(mediaDark).matches

        return dark ? themes.dark : themes.light
    }

    const parts = location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean)
    const embedded = location.pathname.startsWith('/apps/') || location.pathname.startsWith('/pages/')
    const deploymentPrefix = embedded ? 'pikapikapi:' : ''
    const storagePrefix = deploymentPrefix + 'homepage:'
    const themeStorageKey = storagePrefix + 'theme'
    window.appRuntime = { deploymentPrefix, storagePrefix, themeStorageKey }

    let theme = null
    try {
        const saved = localStorage.getItem(themeStorageKey)
        if (saved === themes.light || saved === themes.dark) theme = saved
    } catch {
    }

    const followsSystem = !theme

    if (!theme) theme = systemTheme()

    document.documentElement.dataset.theme = theme

    const meta = document.querySelector('meta[name="theme-color"]')

    if (meta) meta.setAttribute('content', pageColors[theme])

    if (followsSystem && window.matchMedia) {
        const darkQuery = window.matchMedia(mediaDark)
        const onDarkQueryChange = function (event) {
            let saved = null
            try {
                const current = localStorage.getItem(themeStorageKey)
                if (current === themes.light || current === themes.dark) saved = current
            } catch {
            }

            if (saved) return

            const nextTheme = event.matches ? themes.dark : themes.light
            document.documentElement.dataset.theme = nextTheme
            if (meta) meta.setAttribute('content', pageColors[nextTheme])
        }

        if (typeof darkQuery.addEventListener === 'function') {
            darkQuery.addEventListener('change', onDarkQueryChange)
        } else {
            darkQuery.addListener(onDarkQueryChange)
        }
    }

    if (!('serviceWorker' in navigator) || !window.isSecureContext) return

    if (embedded) {
        import('../../../../assets/js/worker/client.js').then(function (mod) {
            mod.connect({
                swUrl: '../../sw.js',
                project: parts.slice(-2).join('/') + '/'
            })
        }).catch(function () {
        })
        return
    }

    const swUrl = './sw.js'
    const visitId = window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
    let registration = null
    let started = false
    let ticket = 0

    function target () {
        if (registration) {
            const worker = registration.active || registration.installing || registration.waiting
            if (worker) return worker
        }
        return navigator.serviceWorker.controller
    }

    function whenActivated (worker, fn) {
        if (worker.state === 'activated') {
            fn(worker)
            return
        }
        worker.addEventListener('statechange', function onState () {
            if (worker.state !== 'activated') return
            worker.removeEventListener('statechange', onState)
            fn(worker)
        })
    }

    function whenIdle (fn) {
        if (window.requestIdleCallback) window.requestIdleCallback(fn)
        else setTimeout(fn, 0)
    }

    function sendStart () {
        if (started) return
        started = true
        const current = ++ticket
        whenIdle(function () {
            if (current !== ticket) return
            const worker = target()
            if (!worker) {
                started = false
                return
            }
            whenActivated(worker, function (ready) {
                if (current !== ticket) return
                ready.postMessage({ type: 'START', visitId: visitId })
            })
        })
    }

    function onReady () {
        navigator.serviceWorker.register(swUrl).then(function (reg) {
            registration = reg
            sendStart()
        }).catch(function () {})
    }

    if (document.readyState === 'loading') {
        window.addEventListener('load', onReady, { once: true })
    } else {
        onReady()
    }

    window.addEventListener('pageshow', function (event) {
        if (event.persisted) sendStart()
    })

    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') sendStart()
    })

    window.addEventListener('pagehide', function () {
        ticket++
        started = false
        const worker = target()
        if (worker) worker.postMessage({ type: 'PAUSE', reason: 'hidden', visitId: visitId })
    })
})()
