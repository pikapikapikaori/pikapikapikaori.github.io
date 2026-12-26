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
            dateFormats: (m, d, y) => `${enMonths[m - 1]} ${d}${ordinalSuffix(d)}, ${y}`
        },
        docsify: {
            nameLink: '#/en-us/',
            notFoundPage: 'en-us/404/_404.md'
        },
        search: {
            clearSearch: 'Clear search',
            placeholder: 'Type to search',
            noData: 'No Results'
        },
        pagination: {
            previousText: 'PREVIOUS',
            nextText: 'NEXT'
        },
        videoPlayer: {
            play: 'Play',
            pause: 'Pause',
            replay: 'Replay',
            back: 'Skip back 15 seconds',
            forward: 'Skip forward 15 seconds',
            seek: 'Playback position',
            volume: 'Volume',
            mute: 'Mute',
            unmute: 'Unmute',
            fullscreen: 'Enter fullscreen',
            exitFullscreen: 'Exit fullscreen',
            picture: 'Enter picture-in-picture',
            exitPicture: 'Exit picture-in-picture',
            pictureActive: 'Playing in picture-in-picture',
            airPlay: 'Play via AirPlay',
            more: 'More playback options',
            speed: 'Playback speed',
            speedLabel: 'Playback speed {rate}×',
            loop: 'Loop',
            fullscreenError: 'Fullscreen is unavailable',
            pictureError: 'Picture-in-picture is unavailable',
            airPlayError: 'AirPlay is unavailable',
            playError: 'Unable to play the video'
        },
        copyCode: {
            buttonText: 'Copy to clipboard',
            errorText: 'Error',
            successText: 'Copied'
        },
        mermaid: {
            zoomHint: 'Use the arrow keys to pan, comma to zoom in, period to zoom out and R to reset.',
            resetChart: 'Reset diagram view'
        },
        commentWithFooter: {
            footer: {
                info: 'Yi-Yang Li',
                copy: 'All Rights Reserved.',
                divider: ' · '
            },
            commentConfig: {
                avatar: '{name} avatar',
                commentImage: 'Comment image',
                commentPages: 'Comment pagination',
                prevComments: 'Previous page of comments',
                nextComments: 'Next page of comments',
                commentPage: 'Comment page number',
                title: 'Comments',
                countOne: 'comment',
                count: 'comments',
                newest: 'Newest first ↓',
                oldest: 'Oldest first ↑',
                empty: 'No comments yet',
                expandText: 'Read more',
                collapseText: 'Show less',
                error: 'Comments unavailable',
                contentLimited: 'Content exceeds the maximum length and has been shortened',
                reply: 'Reply',
                quoteMissing: 'Quoted comment is unavailable'
            },
            gitalkConfig: {
                language: 'en',
                like: 'Like',
                reply: 'Reply',
                edit: 'Edit'
            }
        },
        countWords: {
            words: 'words',
            minute: 'min'
        },
        tocPage: {
            articlePages: 'Article pagination',
            prevArticles: 'Previous page of articles',
            nextArticles: 'Next page of articles',
            articlePage: 'Article page number'
        },
        markdownHelper: {
            lang: 'en',
            loading: 'Loading',
            skipToContent: 'Skip to main content',
            sidebar: 'Sidebar menu'
        },
        htmlLang: {
            lang: 'en'
        },
        widgets: {
            switchLight: 'Switch to light mode',
            switchDark: 'Switch to dark mode',
            switchAuto: 'Use system appearance',
            tools: 'Show toolbar',
            themes: 'Choose theme',
            color: 'Choose theme color',
            font: 'Choose font size',
            themeName: '{name} theme',
            themeNames: {
                default: 'Default',
                lavender: 'Lavender',
                kraft: 'Kraft',
                matcha: 'Matcha',
                kirby: 'Kirby',
                catppuccin: 'Catppuccin',
                gold: 'Gold',
                calligraphy: 'Calligraphy',
                typography: 'Typography',
                misty: 'Misty',
                sunlit: 'Sunlit',
                linen: 'Linen',
                cross: 'Cross',
                haunted: 'Haunted',
                swiss: 'Swiss'
            },
            themeLocal: {
                singleColumn: 'Switch to one column',
                twoColumns: 'Switch to two columns'
            },
            hue: 'Theme hue',
            fontSize: 'Font size {size} px',
            scrollComments: 'Go to comments',
            sakura: 'Falling cherry blossoms',
            live2d: 'Live2D character',
            progress: 'Show reading progress percentage',
            toTop: 'Back to top'
        },
        tocSwitcher: {
            toc: 'Contents',
            list: 'Articles'
        },
        htmlReplace: {
            githubProfile: 'Visit GitHub profile',
            sendEmail: 'Send email',
            atomFeed: 'Subscribe to the Atom feed',
            firstPublished: 'This page is first published on ',
            created: 'Publish date: ',
            lastUpdated: 'Last edited on: '
        },
        viewFullImage: {
            imageGroup: 'Image gallery',
            viewImage: 'Enlarge image: {name}',
            prevImage: 'Previous image',
            nextImage: 'Next image',
            closeViewer: 'Close image viewer'
        }
    }
})()
