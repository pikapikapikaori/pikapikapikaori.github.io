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

    const i18nDefault = 'zh-cn'

    const i18nTexts = {
        'en-us': {
            dateFormats: (m, d, y) => `${enMonths[m - 1]} ${d}${ordinalSuffix(d)}, ${y}`,
            firstPublished: 'This page is first published on ',
            created: 'Publish date: ',
            lastUpdated: 'Last edited on: ',
            commentTitle: 'Comments',
            commentCount: 'comments',
            commentNewest: 'Newest first ↓',
            commentOldest: 'Oldest first ↑',
            commentEmpty: 'No comments yet',
            commentExpandText: 'Read more',
            commentCollapseText: 'Show less',
            commentError: 'Comments unavailable',
            commentContentLimited: 'Content exceeds the maximum length and has been shortened',
            commentReply: 'Reply',
            commentQuoteMissing: 'Quoted comment is unavailable',
            searchPlaceholder: 'Type to search',
            searchNoData: 'No Results',
            previous: 'PREVIOUS',
            next: 'NEXT',
            copyButton: 'Copy to clipboard',
            copyError: 'Error',
            copySuccess: 'Copied',
            words: 'words',
            minute: 'min',
            toc: 'Contents',
            articles: 'Articles',
            commentInfo: 'Yi-Yang Li',
            commentCopy: 'All Rights Reserved.',
            divider: ' · ',
            htmlLang: 'en',
            nameLink: '#/en-us/'
        },
        'jp': {
            dateFormats: (m, d, y) => `${y} 年 ${m} 月 ${d} 日`,
            firstPublished: '初出：',
            created: '公開日：',
            lastUpdated: '最終編集日：',
            commentTitle: 'コメント',
            commentCount: '件',
            commentNewest: '新しい順 ↓',
            commentOldest: '古い順 ↑',
            commentEmpty: 'コメントはありません',
            commentExpandText: '全文を表示',
            commentCollapseText: '全文を折りたたむ',
            commentError: 'コメントを取得できません',
            commentContentLimited: '本文は最大文字数を超えるため省略されています',
            commentReply: '返信',
            commentQuoteMissing: '引用されたコメントは利用できません',
            searchPlaceholder: '検索',
            searchNoData: '結果がありません',
            previous: '前',
            next: '次',
            copyButton: 'クリックしてコピー',
            copyError: 'エラー',
            copySuccess: 'コピーしました',
            words: '字',
            minute: '分',
            toc: '目次',
            articles: '文章一覧',
            commentInfo: '<ruby>李亦楊<rt>リエキヨウ</rt></ruby>',
            commentCopy: '無断転載を禁じます',
            divider: ' ・ ',
            htmlLang: 'ja',
            nameLink: '#/jp/'
        },
        'zh-cn': {
            dateFormats: (m, d, y) => `${y} 年 ${m} 月 ${d} 日`,
            firstPublished: '本文首发于',
            created: '发表日期：',
            lastUpdated: '最后编辑于：',
            commentTitle: '评论',
            commentCount: '条',
            commentNewest: '时间倒序 ↓',
            commentOldest: '时间正序 ↑',
            commentEmpty: '暂无评论',
            commentExpandText: '展开全文',
            commentCollapseText: '收起全文',
            commentError: '评论暂不可用',
            commentContentLimited: '内容超过最大字符数，已截取显示',
            commentReply: '回复',
            commentQuoteMissing: '引用的评论已不可用',
            searchPlaceholder: '搜索',
            searchNoData: '找不到结果',
            previous: '上一篇',
            next: '下一篇',
            copyButton: '点击复制',
            copyError: '错误',
            copySuccess: '复制成功',
            words: '字',
            minute: '分钟',
            toc: '目录',
            articles: '文章列表',
            commentInfo: '李亦杨',
            commentCopy: '版权所有',
            divider: ' · ',
            htmlLang: 'zh-Hans',
            nameLink: '#/'
        }
    }

    // 全部 locale（含默认），顺序即 i18nTexts 的 key 顺序
    const i18nAllLocales = Object.keys(i18nTexts)

    // 非默认 locale，用于 alias / breadcrumb
    const i18nLocales = i18nAllLocales.filter(locale => locale !== i18nDefault)

    // locale -> 路径前缀
    const i18nPathMap = Object.fromEntries(
        i18nAllLocales.map(locale => [
            locale,
            locale === i18nDefault ? '/' : `/${locale}/`
        ])
    )

    // 路径前缀数组，顺序同 i18nTexts
    const i18nLocalePrefixes = i18nAllLocales.map(locale => i18nPathMap[locale])

    // search.pathNamespaces
    const i18nPathNamespaces = i18nLocales.map(locale => `/${locale}`)

    // i18n 文案生成器
    const cali18nText = key => ({
        ...Object.fromEntries(
            i18nAllLocales.map(locale => [
                i18nPathMap[locale],
                i18nTexts[locale][key]
            ])
        ),
        default: i18nTexts[i18nDefault][key]
    })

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

        nameLink: cali18nText('nameLink'),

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
            placeholder: cali18nText('searchPlaceholder'),
            noData: cali18nText('searchNoData'),
            hideOtherSidebarContent: true,
            pathNamespaces: i18nPathNamespaces,
        },

        // 翻页
        pagination: {
            previousText: cali18nText('previous'),
            nextText: cali18nText('next'),
            crossChapter: false,
            crossChapterText: false,
        },

        // 复制代码
        copyCode: {
            buttonText: cali18nText('copyButton'),
            errorText: cali18nText('copyError'),
            successText: cali18nText('copySuccess')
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
            localization: {
                info: cali18nText('commentInfo'),
                copy: cali18nText('commentCopy'),
                divider: cali18nText('divider')
            },
            commentConfig: {
                ownerId: 'pikapikapikaori',
                pageSize: 5,
                quotePreviewLength: 80,
                maxCommentLength: 240,
                contentPreviewLines: 6,
                dateFormat: 'YYYY.MM.DD',
                localization: {
                    title: cali18nText('commentTitle'),
                    count: cali18nText('commentCount'),
                    newest: cali18nText('commentNewest'),
                    oldest: cali18nText('commentOldest'),
                    empty: cali18nText('commentEmpty'),
                    expandText: cali18nText('commentExpandText'),
                    collapseText: cali18nText('commentCollapseText'),
                    error: cali18nText('commentError'),
                    contentLimited: cali18nText('commentContentLimited'),
                    reply: cali18nText('commentReply'),
                    quoteMissing: cali18nText('commentQuoteMissing'),
                },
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
            localization: {
                words: cali18nText('words'),
                minute: cali18nText('minute'),
            },
            isExpected: true,
        },

        // 添加目录页
        tocPage: {
            enable: true,
            recentAmount: 8,
            renderStyle: 'card',
            dateFormat: cali18nText('dateFormats'),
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
        },

        // 更改 html lang 信息
        htmlLang: {
            enable: true,
            localization: {
                lang: cali18nText('htmlLang')
            }
        },

        // 添加小组件
        widgets: {
            enable: true,
            top: 20,
            topOffset: 500,
            defaultTheme: 'swiss',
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
            localization: {
                toc: cali18nText('toc'),
                list: cali18nText('articles'),
            }
        },

        // 添加替换 Markdown 中的 Html 注释
        htmlReplace: {
            enable: true,
            localization: {
                firstPublished: cali18nText('firstPublished'),
                created: cali18nText('created'),
                lastUpdated: cali18nText('lastUpdated')
            },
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
                    startHtml: '<div class="brief-comments-in-blog">',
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
                    tag: 'brief-comments-logo',
                    startHtml: '<div class="brief-comments-in-blog-image-container"><img src="',
                    endHtml: '" alt="Logo" class="ignore-view-full-image-img"></div>'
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
                    entireHtml: '<div class="main-page-about-me-links"><a href="{html_replace-link_github}" target="_blank" rel="noopener">{html_replace-icon_github}</a><a href="{html_replace-link_email}" target="_blank" rel="noopener">{html_replace-icon_email}</a><a href="{html_replace-link_feed}" target="_blank" rel="noopener">{html_replace-icon_feed}</a></div>'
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
                    endHtml: ' frameborder="0" loading="lazy" title="Embedded Website" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>'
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
            enable: true
        },

        // 添加文章日期
        articleDate: {
            enable: true,
            dateFormat: cali18nText('dateFormats')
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
