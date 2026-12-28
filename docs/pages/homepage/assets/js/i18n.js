(function () {
    'use strict'

    const App = window.App = window.App || {}
    const i18n = App.i18n = {}

    const storage = App.storage
    const langName = storage.names.lang

    const languages = [
        { key: 'zh-cn', htmlLang: 'zh-Hans', label: '中文' },
        { key: 'en-us', htmlLang: 'en', label: 'English' },
        { key: 'jp', htmlLang: 'ja', label: '日本語' }
    ]

    const aliases = {
        'zh-Hant': 'zh-cn'
    }

    const defaultLang = 'zh-cn'

    const supportedLanguages = languages.map(function (lang) { return lang.key })
    const htmlLang = {}
    const labels = {}

    languages.forEach(function (lang) {
        htmlLang[lang.key] = lang.htmlLang || lang.key
        labels[lang.key] = lang.label
    })

    const common = {
        'meta.title': 'ピカピカピ',
        'common.motto': 'Mihi vivam quod superest aevi, si quid superesse volunt di.',
        'common.layout.brand': 'Brand',
        'common.layout.mondrian': 'Mondrian',
        'common.layout.starTrail': 'Star Trail',
        'common.layout.photography': 'Photography',
        'common.feed.href': '../../assets/resources/meta/feed.atom'
    }

    const translations = {
        'zh-cn': {
            'meta.description': 'Don\'t worry, be happy.',
            'control.language': '语言',
            'control.language.unselected': '未选择语言',
            'control.layout': '布局',
            'layout.unselected': '未选择布局',
            'control.theme': '主题',
            'theme.light': '亮色',
            'theme.dark': '暗色',
            'theme.system': '跟随系统',
            'control.theme.current': '当前主题',
            'control.theme.next': '切换到',
            'layout.loadFailed': '页面加载失败，请刷新后重试。',
            'common.name': '李亦杨',
            'common.tagline': 'Don\'t worry, be happy.',
            'common.kicker': 'ピカピカピ',
            'common.aboutTitle': '关于<span>我</span>',
            'common.about.p1': '欢迎访问我的个人主页。',
            'common.about.p2': '想成为一个爱智慧、爱美的人。',
            'common.quote.title': '《诗经·式微》',
            'common.quote.text': '式微，式微，胡不归？微君之故，胡为乎中露？<br>式微，式微，胡不归？微君之躬，胡为乎泥中？',
            'common.blog.label': '博客',
            'common.feed.label': '订阅',
            'common.email.label': '邮件',
            'common.photo.label': '摄影',
            'common.lightbox.aria': '照片预览',
            'common.lightbox.close': '关闭',
            'common.lightbox.source': '查看原图',
            'common.untitled': '未命名',
            'common.avatarAlt': '头像',
            'common.carousel.prev': '上一篇',
            'common.carousel.next': '下一篇',
            'common.carousel.label': '文章',
            'common.main.aria': '个人主页',
            'common.blog.href': '../../#/zh-cn/',
            'common.photos': [
                { id: 'scenery-6', src: '../../zh-cn/_media/Photograph/scenery-6.jpg', link: '', ratio: '3/2', caption: '京都 / 2024' },
                { id: 'scenery-3', src: '../../zh-cn/_media/Photograph/scenery-3.jpg', link: '', ratio: '3/2', caption: '檐下 / 2024' },
                { id: 'scenery-5', src: '../../zh-cn/_media/Photograph/scenery-5.jpg', link: '', ratio: '3/2', caption: '樱 / 2024' },
                { id: 'figure-1', src: '../../zh-cn/_media/Photograph/figure-1.jpg', link: '', ratio: '3/2', caption: '美希 / 2024' },
                { id: 'figure-2', src: '../../zh-cn/_media/Photograph/figure-2.jpg', link: '', ratio: '3/2', caption: '春香 / 2024' },
                { id: 'figure-7', src: '../../zh-cn/_media/Photograph/figure-7.jpg', link: '', ratio: '3/2', caption: '美希 / 2024' },
                { id: 'figure-9', src: '../../zh-cn/_media/Photograph/figure-9.jpg', link: '', ratio: '3/2', caption: '美希 / 2024' },
                { id: 'figure-12', src: '../../zh-cn/_media/Photograph/figure-12.jpg', link: '', ratio: '3/2', caption: '美希 / 2024' }
            ],
            'common.fallbackPosts': [
                {
                    title: '二维语义学 阅读笔记',
                    link: '../../#/zh-cn/writings/Phila-20240719',
                    date: '2026.08.17',
                    cover: '../../zh-cn/writings/_media/Phila-20240719/cover-picture.jpg',
                    excerpt: '开始之前先复习一下逻辑系统和分析哲学的几个基础概念。\n亚里士多德（Αριστοτέλης）的词项逻辑（Term logic）最重要的结论就是传统三段论。词项逻辑首先把构成命题的基础单元即项划分为主项、谓项、量项和联项。'
                },
                {
                    title: '2023 年度 TV 动画单集十选',
                    link: '../../#/zh-cn/archive/ACGN/YearBest-2023-20240106',
                    date: '2026.08.05',
                    cover: '../../zh-cn/archive/ACGN/_media/YearBest-2023-20240106/cover-picture.jpg',
                    excerpt: '很久不写评论了。年中开始正好空闲时间渐多，闲来无事为了记录也为了练练笔故而今年决定每个季度简单记录一下印象比较深的动画片。冬季动画错过了成文的时机，春夏秋季度的动画可见：\n年选十回虽说是十回，然而对的上自己口味的并没有'
                },
                {
                    title: '2020 年度印象最深刻动画',
                    link: '../../#/zh-cn/writings/YearBest-2020-20210102',
                    date: '2024.08.03',
                    cover: '../../zh-cn/writings/_media/YearBest-2020-20210102/cover-picture.jpg',
                    excerpt: '翻了翻 bgm 20 年一共标了 213 部，给分最高的来自深渊给了这一年唯一的九星。在其后一共标了 15 部 8 星，但真正的非续作 TV 动画也只有隐瞒之事、前说，映像研和 lapis 四部。只能感叹这一年动画片'
                },
                {
                    title: '大量私货的 10 年代十佳动画',
                    link: '../../#/zh-cn/writings/10TenBest-20200105',
                    date: '2024.08.03',
                    cover: '../../zh-cn/writings/_media/10TenBest-20200105/cover-picture.jpg',
                    excerpt: '随着 2020 年到来，最近评价 10 年代十佳动画的问题下有很多人选出了自己心目中的个人十佳。我一直觉得要选出一份客观的榜单永远是不可能的，因而在考试周前逃避复习的同时就简单写写 10 年代我最喜欢的十部动画片，也'
                },
                {
                    title: '「FLCL」：以青春之名向平庸的反抗',
                    link: '../../#/zh-cn/writings/FLCL-20180922',
                    date: '2024.08.03',
                    cover: '../../zh-cn/writings/_media/FLCL-20180922/cover-picture.jpg',
                    excerpt: '21 世纪初，鹤卷和哉监督的作品「FLCL」映在了电视的屏幕上（指在电视上放碟观看 OVA），其看似毫无逻辑的故事却让看过它的观众直呼过瘾。时隔 18 年后的今天，参与了「FLCL」动画制作的 Production.'
                },
                {
                    title: '四月赏曲——浅谈「四月是你的谎言」音乐选择',
                    link: '../../#/zh-cn/writings/Shigatsunouso-20180401',
                    date: '2024.08.03',
                    cover: '../../zh-cn/writings/_media/Shigatsunouso-20180401/cover-picture.jpg',
                    excerpt: '春天 马上就要来了\n让我与你相遇的春天 就要来了'
                }
            ],
            'photography.links.aria': '站点链接',
            'common.flip.open': '点击翻转查看详情',
            'common.flip.pin': '点击保持详情展开',
            'common.flip.close': '点击收起详情',
            'common.footer.copyright': '&copy; {years} 李亦杨 - 版权所有',
            'common.slogans': [
                '古来圣贤皆寂寞<br>惟有饮者留其名',
                '归去来兮<br>田园将芜胡不归',
                '世事漫随流水<br>算来梦里浮生<br>醉乡路稳宜频到<br>此外不堪行',
                '唯愿当歌对酒时<br>月光长照金樽里',
                '东船西舫悄无言<br>唯见江心秋月白',
                '酒旗戏鼓甚处市<br>想依稀<br>王谢邻里',
                '问君何能尔<br>心远地自偏'
            ],
            'common.scroll': '继续'
        },

        'en-us': {
            'meta.description': 'Don\'t worry, be happy.',
            'control.language': 'Language',
            'control.language.unselected': 'No language selected',
            'control.layout': 'Layout',
            'layout.unselected': 'No layout selected',
            'control.theme': 'Theme',
            'theme.light': 'Light',
            'theme.dark': 'Dark',
            'theme.system': 'System',
            'control.theme.current': 'Current theme',
            'control.theme.next': 'switch to',
            'layout.loadFailed': 'Page failed to load. Reload to try again.',
            'common.name': 'Yi-Yang Li',
            'common.tagline': 'Don\'t worry, be happy.',
            'common.kicker': 'ピカピカピ',
            'common.aboutTitle': 'About <span>Me</span>',
            'common.about.p1': 'Welcome to my personal page.',
            'common.about.p2': 'Dream of becoming a person who holds love for wisdom and beauty.',
            'common.quote.title': 'Ode to a Nightingale',
            'common.quote.text': 'Still wouldst thou sing, and I have ears in vain<br>To thy high requiem become a sod.',
            'common.blog.label': 'Blog',
            'common.feed.label': 'Feed',
            'common.email.label': 'Email',
            'common.photo.label': 'Photography',
            'common.lightbox.aria': 'Photo viewer',
            'common.lightbox.close': 'Close',
            'common.lightbox.source': 'View photo',
            'common.untitled': 'Untitled',
            'common.avatarAlt': 'Avatar',
            'common.carousel.prev': 'Previous',
            'common.carousel.next': 'Next',
            'common.carousel.label': 'Posts',
            'common.main.aria': 'Main page',
            'common.blog.href': '../../#/en-us/',
            'common.photos': [
                { id: 'scenery-6', src: '../../en-us/_media/Photograph/scenery-6.jpg', link: '', ratio: '3/2', caption: 'Kyoto / 2024' },
                { id: 'scenery-3', src: '../../en-us/_media/Photograph/scenery-3.jpg', link: '', ratio: '3/2', caption: 'Under the Eaves / 2024' },
                { id: 'scenery-5', src: '../../en-us/_media/Photograph/scenery-5.jpg', link: '', ratio: '3/2', caption: 'Cherry Blossoms / 2024' },
                { id: 'figure-1', src: '../../en-us/_media/Photograph/figure-1.jpg', link: '', ratio: '3/2', caption: 'Miki / 2024' },
                { id: 'figure-2', src: '../../en-us/_media/Photograph/figure-2.jpg', link: '', ratio: '3/2', caption: 'Haruka / 2024' },
                { id: 'figure-7', src: '../../en-us/_media/Photograph/figure-7.jpg', link: '', ratio: '3/2', caption: 'Miki / 2024' },
                { id: 'figure-9', src: '../../en-us/_media/Photograph/figure-9.jpg', link: '', ratio: '3/2', caption: 'Miki / 2024' },
                { id: 'figure-12', src: '../../en-us/_media/Photograph/figure-12.jpg', link: '', ratio: '3/2', caption: 'Miki / 2024' }
            ],
            'common.fallbackPosts': [
                {
                    title: 'Birthday E-card for GF',
                    link: '../../#/en-us/writings/PrivateEcard-20220517',
                    date: '2026.08.05',
                    cover: '',
                    excerpt: 'You can visit here to view the whole page.'
                }
            ],
            'photography.links.aria': 'Site links',
            'common.flip.open': 'Click to flip for details',
            'common.flip.pin': 'Click to keep details open',
            'common.flip.close': 'Click to collapse details',
            'common.footer.copyright': '&copy; {years} Yi-Yang Li - All Rights Reserved.',
            'common.slogans': [
                'Don\'t worry<br>Be happy'
            ],
            'common.scroll': 'Continue'
        },

        'jp': {
            'meta.description': 'Don\'t worry, be happy.',
            'control.language': '言語',
            'control.language.unselected': '言語未選択',
            'control.layout': 'レイアウト',
            'layout.unselected': 'レイアウト未選択',
            'control.theme': 'テーマ',
            'theme.light': '明るい',
            'theme.dark': '暗い',
            'theme.system': 'システムに従う',
            'control.theme.current': '現在のテーマ',
            'control.theme.next': '次のテーマ',
            'layout.loadFailed': 'ページを読み込めませんでした。再読み込みしてください。',
            'common.name': '<ruby>李亦楊<rt>リエキヨウ</rt></ruby>',
            'common.tagline': 'Don\'t worry, be happy.',
            'common.kicker': 'ピカピカピ',
            'common.aboutTitle': '私<span>について</span>',
            'common.about.p1': '私の個人サイトへようこそ。',
            'common.about.p2': '知恵と美への愛を持つ人になりたいです。',
            'common.quote.title': '宮沢賢治',
            'common.quote.text': 'ひるもなほ<br>星みるひとの<br>目にも似る<br>さびしきつかれ<br>早春のたび',
            'common.blog.label': 'ブログ',
            'common.feed.label': 'フィード',
            'common.email.label': 'メール',
            'common.photo.label': '写真',
            'common.lightbox.aria': '写真の表示',
            'common.lightbox.close': '閉じる',
            'common.lightbox.source': '元の写真を見る',
            'common.untitled': '無題',
            'common.avatarAlt': 'アバター',
            'common.carousel.prev': '前へ',
            'common.carousel.next': '次へ',
            'common.carousel.label': '文章',
            'common.main.aria': 'メインページ',
            'common.blog.href': '../../#/jp/',
            'common.photos': [
                { id: 'scenery-6', src: '../../jp/_media/Photograph/scenery-6.jpg', link: '', ratio: '3/2', caption: '京都 / 2024' },
                { id: 'scenery-3', src: '../../jp/_media/Photograph/scenery-3.jpg', link: '', ratio: '3/2', caption: '軒下 / 2024' },
                { id: 'scenery-5', src: '../../jp/_media/Photograph/scenery-5.jpg', link: '', ratio: '3/2', caption: '桜 / 2024' },
                { id: 'figure-1', src: '../../jp/_media/Photograph/figure-1.jpg', link: '', ratio: '3/2', caption: 'みき / 2024' },
                { id: 'figure-2', src: '../../jp/_media/Photograph/figure-2.jpg', link: '', ratio: '3/2', caption: '春香 / 2024' },
                { id: 'figure-7', src: '../../jp/_media/Photograph/figure-7.jpg', link: '', ratio: '3/2', caption: 'みき / 2024' },
                { id: 'figure-9', src: '../../jp/_media/Photograph/figure-9.jpg', link: '', ratio: '3/2', caption: 'みき / 2024' },
                { id: 'figure-12', src: '../../jp/_media/Photograph/figure-12.jpg', link: '', ratio: '3/2', caption: 'みき / 2024' }
            ],
            'common.fallbackPosts': [
                {
                    title: '日本旅行写真　令和 6 年 3 月',
                    link: '../../#/jp/writings/JPTra-20240328',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/JPTra-20240328/picture-8.jpg',
                    excerpt: '令和 6 年 3 月 28 日から、3 月 31 日まで。大阪 & 京都。'
                },
                {
                    title: '日本旅行写真　令和 6 年 2 月',
                    link: '../../#/jp/writings/JPTra-20240217',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/JPTra-20240217/picture-14.jpg',
                    excerpt: '令和 6 年 2 月 17 日から、2 月 24 日まで。'
                },
                {
                    title: 'ノート：アルバム　令和 5 年 12 月 2 日',
                    link: '../../#/jp/writings/Notes-20231202',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/Notes-20231202/cover-picture.gif',
                    excerpt: '令和 5 年 12 月 2 日、上海。\nPhat のアイドルマスター本家シリーズが全部手に入れたけど、みき以外の方はまだ箱を開けていません。15 周年記念の三人組、e8 のみき SLEEPING BEAUTY、そしてい'
                },
                {
                    title: 'ノート：アルバム　令和 5 年 8 月 5 日',
                    link: '../../#/jp/writings/Notes-20230805',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/Notes-20230805/cover-picture.jpg',
                    excerpt: '令和 5 年 8 月 5 日、上海。\nGSC ニア & ヒカリとホムラの amiibo が受け取ったので、GSC ヒカリとホムラとまとめて撮りました。'
                },
                {
                    title: 'ノート：アルバム　令和 5 年 5 月 8 日',
                    link: '../../#/jp/writings/Notes-20230508',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/Notes-20230508/cover-picture.jpg',
                    excerpt: '令和 5 年 5 月 6 日、上海。'
                },
                {
                    title: 'ノート：アルバム　令和 2 年 4 月 21 日',
                    link: '../../#/jp/writings/Notes-20200421',
                    date: '2024.08.03',
                    cover: '../../jp/writings/_media/Notes-20200421/cover-picture.jpg',
                    excerpt: '令和元年 8 月 6 日から 8 月 13 日まで、東京。'
                }
            ],
            'photography.links.aria': 'サイトリンク',
            'common.flip.open': 'クリックして詳細を表示',
            'common.flip.pin': 'クリックして詳細の表示を固定',
            'common.flip.close': 'クリックして閉じる',
            'common.footer.copyright': '&copy; {years} <ruby>李亦楊<rt>リエキヨウ</rt></ruby> - 無断転載を禁じます',
            'common.slogans': [
                '悲しみが終わらないのは<br>私達の力が足りないから',
                '憎しみが消えないのは<br>私達の愛がまだ足りないから'
            ],
            'common.scroll': 'つづき'
        }
    }

    let current = null
    const listeners = []

    function normalize(lang) {
        if (aliases[lang]) return aliases[lang]
        return supportedLanguages.indexOf(lang) === -1 ? null : lang
    }

    function guess() {
        const nav = (navigator.language || 'en').toLowerCase()

        if (nav.indexOf('zh') === 0) return 'zh-cn'
        if (nav.indexOf('ja') === 0) return 'jp'

        return 'en-us'
    }

    function readUrlLang() {
        try {
            const value = new URLSearchParams(window.location.search).get('lang')
            return normalize(value)
        } catch {}

        return null
    }

    function syncUrl(lang) {
        try {
            const url = new URL(window.location.href)
            url.searchParams.set('lang', lang)
            window.history.replaceState(null, '', url.toString())
        } catch {   }
    }

    function resolveLang() {
        const fromUrl = readUrlLang()

        if (fromUrl) {
            storage.set(langName, fromUrl)
            return fromUrl
        }

        return normalize(storage.get(langName)) || guess()
    }

    function text(dict, key) {
        if (dict[key] != null) return dict[key]
        return common[key]
    }

    function copyrightYears() {
        const now = new Date().getFullYear()
        const start = Number(App.config && App.config.startYear)

        if (!isFinite(start) || start <= 0 || start > now) return String(now)
        return now > start ? start + '-' + now : String(start)
    }

    function withYear(value) {
        return String(value)
            .replace(/\{years\}/g, copyrightYears())
            .replace(/\{year\}/g, String(new Date().getFullYear()))
    }

    function fillAttrs(el, dict) {
        el.dataset.i18nAttr.split(',').forEach(function (pair) {
            const parts = pair.split(':')
            const value = text(dict, parts[1].trim())

            if (value != null && !Array.isArray(value)) {
                el.setAttribute(parts[0].trim(), withYear(value))
            }
        })
    }

    function fillHref(el, dict) {
        const value = text(dict, el.dataset.i18nAttrHref)

        if (value != null && !Array.isArray(value)) {
            el.setAttribute('href', value)
        }
    }

    function render() {
        if (!current) return

        const dict = translations[current]
        const root = document.documentElement

        root.lang = htmlLang[current] || current
        root.setAttribute('data-lang', current)

        document.querySelectorAll('[data-i18n]').forEach(function (el) {
            const value = text(dict, el.dataset.i18n)

            if (value != null && !Array.isArray(value)) {
                el.textContent = withYear(value)
            }
        })

        document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
            const value = text(dict, el.dataset.i18nHtml)

            if (value != null && !Array.isArray(value)) {
                el.innerHTML = withYear(value)
            }
        })

        document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
            fillAttrs(el, dict)
        })

        document.querySelectorAll('[data-i18n-attr-href]').forEach(function (el) {
            fillHref(el, dict)
        })

        const title = text(dict, 'meta.title')
        if (title) document.title = title

        const description = text(dict, 'meta.description')
        if (description) {
            const metaDescription = document.querySelector('meta[name="description"]')
            if (metaDescription) metaDescription.setAttribute('content', description)
        }
    }

    function apply(lang, initial) {
        current = normalize(lang) || defaultLang

        render()
        syncUrl(current)
        storage.set(langName, current)

        if (!initial) App.utils.scrollToTopInstant()

        listeners.slice().forEach(function (fn) {
            try { fn(current) } catch {}
        })
    }

    i18n.init = function () {
        apply(resolveLang(), true)
    }

    i18n.set = apply
    i18n.get = function () { return current }
    i18n.refresh = render
    i18n.t = function (key) {
        return translations[current] ? text(translations[current], key) : undefined
    }
    i18n.list = function (key, lang = current) {
        const dict = translations[normalize(lang) || defaultLang]
        const value = dict[key] ?? translations[defaultLang][key]
        return Array.isArray(value) ? value : null
    }
    i18n.defaultLang = defaultLang
    i18n.languages = supportedLanguages.slice()
    i18n.label = function (lang) { return labels[lang] || lang }
    i18n.onChange = function (fn) {
        listeners.push(fn)

        return function () {
            const i = listeners.indexOf(fn)
            if (i !== -1) listeners.splice(i, 1)
        }
    }
})()
