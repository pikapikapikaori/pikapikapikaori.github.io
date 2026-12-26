(function () {
    window.$i18n ??= { ori: {} }
    window.$i18n.ori['zh-cn'] = {
        common: {
            dateFormats: (m, d, y) => `${y} 年 ${m} 月 ${d} 日`
        },
        docsify: {
            nameLink: '#/zh-cn/',
            notFoundPage: 'zh-cn/404/_404.md'
        },
        search: {
            clearSearch: '清空搜索',
            placeholder: '搜索',
            noData: '找不到结果'
        },
        pagination: {
            previousText: '上一篇',
            nextText: '下一篇'
        },
        videoPlayer: {
            play: '播放',
            pause: '暂停',
            replay: '重新播放',
            back: '后退 15 秒',
            forward: '前进 15 秒',
            seek: '播放进度',
            volume: '音量',
            mute: '静音',
            unmute: '取消静音',
            fullscreen: '进入全屏',
            exitFullscreen: '退出全屏',
            picture: '进入画中画',
            exitPicture: '退出画中画',
            pictureActive: '正以画中画模式播放',
            airPlay: '使用 AirPlay 播放',
            more: '更多播放选项',
            speed: '播放速度',
            speedLabel: '播放速度 {rate} 倍',
            loop: '循环播放',
            fullscreenError: '当前无法切换全屏',
            pictureError: '当前无法切换画中画',
            airPlayError: '当前无法使用 AirPlay',
            playError: '视频无法播放'
        },
        copyCode: {
            buttonText: '点击复制',
            errorText: '错误',
            successText: '复制成功'
        },
        mermaid: {
            zoomHint: '方向键移动，逗号键放大，句号键缩小，R 键复位。',
            resetChart: '重置图表视图'
        },
        commentWithFooter: {
            footer: {
                info: '李亦杨',
                copy: '版权所有',
                divider: ' · '
            },
            commentConfig: {
                avatar: '{name} 的头像',
                commentImage: '评论配图',
                commentPages: '评论分页',
                prevComments: '上一页评论',
                nextComments: '下一页评论',
                commentPage: '评论页码',
                title: '评论',
                countOne: '条',
                count: '条',
                newest: '时间倒序 ↓',
                oldest: '时间正序 ↑',
                empty: '暂无评论',
                expandText: '展开全文',
                collapseText: '收起全文',
                error: '评论暂不可用',
                contentLimited: '内容超过最大字符数，已截取显示',
                reply: '回复',
                quoteMissing: '引用的评论已不可用'
            },
            gitalkConfig: {
                language: 'zh-CN',
                like: '点赞',
                reply: '回复',
                edit: '编辑'
            }
        },
        countWords: {
            words: '字',
            minute: '分钟'
        },
        tocPage: {
            articlePages: '文章列表分页',
            prevArticles: '上一页文章',
            nextArticles: '下一页文章',
            articlePage: '文章列表页码'
        },
        markdownHelper: {
            lang: 'zh-Hans',
            loading: '正在加载',
            skipToContent: '跳至正文',
            sidebar: '侧栏菜单'
        },
        htmlLang: {
            lang: 'zh-Hans'
        },
        widgets: {
            switchLight: '切换到浅色模式',
            switchDark: '切换到深色模式',
            switchAuto: '跟随系统外观',
            tools: '显示工具栏',
            themes: '选择主题',
            color: '选择主题色',
            font: '选择字号',
            themeName: '{name}主题',
            themeNames: {
                default: '默认',
                lavender: '薰衣草',
                kraft: '牛皮纸',
                matcha: '抹茶',
                kirby: '卡比',
                catppuccin: 'Catppuccin',
                gold: '金色',
                calligraphy: '书法',
                typography: '排印',
                misty: '薄雾',
                sunlit: '阳光',
                linen: '亚麻',
                cross: '十字',
                haunted: '幽灵',
                swiss: '瑞士'
            },
            themeLocal: {
                singleColumn: '切换到单栏',
                twoColumns: '切换到双栏'
            },
            hue: '主题色相',
            fontSize: '字号 {size} px',
            scrollComments: '前往评论区',
            sakura: '樱花飘落效果',
            live2d: 'Live2D 角色',
            progress: '显示阅读进度数字',
            toTop: '回到顶部'
        },
        tocSwitcher: {
            toc: '目录',
            list: '文章列表'
        },
        htmlReplace: {
            githubProfile: '访问 GitHub 个人主页',
            sendEmail: '发送邮件',
            atomFeed: '订阅 Atom 源',
            firstPublished: '本文首发于',
            created: '发表日期：',
            lastUpdated: '最后编辑于：'
        },
        viewFullImage: {
            imageGroup: '图片组',
            viewImage: '查看大图：{name}',
            prevImage: '上一张',
            nextImage: '下一张',
            closeViewer: '关闭大图'
        }
    }
})()
