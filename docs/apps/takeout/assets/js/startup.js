(async function () {
    'use strict'

    const colorLight = '#f6f7f9'
    const colorDark = '#131418'

    const parts = location.pathname.split('/').filter(Boolean)
    if (parts[parts.length - 1] === 'index.html') parts.pop()
    const embedded = location.pathname.startsWith('/apps/') || location.pathname.startsWith('/pages/')
    const deploymentPrefix = embedded ? 'pikapikapi:' : ''
    const storagePrefix = deploymentPrefix + 'takeout:'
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

    function applyThemeColor() {
        const meta = document.querySelector('meta[name="theme-color"]')
        if (!meta) return
        const dark = document.documentElement.dataset.theme === 'dark'
        meta.setAttribute('content', dark ? colorDark : colorLight)
    }

    const mediaDark = '(prefers-color-scheme: dark)'

    let mode = 'auto'
    try {
        mode = localStorage.getItem(themeStorageKey) || 'auto'
    } catch {   }
    if (mode !== 'auto' && mode !== 'light' && mode !== 'dark') mode = 'auto'

    const darkQuery = matchMedia(mediaDark)
    const real = mode === 'dark' ? 'dark'
        : mode === 'light' ? 'light'
            : (darkQuery.matches ? 'dark' : 'light')
    document.documentElement.dataset.theme = real
    document.documentElement.dataset.themeMode = mode

    function onDarkQueryChange(event) {
        if (document.documentElement.dataset.themeMode !== 'auto') return
        document.documentElement.dataset.theme = event.matches ? 'dark' : 'light'
    }

    darkQuery.addEventListener('change', onDarkQueryChange)

    applyThemeColor()

    const observer = new MutationObserver(applyThemeColor)
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })

    if (!('serviceWorker' in navigator) || !window.isSecureContext) return

    const { isServiceWorkerPaused, configureServiceWorkerLifecycle, postServiceWorkerMessage } = await import('./worker/messages.js')

    const visitId = self.crypto.randomUUID()
    const swUrl = embedded ? '../../sw.js' : './sw.js'
    const project = embedded ? parts.slice(-2).join('/') + '/' : undefined
    let registration = null
    let started = false
    let hasStarted = false
    let normalStartPending = false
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

    function sendStart (reason) {
        if (started) return
        if (reason !== 'backup') normalStartPending = true
        if (isServiceWorkerPaused()) return
        started = true
        const current = ++ticket
        whenIdle(function () {
            if (current !== ticket) return
            if (isServiceWorkerPaused()) { started = false; return }
            const worker = target()
            if (!worker) {
                started = false
                return
            }
            whenActivated(worker, function (ready) {
                if (current !== ticket) return
                if (isServiceWorkerPaused()) { started = false; return }
                ready.postMessage(reason === 'backup' && hasStarted && !normalStartPending
                    ? { type: 'START', reason: 'backup', project: project }
                    : { type: 'START', visitId: visitId, project: project })
                hasStarted = true
                normalStartPending = false
            })
        })
    }

    configureServiceWorkerLifecycle(target, function () {
        ticket++
        started = false
        sendStart('backup')
    })

    function onReady () {
        navigator.serviceWorker.register(swUrl).then(function (reg) {
            registration = reg
            if (isServiceWorkerPaused()) postServiceWorkerMessage('PAUSE')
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
