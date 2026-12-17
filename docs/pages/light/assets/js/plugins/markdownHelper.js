import pagesData from '../../../../../assets/js/config/tocdata.json.js'
import { docsifyClasses } from '../../../../../assets/js/utils/constants.js'
import { getAllEls, getElByClass } from '../../../../../assets/js/utils/dom.js'

const markdownHelperOptions = {
    enable: false
}

function plugin(hook, vm) {
    if (!markdownHelperOptions.enable) return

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
