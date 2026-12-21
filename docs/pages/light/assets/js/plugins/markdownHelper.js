import pagesData from '../../../../../assets/js/config/tocdata.json.js'
import { docsifyClasses } from '../../../../../assets/js/utils/constants.js'
import { getAllEls, getEl, getElByClass, setAttrs } from '../../../../../assets/js/utils/dom.js'
import { calLocalized } from '../../../../../assets/js/utils/localization.js'

const markdownHelperOptions = {
    enable: false,
    localization: {
        lang: 'en',
        loading: 'Loading...'
    }
}

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return

    const localePaths = Object.keys(markdownHelperOptions.localization.lang || {}).filter(path => path.startsWith('/'))
    const homePaths = ['/', ...localePaths]

    function observeProgress() {
        let progress
        let path
        const observer = new MutationObserver(syncProgress)

        function syncProgress() {
            if (!progress) {
                progress = getEl(`body > .${docsifyClasses.progress}`)
                if (!progress) return
                observer.observe(document.body, { attributes: true, attributeFilter: ['data-page'] })
                observer.observe(progress, { attributes: true, attributeFilter: ['aria-valuenow'] })
            }

            const hidden = !progress.hasAttribute('aria-valuenow')
            if (progress.hasAttribute('aria-hidden') !== hidden) {
                setAttrs(progress, { 'aria-hidden': hidden ? true : null })
            }
            if (path === vm.route.path) return
            path = vm.route.path
            const text = calLocalized(markdownHelperOptions.localization, path)
            setAttrs(progress, { lang: text.lang, 'aria-label': text.loading })
        }

        observer.observe(document.body, { childList: true })
        syncProgress()
    }

    hook.init(function () {
        function notFound(path) {
            const prefix = localePaths.find(locale => path.startsWith(locale)) || '/'
            return prefix + '404/_404.md'
        }

        // 目录规则优先于语言首页别名，避免以语言名结尾的子目录被当作首页。
        const readmePattern = `(?!(?:${homePaths.join('|')})$|/pages/light/helpers/)/(?:.*/)?(?:README(?:\\.md)?)?`
        vm.config.alias = { [readmePattern]: notFound, ...vm.config.alias }

        for (const page of pagesData) {
            if (page.type !== 'intro' || page.href.endsWith('/About')) continue
            vm.config.alias[page.href + '(?:\\.md)?'] = notFound(page.href)
        }
    })

    hook.mounted(function () {
        observeProgress()
        const nav = getElByClass(docsifyClasses.appNav)
        if (!nav) return

        function cleanNav() {
            if (nav.getAttribute('aria-label') === 'secondary') nav.removeAttribute('aria-label')
            for (const link of getAllEls('a[title]', nav)) {
                if (link.title.trim() === link.textContent.trim()) link.removeAttribute('title')
            }
        }

        cleanNav()
        new MutationObserver(cleanNav).observe(nav, { childList: true })
    })

    hook.doneEach(function () {
        if (homePaths.includes(vm.route.path)) {
            document.title = vm.config.name
        }
        else if (vm.route.file.endsWith('404/_404.md')) {
            document.title = '404'
        }
    })
}

window.$docsify['markdownHelper'] = Object.assign(
    markdownHelperOptions,
    window.$docsify['markdownHelper']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
