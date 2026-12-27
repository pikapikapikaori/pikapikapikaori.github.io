(function () {
    'use strict'

    const App = window.App = window.App || {}
    const site = App.site = {}
    const config = App.config

    site.apply = function (root) {
        if (!root) return

        root.querySelectorAll('[data-link]').forEach(function (el) {
            if (el.dataset.link === 'email' && config.emailHref) {
                el.setAttribute('href', config.emailHref)
            }
        })

        root.querySelectorAll('[data-logo]').forEach(function (el) {
            if (config.logoSrc) el.setAttribute('src', config.logoSrc)
        })
    }
})()
