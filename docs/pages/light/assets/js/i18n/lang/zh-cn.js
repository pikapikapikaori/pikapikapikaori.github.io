(function () {
    window.$i18n ??= { ori: {} }
    window.$i18n.ori['zh-cn'] = {
        common: {
            lang: 'zh-Hans',
            dateFormats: (m, d) => `${m} 月 ${d} 日`
        },
        docsify: {
            skipLink: '跳至正文',
            notFoundPage: '/zh-cn/404/_404.md'
        },
        markdownHelper: {
            loading: '正在加载'
        },
        tocPage: {
            articlePages: '文章列表分页',
            prevArticles: '上一页文章',
            nextArticles: '下一页文章',
            articlePage: '文章列表页码'
        },
        interceptImg: {
            separator: '：',
            img: '图片',
            video: '视频',
            audio: '音频',
            iframe: '内嵌页',
            source: '媒体源'
        },
        commentWithFooter: {
            footer: {
                info: '李亦杨',
                copy: '版权所有',
                divider: ' · '
            }
        }
    }
})()
