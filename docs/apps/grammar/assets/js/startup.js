(function () {
    'use strict'

    const colorLight = '#fafaf7'
    const colorDark = '#0f1115'
    const mediaDark = '(prefers-color-scheme: dark)'

    function applyThemeColor() {
        const meta = document.querySelector('meta[name="theme-color"]')
        if (!meta) return
        const mode = document.documentElement.getAttribute('data-theme')
        const dark = mode === 'dark' || (mode === 'auto' && window.matchMedia(mediaDark).matches)
        meta.setAttribute('content', dark ? colorDark : colorLight)
    }

    const parts = location.pathname.split('/').filter(Boolean)
    if (parts[parts.length - 1] === 'index.html') parts.pop()
    const embedded = location.pathname.startsWith('/apps/') || location.pathname.startsWith('/pages/')
    const deploymentPrefix = embedded ? 'pikapikapi:' : ''
    const storagePrefix = deploymentPrefix + 'grammar:'
    const themeStorageKey = storagePrefix + 'theme'

    // 读取挂住时须及时报错，页面不能无限等待。
    const versionTimeoutMs = 10000

    function loadVersion() {
        const versionUrl = new URL('assets/resources/meta/file-cache.json', document.baseURI)
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), versionTimeoutMs)
        return fetch(versionUrl, { cache: 'no-store', signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error(`无法读取项目版本文件（${response.status}）`)
                return response.json()
            })
            .then((data) => {
                const version = typeof data?.version === 'string' ? data.version.trim() : ''
                if (!/^\d+(?:\.\d+)*$/.test(version)) throw new Error('项目版本文件格式错误')
                return version
            })
            .catch((error) => {
                if (error?.name === 'AbortError') throw new Error('无法读取项目版本文件（等待超时）')
                throw error
            })
            .finally(() => clearTimeout(timer))
    }

    const versionPromise = loadVersion()
    versionPromise.catch(() => {   })
    window.appRuntime = { deploymentPrefix, storagePrefix, themeStorageKey, versionPromise }

    try {
        let theme = localStorage.getItem(themeStorageKey) || 'auto'
        if (theme !== 'auto' && theme !== 'light' && theme !== 'dark') theme = 'auto'
        document.documentElement.setAttribute('data-theme', theme)
    } catch {   }

    applyThemeColor()

    const darkQuery = window.matchMedia(mediaDark)
    if (typeof darkQuery.addEventListener === 'function') {
        darkQuery.addEventListener('change', applyThemeColor)
    } else {
        darkQuery.addListener(applyThemeColor)
    }

    const observer = new MutationObserver(applyThemeColor)
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })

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
