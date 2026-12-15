(function () {
    const i18n = window.$i18n.cal
    const i18nLocales = i18n.locales
    const i18nLocalePrefixes = i18n.localePrefixes

    // search.pathNamespaces
    const i18nPathNamespaces = i18nLocales.map(locale => `/${locale}`)

    window.$docsify = {
        name: 'ピカピカピ',
        repo: '',
        coverpage: i18nLocalePrefixes,
        loadNavbar: true,
        loadSidebar: true,
        subMaxLevel: 3,
        auto2top: true,
        themeColor: '#c7a2ec',

        alias: {
            '/.*_navbar\\.md$': function (path) {
                const locale = i18nLocales.find(l => path.includes(l))
                return locale ? '/' + locale + '/_navbar.md' : '/_navbar.md'
            }
        },

        nameLink: i18n.docsify.nameLink,

        notFoundPage: {
            '/jp': 'jp/404/_404.md',
            '/en-us': 'en-us/404/_404.md',
            '/': '404/_404.md'
        },

        // tab
        tabs: {
            persist: false,
            sync: false,
            theme: 'material',
            tabComments: true,
            tabHeadings: true
        },

        // 脚注
        loadFooter: true,

        // 全局搜索
        search: {
            paths: 'auto',
            depth: 4,
            placeholder: i18n.search.placeholder,
            noData: i18n.search.noData,
            hideOtherSidebarContent: true,
            pathNamespaces: i18nPathNamespaces,
        },

        // 翻页
        pagination: {
            previousText: i18n.pagination.previousText,
            nextText: i18n.pagination.nextText,
            crossChapter: false,
            crossChapterText: false,
        },

        // 复制代码
        copyCode: {
            buttonText: i18n.copyCode.buttonText,
            errorText: i18n.copyCode.errorText,
            successText: i18n.copyCode.successText
        },

        // 支持 mermaid
        mermaidConfig: {
            querySelector: '.mermaid',
        },


        // 自用插件
        // 添加评论与页脚
        commentWithFooter: {
            enable: true,
            use: 'builtin',
            footerInnerHtml: '<small>&copy; 2023 - {comment_footer-yyyy}{comment_footer-divider}{comment_footer-info}{comment_footer-divider}{comment_footer-copy}</small>',
            localization: i18n.commentWithFooter.footer,
            commentConfig: {
                ownerId: 'pikapikapikaori',
                pageSize: 5,
                quotePreviewLength: 80,
                maxCommentLength: 240,
                contentPreviewLines: 6,
                dateFormat: i18n.dateFormat,
                localization: i18n.commentWithFooter.commentConfig,
            },
            gitalkConfig: {
                clientID: '6a54e5946401951488d1',
                clientSecret: '5ca9de120592a9908348d09480cea6917112a4ec',
                proxy: '/_cross_origin?identity=main&url=https://github.com/login/oauth/access_token',
                repo: 'pikapikapi-blog',
                owner: 'pikapikapikaori',
                admin: ['pikapikapikaori'],
                distractionFreeMode: false,
            }
        },

        // 添加字数统计，并能够 i18n 国际化
        countWords: {
            enable: true,
            position: 'top',
            float: 'right',
            fontsize: '0.9rem',
            localization: i18n.countWords,
            isExpected: true,
        },

        // 添加目录页
        tocPage: {
            enable: true,
            recentAmount: 8,
            localization: i18n.tocPage,
            renderStyle: 'card',
            dateFormat: i18n.dateFormat,
            columns: 2,
            narrowColumns: 1,
            defaultImg: 'assets/resources/img/default/picture-2.gif',
            localPath: i18nLocales,
            coverPath: i18nLocalePrefixes
        },

        // 添加动态封面
        dynamicCover: {
            enable: true,
            backgrounds: [
                'assets/resources/img/cover/cover-1.jpg',
                'assets/resources/img/cover/cover-2.jpg',
                'assets/resources/img/cover/cover-3.jpg',
            ]
        },

        // 添加 breadcrumb 头
        breadcrumb: {
            enable: true,
            localization: i18nLocales
        },

        // 修改 docsify 与插件原生样式
        markdownHelper: {
            enable: true,
            highlightNavMenuCurrent: false,
            localization: i18n.markdownHelper
        },

        // 更改 html lang 信息
        htmlLang: {
            enable: true,
            localization: i18n.htmlLang
        },

        // 添加小组件
        widgets: {
            enable: true,
            top: 20,
            topOffset: 500,
            defaultTheme: 'swiss',
            localization: i18n.widgets,
            storage: 'local',
            live2d: [
                {
                    width: 300,
                    height: 300,
                    right: '50px',
                    bottom: '0px',
                    offsetX: -60,
                    offsetY: 0,
                    role: 'assets/resources/live2d/rice_pro_en/runtime/rice_pro_t03.model3.json',
                    background: '',
                    opacity: 1,
                    draggable: false,
                    hitArea: { x: 190, y: 30, w: 110, h: 270 }
                }
            ],
            themes: [
                {
                    name: 'default',
                    css: 'assets/css/theme/default'
                },
                {
                    name: 'lavender',
                    css: 'assets/css/theme/lavender'
                },
                {
                    name: 'kraft',
                    css: 'assets/css/theme/kraft'
                },
                {
                    name: 'matcha',
                    css: 'assets/css/theme/matcha'
                },
                {
                    name: 'kirby',
                    css: 'assets/css/theme/kirby'
                },
                {
                    name: 'catppuccin',
                    css: 'assets/css/theme/catppuccin'
                },
                {
                    name: 'gold',
                    css: 'assets/css/theme/gold'
                },
                {
                    name: 'calligraphy',
                    css: 'assets/css/theme/calligraphy'
                },
                {
                    name: 'typography',
                    css: 'assets/css/theme/typography'
                },
                {
                    name: 'misty',
                    css: 'assets/css/theme/misty'
                },
                {
                    name: 'sunlit',
                    css: 'assets/css/theme/sunlit'
                },
                {
                    name: 'linen',
                    css: 'assets/css/theme/linen'
                },
                {
                    name: 'cross',
                    css: 'assets/css/theme/cross'
                },
                {
                    name: 'haunted',
                    css: 'assets/css/theme/haunted'
                },
                {
                    name: 'swiss',
                    css: 'assets/css/theme/swiss',
                    js: 'assets/js/theme/swiss'
                }
            ]
        },

        // 目录、文章列表切换
        tocSwitcher: {
            enable: true,
            localization: i18n.tocSwitcher
        },

        // 添加替换 Markdown 中的 Html 注释
        htmlReplace: {
            enable: true,
            localization: i18n.htmlReplace,
            links: {
                github: 'https://github.com/pikapikapikaori/',
                email: 'mailto:Lyy8759@outlook.com',
                feed: 'assets/resources/meta/feed.atom'
            },
            tags: [
                /* Article Info */
                {
                    type: 'inline',
                    tag: 'article-info',
                    startHtml: '<blockquote><p>{html_replace-i18n_firstPublished}',
                    endHtml: '<br>{html_replace-i18n_created}{ad-created}<br>{html_replace-i18n_lastUpdated}{ad-last-updated}</p></blockquote>',
                    emptyHtml: '<blockquote><p>{html_replace-i18n_created}{ad-created}<br>{html_replace-i18n_lastUpdated}{ad-last-updated}</p></blockquote>'
                },
                /* Brief Comments */
                {
                    type: 'block',
                    tag: 'brief-comments',
                    startHtml: '<div class="brief-comments-container">',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'brief-comments-year',
                    startHtml: '<details class="brief-comments-in-blog-title-year">',
                    endHtml: '</details>'
                },
                {
                    type: 'block',
                    tag: 'brief-comments-comments',
                    startHtml: '<div class="brief-comments-in-blog"><div class="brief-comments-in-blog-image-container"><img src="assets/resources/logo/logo.jpg" alt="Logo" class="ignore-view-full-image-img"></div>',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'brief-comments-comments-container',
                    startHtml: '<div class="brief-comments-in-blog-comments-container">',
                    endHtml: '</div>'
                },
                {
                    type: 'inline',
                    tag: 'brief-comments-summary',
                    startHtml: '<summary>',
                    endHtml: '</summary>'
                },
                {
                    type: 'inline',
                    tag: 'brief-comments-divider',
                    startHtml: '<hr class="brief-comments-in-blog-comments-divider"/><p>',
                    endHtml: '</p>'
                },

                /* Personal Ten */
                {
                    type: 'block',
                    tag: 'personal-ten',

                    startHtml: '<div class="personal-ten-best-container">',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'personal-ten-card',

                    startHtml: '<div class="personal-ten-best-card"><div class="personal-ten-best-content">',
                    endHtml: '</div></div>'
                },
                {
                    type: 'block',
                    tag: 'personal-ten-img',

                    startHtml: '<div class="personal-ten-best-content-img">',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'personal-ten-info',

                    startHtml: '<div class="personal-ten-best-content-info">',
                    endHtml: '</div>'
                },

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

                /* Toc Style Card */
                {
                    type: 'block',
                    tag: 'toc-card-wrap',

                    startHtml: '<div class="toc-page-div">',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'toc-card',

                    startHtml: '<a class="toc-page-display-a" ',
                    endHtml: '</div></a>'
                },
                {
                    type: 'inline',
                    tag: 'toc-card-href',
                    startHtml: 'href="',
                    endHtml: '" target="_blank"><div class="toc-page-display-div">'
                },
                {
                    type: 'inline',
                    tag: 'toc-card-img',
                    startHtml: '<div class="toc-page-display-title-img"><img class="ignore-view-full-image-img" src="',
                    endHtml: '"></center></div>'
                },
                {
                    type: 'inline',
                    tag: 'toc-card-title',

                    startHtml: '<div class="toc-page-display-title-div">',
                    endHtml: '</div>'
                },
                {
                    type: 'inline',
                    tag: 'toc-card-description',
                    startHtml: '<div class="toc-page-display-date-div">',
                    endHtml: '</div>'
                },

                /* About Page Container */
                {
                    type: 'block',
                    tag: 'about-page-wrap',

                    startHtml: '<div class="main-page-right-panel-container">',
                    endHtml: '</div>'
                },
                {
                    type: 'block',
                    tag: 'about-page-links-img',

                    startHtml: '<div class="main-page-about-me-image-links">',
                    endHtml: '</div>'
                },
                {
                    type: 'inline',
                    tag: 'about-page-title',
                    startHtml: '<h4 class="main-page-about-me-title">',
                    endHtml: '</h4>'
                },
                {
                    type: 'inline',
                    tag: 'about-page-p',
                    startHtml: '<p class="main-page-about-me-description">',
                    endHtml: '</p>'
                },
                {
                    type: 'entire',
                    tag: 'about-page-links',
                    entireHtml: '<div class="main-page-about-me-links"><a href="{html_replace-link_github}" aria-label="{html_replace-i18n_githubProfile}" target="_blank" rel="noopener">{html_replace-icon_github}</a><a href="{html_replace-link_email}" aria-label="{html_replace-i18n_sendEmail}" target="_blank" rel="noopener">{html_replace-icon_email}</a><a href="{html_replace-link_feed}" aria-label="{html_replace-i18n_atomFeed}" target="_blank" rel="noopener">{html_replace-icon_feed}</a></div>'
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

                /* Writing Direction Vertical Container */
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

                /* Minority Language Container */
                {
                    type: 'block',
                    tag: 'minor-lang-wrap',

                    startHtml: '<span class="minority-language-font">',
                    endHtml: '</span>'
                },
                {
                    type: 'block',
                    tag: 'minor-lang-ranjana-wrap',

                    startHtml: '<span class="minority-language-font-ranjana">',
                    endHtml: '</span>'
                },
                {
                    type: 'block',
                    tag: 'minor-lang-jiagu-wrap',

                    startHtml: '<span class="minority-language-font-jiagu">',
                    endHtml: '</span>'
                },
                {
                    type: 'block',
                    tag: 'minor-lang-zhuanwen-wrap',

                    startHtml: '<span class="minority-language-font-zhuanwen">',
                    endHtml: '</span>'
                },
                {
                    type: 'block',
                    tag: 'minor-lang-jinwen-wrap',

                    startHtml: '<span class="minority-language-font-jinwen">',
                    endHtml: '</span>'
                },
                {
                    type: 'block',
                    tag: 'minor-lang-cjkext-wrap',
                    startHtml: '<span class="minority-language-font-cjkext">',
                    endHtml: '</span>'
                },

                /* Video */
                {
                    type: 'block',
                    tag: 'figure',
                    startHtml: '<figure><center>',
                    endHtml: '</center></figure>'
                },
                {
                    type: 'inline',
                    tag: 'figcaption',
                    startHtml: '<br><figcaption class="img-caption">',
                    endHtml: '</figcaption>'
                },
                {
                    type: 'inline',
                    tag: 'video-link',
                    startHtml: '<video class="article-video" controls preload="metadata" playsinline src="',
                    endHtml: '"></video>'
                },

                /* Frame */
                {
                    type: 'inline',
                    tag: 'iframe-link',
                    startHtml: '<iframe width="100%" ',
                    endHtml: ' frameborder="0" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>'
                },
                {
                    type: 'inline',
                    tag: 'iframe-video-link',
                    startHtml: '<iframe style="aspect-ratio: var(--global-aspect-ratio-tv);" src="',
                    endHtml: '" title="Video Player" frameborder="0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allowfullscreen></iframe>'
                }
            ]
        },

        // 添加查看大图
        viewFullImage: {
            enable: true,
            localization: i18n.viewFullImage
        },

        // 添加文章日期
        articleDate: {
            enable: true,
            dateFormat: i18n.dateFormat
        },

        // 添加链接标记样式
        addSvgToLinks: {
            enable: true
        },

        // 上下边缘内容渐隐
        fadeEdge: {
            enable: true
        },

        // 添加代码内颜色色块
        colorSwatch: {
            enable: true
        },
    }
})()
