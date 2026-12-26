(function () {
    const i18n = window.$i18n.cal

    window.$docsify = {
        name: 'ピカピカピ',
        repo: '',
        coverpage: i18n.localePath.coverPaths,
        loadNavbar: true,
        loadSidebar: true,
        subMaxLevel: 3,
        auto2top: true,
        themeColor: '#c7a2ec',

        alias: {
            '/': i18n.localePath.homePath.default,
            '/_coverpage(?:\\.md)?': i18n.localePath.homePath.default + '_coverpage.md',
            '/_sidebar\\.md': i18n.localePath.homePath.default + '_sidebar.md',
            '/_navbar\\.md': i18n.localePath.homePath.default + '_navbar.md',
            '(/[^/]+/)(?:.*/)?_navbar\\.md': (_, prefix) =>
                (i18n.localePath.homePath[prefix] || i18n.localePath.homePath.default) + '_navbar.md'
        },
        nameLink: i18n.docsify.nameLink,
        notFoundPage: i18n.docsify.notFoundPage,

        // tab
        tabs: {
            persist: false,
            sync: false,
            theme: 'material',
            tabComments: true,
            tabHeadings: true
        },

        // 自用插件
        // 文章页脚
        articleFooter: {
            enable: true,
            localization: {
                homePath: i18n.localePath.homePath
            }
        },

        // 全局搜索
        search: {
            enable: true,
            paths: 'auto',
            depth: 4,
            localization: {
                ...i18n.search,
                homePath: i18n.localePath.homePath
            },
            hideOtherSidebarContent: true
        },

        // 翻页
        pagination: {
            enable: true,
            localization: i18n.pagination,
            crossChapter: false,
            crossChapterText: false,
        },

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
                dateFormat: i18n.common.dateFormats,
                localization: i18n.commentWithFooter.commentConfig,
            },
            gitalkConfig: {
                localization: {
                    ...i18n.commentWithFooter.gitalkConfig,
                    homePath: i18n.localePath.homePath
                },
                clientID: 'github-app-client-id',
                clientSecret: 'github-app-secret',
                proxy: '/_cross_origin?identity=main&url=https://github.com/login/oauth/access_token',
                repo: 'pikapikapikaori.github.io',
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
            localization: {
                ...i18n.tocPage,
                homePath: i18n.localePath.homePath
            },
            renderStyle: 'card',
            dateFormat: i18n.common.dateFormats,
            columns: 2,
            narrowColumns: 1,
            defaultImg: 'assets/resources/img/default/picture-2.gif',
            coverPath: i18n.localePath.coverPaths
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
            localization: {
                homePath: i18n.localePath.homePath
            }
        },

        // 修改 docsify 与插件原生样式
        markdownHelper: {
            enable: true,
            highlightNavMenuCurrent: false,
            localization: {
                ...i18n.markdownHelper,
                lang: i18n.common.lang
            }
        },

        // 更改 html lang 信息
        htmlLang: {
            enable: true,
            localization: {
                lang: i18n.common.lang
            }
        },

        // 视频播放器
        videoPlayer: {
            enable: true,
            localization: i18n.videoPlayer
        },

        // 复制代码
        copyCode: {
            enable: true,
            localization: i18n.copyCode
        },

        // Mermaid 图表
        mermaid: {
            enable: true,
            minZoom: 1,
            maxZoom: 5,
            localization: i18n.mermaid
        },

        // 添加小组件
        widgets: {
            enable: true,
            top: 1.25,
            topOffset: 31.25,
            defaultTheme: 'swiss',
            localization: i18n.widgets,
            storage: 'local',
            live2d: [
                {
                    width: 300,
                    height: 300,
                    right: '3.125rem',
                    bottom: '0',
                    offsetX: -60,
                    offsetY: 0,
                    role: 'assets/resources/live2d/rice_pro_en/runtime/rice_pro_t03.model3.json',
                    background: '',
                    opacity: 1,
                    draggable: false,
                    hitArea: { x: 190, y: 30, w: 110, h: 270 }
                }
            ],
            colorPicker: [0, 30, 60, 90, 180, 250, 270, 300, 330, 345],
            fontSize: [
                { size: 14, icon: 0.625 },
                { size: 16, icon: 0.75 },
                { size: 18, icon: 0.875 },
                { size: 20, icon: 1 },
                { size: 22, icon: 1.125 }
            ],
            themes: [
                {
                    name: 'default',
                    css: 'assets/css/theme/default',
                    icon: '--light-color: #fff; --dark-color: #3f3f3f; --l: #c7a2ec; --l-soft: #c7a2ec66; --d: #c7a2ec; --d-soft: #c7a2ec66;'
                },
                {
                    name: 'lavender',
                    css: 'assets/css/theme/lavender',
                    icon: '--light-color: #f5f0fa; --dark-color: #1f1830; --l: #cda2ec; --l-soft: #cda2ec66; --d: #cda2ec; --d-soft: #cda2ec66;'
                },
                {
                    name: 'kraft',
                    css: 'assets/css/theme/kraft',
                    icon: '--light-color: #f4ecd8; --dark-color: #2a1f14; --l: #ecc7a2; --l-soft: #ecc7a266; --d: #ecc7a2; --d-soft: #ecc7a266;'
                },
                {
                    name: 'matcha',
                    css: 'assets/css/theme/matcha',
                    icon: '--light-color: #e3efd1; --dark-color: #1e3328; --l: #c7eca2; --l-soft: #c7eca266; --d: #c7eca2; --d-soft: #c7eca266;'
                },
                {
                    name: 'kirby',
                    css: 'assets/css/theme/kirby',
                    icon: '--light-color: #ffeef4; --dark-color: #1a2238; --l: #eca2bb; --l-soft: #eca2bb66; --d: #a2aeec; --d-soft: #a2aeec66;'
                },
                {
                    name: 'catppuccin',
                    css: 'assets/css/theme/catppuccin',
                    icon: '--light-color: #eff1f5; --dark-color: #1e1e2e; --l: #c1a2ec; --l-soft: #c1a2ec66; --d: #c1a2ec; --d-soft: #c1a2ec66;'
                },
                {
                    name: 'gold',
                    css: 'assets/css/theme/gold',
                    icon: '--light-color: #f5f0e8; --dark-color: #0a0a0a; --l: #ecdaa2; --l-soft: #ecdaa266; --d: #ecdaa2; --d-soft: #ecdaa266;'
                },
                {
                    name: 'calligraphy',
                    css: 'assets/css/theme/calligraphy',
                    icon: {
                        common: '--light-color: #fbfbf5; --dark-color: #1a2028; --l: #ecc7a2; --l-soft: #ecc7a266; --d: #a2c7ec; --d-soft: #a2c7ec66;',
                        light: 'background-image: linear-gradient(rgba(120, 160, 200, .18) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .18) 0.0625rem, transparent 0.0625rem); background-size: 0.375rem 0.375rem;',
                        dark: 'background-image: linear-gradient(rgba(120, 160, 200, .1) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .1) 0.0625rem, transparent 0.0625rem); background-size: 0.375rem 0.375rem;'
                    }
                },
                {
                    name: 'typography',
                    css: 'assets/css/theme/typography',
                    icon: {
                        common: '--light-color: #fafaf5; --dark-color: #1e2128; --l: #ecc7a2; --l-soft: #ecc7a266; --d: #a2c7ec; --d-soft: #a2c7ec66;',
                        light: 'background-image: radial-gradient(circle, rgba(180, 200, 220, .12) 0.04375rem, transparent 0.06875rem); background-size: 0.375rem 0.375rem;',
                        dark: 'background-image: radial-gradient(circle, rgba(80, 100, 120, .25) 0.04375rem, transparent 0.06875rem); background-size: 0.375rem 0.375rem;'
                    }
                },
                {
                    name: 'misty',
                    css: 'assets/css/theme/misty',
                    icon: {
                        common: '--light-color: #fbfbf5; --dark-color: #14171c; --l: #a2d9ec; --l-soft: #a2d9ec66; --d: #a2d9ec; --d-soft: #a2d9ec66;',
                        light: 'background-image: linear-gradient(rgba(120, 160, 200, .32) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .32) 0.0625rem, transparent 0.0625rem), linear-gradient(rgba(120, 160, 200, .18) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .18) 0.0625rem, transparent 0.0625rem); background-size: 1.875rem 1.875rem, 1.875rem 1.875rem, 0.375rem 0.375rem, 0.375rem 0.375rem;',
                        dark: 'background-image: linear-gradient(rgba(120, 160, 200, .20) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .20) 0.0625rem, transparent 0.0625rem), linear-gradient(rgba(120, 160, 200, .10) 0.0625rem, transparent 0.0625rem), linear-gradient(90deg, rgba(120, 160, 200, .10) 0.0625rem, transparent 0.0625rem); background-size: 1.875rem 1.875rem, 1.875rem 1.875rem, 0.375rem 0.375rem, 0.375rem 0.375rem;'
                    }
                },
                {
                    name: 'sunlit',
                    css: 'assets/css/theme/sunlit',
                    icon: {
                        common: '--light-color: #faf6ee; --dark-color: #1a1614; --l: #eca2ae; --l-soft: #eca2ae66; --d: #eca2ae; --d-soft: #eca2ae66;',
                        light: 'background-image: repeating-linear-gradient(to bottom, transparent 0 0.5rem, rgba(180, 160, 130, .22) 0.5rem 0.5625rem);',
                        dark: 'background-image: repeating-linear-gradient(to bottom, transparent 0 0.5rem, rgba(200, 180, 150, .10) 0.5rem 0.5625rem);'
                    }
                },
                {
                    name: 'linen',
                    css: 'assets/css/theme/linen',
                    icon: {
                        common: '--light-color: #f7f3ec; --dark-color: #18150f; --l: #eca2ae; --l-soft: #eca2ae66; --d: #eca2ae; --d-soft: #eca2ae66;',
                        light: 'background-image: repeating-linear-gradient(45deg, rgba(160, 140, 110, .12) 0 0.0625rem, transparent 0.0625rem 0.375rem), repeating-linear-gradient(-45deg, rgba(160, 140, 110, .12) 0 0.0625rem, transparent 0.0625rem 0.375rem);',
                        dark: 'background-image: repeating-linear-gradient(45deg, rgba(180, 160, 120, .08) 0 0.0625rem, transparent 0.0625rem 0.375rem), repeating-linear-gradient(-45deg, rgba(180, 160, 120, .08) 0 0.0625rem, transparent 0.0625rem 0.375rem);'
                    }
                },
                {
                    name: 'cross',
                    css: 'assets/css/theme/cross',
                    icon: {
                        common: '--light-color: #f7fafc; --dark-color: #12161c; --l: #d3a2ec; --l-soft: #d3a2ec66; --d: #a2d3ec; --d-soft: #a2d3ec66;',
                        light: 'background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20d%3D%22M6%204v4M4%206h4%22%20fill%3D%22none%22%20stroke%3D%22%236a8aaa%22%20stroke-opacity%3D%220.30%22%20stroke-width%3D%221%22%2F%3E%3C%2Fsvg%3E"); background-size: 0.75rem 0.75rem;',
                        dark: 'background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2012%2012%22%3E%3Cpath%20d%3D%22M6%204v4M4%206h4%22%20fill%3D%22none%22%20stroke%3D%22%237a9abb%22%20stroke-opacity%3D%220.26%22%20stroke-width%3D%221%22%2F%3E%3C%2Fsvg%3E"); background-size: 0.75rem 0.75rem;'
                    }
                },
                {
                    name: 'haunted',
                    css: 'assets/css/theme/haunted',
                    icon: {
                        common: '--light-color: #faf8fd; --dark-color: #100e17; --l: #ecc1a2; --l-soft: #ecc1a266; --d: #ecc1a2; --d-soft: #ecc1a266;',
                        light: 'background-image: radial-gradient(ellipse 120% 60% at 50% -10%, rgba(124, 71, 201, .10), transparent 70%), radial-gradient(circle, rgba(124, 71, 201, .13) 0.0625rem, transparent 0.09375rem); background-size: 100% 100%, 0.375rem 0.375rem;',
                        dark: 'background-image: radial-gradient(ellipse 120% 60% at 50% -10%, rgba(124, 71, 201, .22), transparent 70%), radial-gradient(circle, rgba(255, 170, 80, .10) 0.0625rem, transparent 0.09375rem); background-size: 100% 100%, 0.375rem 0.375rem;'
                    }
                },
                {
                    name: 'swiss',
                    css: 'assets/css/theme/swiss',
                    js: 'assets/js/theme/swiss',
                    icon: '--light-color: #fff; --dark-color: #0d0d0d; --l: #eca2a8; --l-soft: #eca2a866; --d: #eca2a8; --d-soft: #eca2a866;'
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
                    startHtml: 'target="_blank" ',
                    endHtml: '><div class="toc-page-display-div">'
                },
                {
                    type: 'inline',
                    tag: 'toc-card-img',
                    startHtml: '<div class="toc-page-display-title-img"><img class="ignore-view-full-image-img" aria-hidden="true" ',
                    endHtml: '></center></div>'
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
                    entireHtml: '<div class="main-page-about-me-links"><a href="{html_replace-link_github}" title="{html_replace-i18n_githubProfile}" aria-label="{html_replace-i18n_githubProfile}" target="_blank" rel="noopener">{html_replace-icon_github}</a><a href="{html_replace-link_email}" title="{html_replace-i18n_sendEmail}" aria-label="{html_replace-i18n_sendEmail}" target="_blank" rel="noopener">{html_replace-icon_email}</a><a href="{html_replace-link_feed}" title="{html_replace-i18n_atomFeed}" aria-label="{html_replace-i18n_atomFeed}" target="_blank" rel="noopener">{html_replace-icon_feed}</a></div>'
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
                    startHtml: '<video class="article-video" controls preload="none" playsinline ',
                    endHtml: '></video>'
                },

                /* Frame */
                {
                    type: 'inline',
                    tag: 'iframe-local-link',
                    startHtml: '<iframe width="100%" ',
                    endHtml: ' frameborder="0"></iframe>'
                },
                {
                    type: 'inline',
                    tag: 'iframe-link',
                    startHtml: '<iframe width="100%" ',
                    endHtml: ' frameborder="0" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>'
                },
                {
                    type: 'inline',
                    tag: 'iframe-video-link',
                    startHtml: '<iframe style="aspect-ratio: var(--global-aspect-ratio-tv);" ',
                    endHtml: ' frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allowfullscreen></iframe>'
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
            dateFormat: i18n.common.dateFormats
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
