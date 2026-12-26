(function () {
    window.$i18n ??= { ori: {} }
    window.$i18n.ori['jp'] = {
        common: {
            dateFormats: (m, d, y) => `${y} 年 ${m} 月 ${d} 日`
        },
        docsify: {
            nameLink: '#/jp/',
            notFoundPage: 'jp/404/_404.md'
        },
        search: {
            clearSearch: '検索をクリア',
            placeholder: '検索',
            noData: '結果がありません'
        },
        pagination: {
            previousText: '前',
            nextText: '次'
        },
        videoPlayer: {
            play: '再生',
            pause: '一時停止',
            replay: 'もう一度再生',
            back: '15 秒戻る',
            forward: '15 秒進む',
            seek: '再生位置',
            volume: '音量',
            mute: 'ミュート',
            unmute: 'ミュート解除',
            fullscreen: '全画面表示',
            exitFullscreen: '全画面表示を終了',
            picture: 'ピクチャ・イン・ピクチャを開始',
            exitPicture: 'ピクチャ・イン・ピクチャを終了',
            pictureActive: 'ピクチャ・イン・ピクチャで再生中',
            airPlay: 'AirPlay で再生',
            more: '再生オプション',
            speed: '再生速度',
            speedLabel: '再生速度 {rate} 倍',
            loop: 'リピート再生',
            fullscreenError: '全画面表示を切り替えられません',
            pictureError: 'ピクチャ・イン・ピクチャを切り替えられません',
            airPlayError: 'AirPlay を利用できません',
            playError: '動画を再生できません'
        },
        copyCode: {
            buttonText: 'クリックしてコピー',
            errorText: 'エラー',
            successText: 'コピーしました'
        },
        mermaid: {
            zoomHint: '矢印キーで移動、カンマで拡大、ピリオドで縮小、R キーでリセット。',
            resetChart: '図の表示をリセット'
        },
        commentWithFooter: {
            footer: {
                info: '<ruby>李亦楊<rt>リエキヨウ</rt></ruby>',
                copy: '無断転載を禁じます',
                divider: ' ・ '
            },
            commentConfig: {
                avatar: '{name}のアバター',
                commentImage: 'コメントの画像',
                commentPages: 'コメントのページ送り',
                prevComments: '前のコメントページ',
                nextComments: '次のコメントページ',
                commentPage: 'コメントのページ番号',
                title: 'コメント',
                countOne: '件',
                count: '件',
                newest: '新しい順 ↓',
                oldest: '古い順 ↑',
                empty: 'コメントはありません',
                expandText: '全文を表示',
                collapseText: '全文を折りたたむ',
                error: 'コメントを取得できません',
                contentLimited: '本文は最大文字数を超えるため省略されています',
                reply: '返信',
                quoteMissing: '引用されたコメントは利用できません'
            },
            gitalkConfig: {
                language: 'ja',
                like: 'いいね',
                reply: '返信',
                edit: '編集'
            }
        },
        countWords: {
            words: '字',
            minute: '分'
        },
        tocPage: {
            articlePages: '記事一覧のページ送り',
            prevArticles: '前の記事一覧ページ',
            nextArticles: '次の記事一覧ページ',
            articlePage: '記事一覧のページ番号'
        },
        markdownHelper: {
            lang: 'ja',
            loading: '読み込み中',
            skipToContent: '本文へ移動',
            sidebar: 'サイドメニュー'
        },
        htmlLang: {
            lang: 'ja'
        },
        widgets: {
            switchLight: 'ライトモードに切り替える',
            switchDark: 'ダークモードに切り替える',
            switchAuto: 'システムの外観に合わせる',
            tools: 'ツールバーを表示',
            themes: 'テーマを選択',
            color: 'テーマカラーを選択',
            font: '文字サイズを選択',
            themeName: '{name}テーマ',
            themeNames: {
                default: 'デフォルト',
                lavender: 'ラベンダー',
                kraft: 'クラフト紙',
                matcha: '抹茶',
                kirby: 'カービィ',
                catppuccin: 'Catppuccin',
                gold: 'ゴールド',
                calligraphy: '書道',
                typography: 'タイポグラフィ',
                misty: '霧',
                sunlit: '陽だまり',
                linen: 'リネン',
                cross: '十字',
                haunted: 'ゴースト',
                swiss: 'スイス'
            },
            themeLocal: {
                singleColumn: '1 段組に切り替える',
                twoColumns: '2 段組に切り替える'
            },
            hue: 'テーマの色相',
            fontSize: '文字サイズ {size} px',
            scrollComments: 'コメントへ移動',
            sakura: '桜吹雪',
            live2d: 'Live2D キャラクター',
            progress: '読書の進捗率を表示',
            toTop: 'ページの先頭へ戻る'
        },
        tocSwitcher: {
            toc: '目次',
            list: '文章一覧'
        },
        htmlReplace: {
            githubProfile: 'GitHub プロフィールを開く',
            sendEmail: 'メールを送る',
            atomFeed: 'Atom フィードを購読',
            firstPublished: '初出：',
            created: '公開日：',
            lastUpdated: '最終編集日：'
        },
        viewFullImage: {
            imageGroup: '画像一覧',
            viewImage: '「{name}」を拡大表示',
            prevImage: '前の画像',
            nextImage: '次の画像',
            closeViewer: '画像ビューアーを閉じる'
        }
    }
})()
