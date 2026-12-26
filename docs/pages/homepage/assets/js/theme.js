(function () {
    'use strict'

    const App = window.App = window.App || {}
    const theme = App.theme = {}

    const storage = App.storage
    const themeName = storage.names.theme
    const modes = {
        light: 'light',
        dark: 'dark',
        system: 'system'
    }
    const order = [modes.light, modes.dark, modes.system]
    const mediaDark = '(prefers-color-scheme: dark)'
    const listeners = []
    let mode = modes.system
    let systemMedia = null

    function isMode(value) {
        return order.indexOf(value) !== -1
    }

    function systemPref() {
        if (!systemMedia) {
            systemMedia = window.matchMedia(mediaDark)
        }
        return systemMedia.matches ? modes.dark : modes.light
    }

    function effective() {
        return mode === modes.system ? systemPref() : mode
    }

    function notify() {
        listeners.slice().forEach(function (fn) {
            try { fn(effective()) } catch {}
        })
    }

    function onSystemChange() {
        if (mode !== modes.system) return

        document.documentElement.dataset.theme = systemPref()
        notify()
    }

    function apply(nextMode) {
        mode = isMode(nextMode) ? nextMode : modes.system
        document.documentElement.dataset.theme = effective()

        if (mode === modes.system) {
            storage.remove(themeName)
        } else {
            storage.set(themeName, mode)
        }

        notify()
    }

    theme.init = function () {
        apply(storage.getEnum(themeName, [modes.light, modes.dark], null) || modes.system)

        if (window.matchMedia) {
            systemMedia = window.matchMedia(mediaDark)

            if (systemMedia.addEventListener) {
                systemMedia.addEventListener('change', onSystemChange)
            } else if (systemMedia.addListener) {
                systemMedia.addListener(onSystemChange)
            }
        }
    }

    theme.modes = function () { return order.slice() }

    theme.mode = function () { return mode }

    theme.effective = function () { return effective() }

    theme.set = function (nextMode) {
        apply(nextMode)
    }

    theme.cycle = function () {
        const i = order.indexOf(mode)
        apply(order[(i + 1) % order.length])
    }

    theme.onChange = function (fn) {
        listeners.push(fn)

        return function () {
            const i = listeners.indexOf(fn)
            if (i !== -1) listeners.splice(i, 1)
        }
    }
})()
