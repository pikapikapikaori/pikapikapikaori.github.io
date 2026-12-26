(function () {
    'use strict'

    const App = window.App = window.App || {}
    const Photos = App.photos = {}

    const warmed = {}

    Photos.all = function () {
        const photos = App.config.photos || {}
        return photos[App.i18n.get()] || photos[App.i18n.defaultLang] || []
    }

    Photos.list = function () {
        const limit = App.config.photoLimit
        const list = Photos.all()

        return limit > 0 && list.length > limit ? list.slice(0, limit) : list
    }

    Photos.preload = function () {
        Photos.list().forEach(function (photo) {
            if (!photo.src || warmed[photo.src]) return

            warmed[photo.src] = true
            const img = new Image()
            img.decoding = 'async'
            img.src = photo.src
        })
    }
})()
