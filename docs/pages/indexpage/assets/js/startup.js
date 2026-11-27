(function () {
    'use strict'

    const parts = location.pathname.split('/').filter(Boolean)
    if (parts[parts.length - 1] === 'index.html') parts.pop()
    const embedded = location.pathname.startsWith('/apps/') || location.pathname.startsWith('/pages/')
    const deploymentPrefix = embedded ? 'pikapikapi:' : ''
    const storagePrefix = deploymentPrefix + 'indexpage:'
    const themeStorageKey = storagePrefix + 'theme-mode'
    window.appRuntime = { deploymentPrefix, storagePrefix, themeStorageKey }
    const themeLightColor = '#f7f3ea'
    const themeDarkColor = '#15130f'

    let mode = 'auto'
    try {
        const stored = localStorage.getItem(themeStorageKey)
        if (stored === 'auto' || stored === 'light' || stored === 'dark') mode = stored
    } catch {
        mode = 'auto'
    }
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const theme = mode === 'dark' || (mode === 'auto' && systemDark) ? 'dark' : 'light'
    document.documentElement.setAttribute('data-theme-mode', mode)
    document.documentElement.setAttribute('data-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? themeDarkColor : themeLightColor)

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
