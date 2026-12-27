(function () {
    window.$i18n ??= { ori: {} }
    window.$i18n.ori['jp'] = {
        common: {
            lang: 'ja',
            dateFormats: (m, d) => `${m} 月 ${d} 日`
        },
        docsify: {
            skipLink: '本文へ移動',
            notFoundPage: '/jp/404/_404.md'
        },
        markdownHelper: {
            loading: '読み込み中'
        },
        tocPage: {
            articlePages: '記事一覧のページ送り',
            prevArticles: '前の記事一覧ページ',
            nextArticles: '次の記事一覧ページ',
            articlePage: '記事一覧のページ番号'
        },
        interceptImg: {
            separator: '：',
            img: '画像',
            video: '動画',
            audio: '音声',
            iframe: 'インラインフレーム',
            source: 'ソース'
        },
        commentWithFooter: {
            footer: {
                info: '<ruby>李亦楊<rt>リエキヨウ</rt></ruby>',
                copy: '無断転載を禁じます',
                divider: ' ・ '
            }
        }
    }
})()
