(function () {
    const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    const ordinalSuffix = day => {
        if (day > 3 && day < 21) return 'th'

        switch (day % 10) {
            case 1: return 'st'
            case 2: return 'nd'
            case 3: return 'rd'
            default: return 'th'
        }
    }

    window.$i18n ??= { ori: {} }
    window.$i18n.ori['en-us'] = {
        common: {
            lang: 'en',
            dateFormats: (m, d) => `${enMonths[m - 1]} ${d}${ordinalSuffix(d)}`
        },
        docsify: {
            skipLink: 'Skip to main content',
            notFoundPage: '/en-us/404/_404.md'
        },
        markdownHelper: {
            loading: 'Loading'
        },
        tocPage: {
            articlePages: 'Article pagination',
            prevArticles: 'Previous page of articles',
            nextArticles: 'Next page of articles',
            articlePage: 'Article page number'
        },
        interceptImg: {
            separator: ':',
            img: 'image',
            video: 'video',
            audio: 'audio',
            iframe: 'iframe',
            source: 'source'
        },
        commentWithFooter: {
            footer: {
                info: 'Yi-Yang Li',
                copy: 'All Rights Reserved.',
                divider: ' · '
            }
        }
    }
})()
