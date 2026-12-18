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
        // 轻量版仅为 About 提供了独立的介绍页。精确匹配目录，保留目录下的文章。
        for (const page of pagesData) {
            if (page.type !== 'intro' || page.href.endsWith('/About')) continue
            const locale = vm.config.tocPage.localPath.find(lang => page.href.startsWith('/' + lang + '/'))
            const pattern = page.href + '(?:/|/README(?:\\.md)?|\\.md)?'
            vm.config.alias[pattern] = (locale ? '/' + locale : '') + '/404/_404.md'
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
        if (vm.config.tocPage.coverPath.includes(vm.route.path)) {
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
