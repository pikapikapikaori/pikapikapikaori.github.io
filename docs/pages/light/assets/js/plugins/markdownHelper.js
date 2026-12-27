import pagesData from '../../../../../assets/js/config/tocdata.json.js'
import { docsifyClasses } from '../../../../../assets/js/utils/constants.js'
import { getAllEls, getEl, getElByClass, setAttrs } from '../../../../../assets/js/utils/dom.js'
import { calLocalized, calLocalizedPath } from '../../../../../assets/js/utils/localization.js'

const markdownHelperOptions = {
    enable: false,
    localization: {
        homePath: '/',
        lang: 'en',
        loading: 'Loading'
    }
}

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return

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
            const { homePath } = calLocalized(markdownHelperOptions.localization, path)
            return homePath + '404/_404.md'
        }

        // 先匹配配置中的首页别名，再拦截其他目录页，跳过重写后的辅助文件。
        vm.config.alias['/(?!pages/light/helpers/)(?:.*/)?(?:README(?:\\.md)?)?'] = notFound

        for (const page of pagesData) {
            if (page.type !== 'intro' || page.href.endsWith('/About')) continue
            vm.config.alias[page.href + '(?:\\.md)?'] = notFound(page.href)
        }
    })

    hook.mounted(function () {
        observeProgress()

        // Use the native main landmark instead of Docsify 5's nested roles.
        const main = getEl('main[role="presentation"]')
        if (main) {
            main.removeAttribute('role')
            getEl('article[role="main"]', main)?.removeAttribute('role')
        }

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
        const { homePath } = calLocalized(markdownHelperOptions.localization, vm.route.path)
        if (calLocalizedPath(vm.route.path, homePath) === homePath) {
            document.title = vm.config.name
        }
    })
}

window.$docsify['markdownHelper'] = Object.assign(
    markdownHelperOptions,
    window.$docsify['markdownHelper']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
