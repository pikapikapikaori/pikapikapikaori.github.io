(function () {
    const i18n = window.$i18n.cal
    const localePrefixes = i18n.localePath.coverPaths.filter(path => path !== '/')
    const localePattern = `(${localePrefixes.join('|')})`

    window.$docsify = {
        name: 'ピカピカピ',
        basePath: '../../',
        coverpage: false,
        hideSidebar: true,
        loadNavbar: true,
        subMaxLevel: 2,
        auto2top: true,

        alias: {
            '/': '/pages/light/helpers' + i18n.localePath.homePath.default,
            [localePattern]: '/pages/light/helpers$1',
            [localePattern + 'About(?:\\.md)?']: '/pages/light/helpers$1About',
            '/_navbar\\.md': '/pages/light/helpers' + i18n.localePath.homePath.default + '_navbar.md',
            '(?!/pages/light/helpers/)(/[^/]+/)(?:.*/)?_navbar\\.md': (_, prefix) =>
                '/pages/light/helpers' + (i18n.localePath.homePath[prefix] || i18n.localePath.homePath.default) + '_navbar.md'
        },

        skipLink: i18n.docsify.skipLink,

        notFoundPage: {
            ...Object.fromEntries(localePrefixes.map(prefix => [
                '/(?:[^/]+/)*\\.\\./\\.\\.' + prefix, i18n.docsify.notFoundPage[prefix]
            ])),
            '/': i18n.docsify.notFoundPage.default
        },

        // tab 插件设置
        tabs: {
            persist: false,
            sync: false,
            theme: 'material',
            tabComments: true,
            tabHeadings: true
        },

        // 自用插件
        markdownHelper: {
            enable: true,
            localization: {
                ...i18n.markdownHelper,
                lang: i18n.common.lang,
                homePath: i18n.localePath.homePath
            }
        },

        tocPage: {
            enable: true,
            recentAmount: 16,
            renderStyle: 'list',
            coverPath: i18n.localePath.coverPaths,
            localization: {
                ...i18n.tocPage,
                homePath: i18n.localePath.homePath
            },
            dateFormat: i18n.common.dateFormats
        },

        fixUrl: {
            enable: true,
            prefix: '../../'
        },

        interceptImg: {
            enable: true,
            localization: i18n.interceptImg
        },

        commentWithFooter: {
            enable: true,
            use: null,
            footerInnerHtml: '<small>&copy; 2023 - {comment_footer-yyyy}{comment_footer-divider}{comment_footer-info}{comment_footer-divider}{comment_footer-copy}</small>',
            localization: i18n.commentWithFooter.footer
        },

        htmlLang: {
            enable: true,
            localization: {
                lang: i18n.common.lang
            }
        },

        htmlReplace: {
            enable: true,
            links: {
                github: 'https://github.com/pikapikapikaori/',
                email: 'mailto:Lyy8759@outlook.com',
                feed: 'assets/resources/meta/feed.atom'
            },
            tags: [
                /* Footnote */
                {
                    type: 'block',
                    tag: 'footnote',
                    startHtml: '<div class="footnote-div">',
                    endHtml: '</div>'
                },
                {
                    type: 'inline',
                    tag: 'footnote-num',
                    startHtml: '<sup class="footnote-num-sup">',
                    endHtml: '</sup>'
                },

                /* Multiple Image Container */
                {
                    type: 'block',
                    tag: 'multi-img-wrap',
                    startHtml: '<section class="multi-images-container-section">',
                    endHtml: '</section>'
                },

                /* Poem Container */
                {
                    type: 'block',
                    tag: 'poem-wrap',
                    startHtml: '<div><div class="writing-direction-vertical-div writing-direction-vertical-rtl-div poem-div">',
                    endHtml: '</div></div>'
                },

                /* Writing Direction */
                {
                    type: 'block',
                    tag: 'vertical-ltr-wrap',
                    startHtml: '<div><div class="writing-direction-vertical-div writing-direction-vertical-ltr-div">',
                    endHtml: '</div></div>'
                },
                {
                    type: 'block',
                    tag: 'vertical-rtl-wrap',
                    startHtml: '<div><div class="writing-direction-vertical-div writing-direction-vertical-rtl-div">',
                    endHtml: '</div></div>'
                },
                {
                    type: 'block',
                    tag: 'rtl-wrap',
                    startHtml: '<div class="writing-direction-rtl-div">',
                    endHtml: '</div>'
                },

                /* Video */
                {
                    type: 'inline',
                    tag: 'video-link',
                    startHtml: '<video class="article-video" controls preload="metadata" playsinline ',
                    endHtml: '></video>'
                },

                /* Frame */
                {
                    type: 'inline',
                    tag: 'iframe-local-link',
                    startHtml: '<iframe width="100%" ',
                    endHtml: ' frameborder="0" loading="lazy"></iframe>'
                },
                {
                    type: 'inline',
                    tag: 'iframe-link',
                    startHtml: '<iframe width="100%" ',
                    endHtml: ' frameborder="0" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>'
                },
                {
                    type: 'inline',
                    tag: 'iframe-video-link',
                    startHtml: '<iframe style="aspect-ratio: var(--global-aspect-ratio-tv);" ',
                    endHtml: ' frameborder="0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allowfullscreen></iframe>'
                }
            ]
        },
    }
})()
