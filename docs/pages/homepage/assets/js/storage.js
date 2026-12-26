(function () {
    'use strict'

    const runtime = window.appRuntime
    if (!runtime) throw new Error('homepage storage requires window.appRuntime from startup.js')

    const App = window.App = window.App || {}
    const storage = App.storage = {}

    const prefix = runtime.storagePrefix

    storage.names = {
        theme: 'theme',
        lang: 'lang',
        layout: 'layout'
    }

    storage.keys = {
        theme: runtime.themeStorageKey,
        lang: prefix + 'lang',
        layout: prefix + 'layout'
    }

    function keyOf(name) {
        return storage.keys[name] || prefix + name
    }

    storage.get = function (name) {
        try {
            return window.localStorage.getItem(keyOf(name))
        } catch {
            return null
        }
    }

    storage.set = function (name, value) {
        try {
            window.localStorage.setItem(keyOf(name), String(value))
            return true
        } catch {
            return false
        }
    }

    storage.remove = function (name) {
        try {
            window.localStorage.removeItem(keyOf(name))
            return true
        } catch {
            return false
        }
    }

    storage.getEnum = function (name, allowed, fallback) {
        try {
            const value = storage.get(name)
            return allowed.indexOf(value) === -1 ? fallback : value
        } catch {
            return fallback
        }
    }

})()
