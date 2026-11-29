(function () {
    'use strict'

    const runtime = window.appRuntime
    if (!runtime) throw new Error('homepage storage requires window.appRuntime from startup.js')

    const App = window.App = window.App || {}
    const S = App.storage = {}

    const PREFIX = runtime.storagePrefix

    S.NAMES = {
        theme: 'theme',
        lang: 'lang',
        layout: 'layout'
    }

    S.KEYS = {
        theme: runtime.themeStorageKey,
        lang: PREFIX + 'lang',
        layout: PREFIX + 'layout'
    }

    function keyOf(name) {
        return S.KEYS[name] || PREFIX + name
    }

    S.get = function (name) {
        try {
            return window.localStorage.getItem(keyOf(name))
        } catch {
            return null
        }
    }

    S.set = function (name, value) {
        try {
            window.localStorage.setItem(keyOf(name), String(value))
            return true
        } catch {
            return false
        }
    }

    S.remove = function (name) {
        try {
            window.localStorage.removeItem(keyOf(name))
            return true
        } catch {
            return false
        }
    }

    S.getEnum = function (name, allowed, fallback) {
        try {
            const value = S.get(name)
            return allowed.indexOf(value) === -1 ? fallback : value
        } catch {
            return fallback
        }
    }

})()
