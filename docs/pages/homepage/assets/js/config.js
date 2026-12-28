(function () {
    'use strict'

    const App = window.App = window.App || {}

    App.config = {
        layouts: ['brand', 'mondrian', 'starTrail', 'photography'],
        defaultLayout: 'mondrian',

        metaColors: {
            brand: { light: '#f7f3ea', dark: '#141210' },
            mondrian: { light: '#F2EDE4', dark: '#101214' },
            starTrail: { light: '#E6F1FA', dark: '#0B0E17' },
            photography: { light: '#F3EFE6', dark: '#101113' }
        },

        emailHref: 'mailto:Lyy8759@outlook.com',
        logoSrc: 'assets/resources/logo/logo.jpg',
        startYear: 2023,

        photoLimit: 10,

        blog: {
            postLimit: 10,
            excerptLength: 108,
            scanLimit: 60
        }
    }
})()
