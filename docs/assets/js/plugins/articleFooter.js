import { docsifyClasses } from '../utils/constants.js'
import { getEl } from '../utils/dom.js'
import { calLocalized } from '../utils/localization.js'

let articleFooterOptions = {
    enable: false,
    localization: { homePath: '/' },
    filename: '_footer',
    ext: window.$docsify.ext || '.md',
    requestHeaders: window.$docsify.requestHeaders
}

const articleFooterClass = 'article-footer'

function plugin(hook, vm) {
    if (!articleFooterOptions.enable) return

    const { filename, ext, requestHeaders } = articleFooterOptions
    const files = new Map()

    function load(path) {
        if (!files.has(path)) {
            const pending = fetch(path, { headers: requestHeaders }).then(response => {
                if (!response.ok) throw new Error('Footer unavailable')
                return response.text()
            })
            files.set(path, pending)
            pending.catch(() => files.delete(path))
        }
        return files.get(path)
    }

    hook.afterEach(html => html + `<footer class="${articleFooterClass}"></footer>`)

    hook.doneEach(async function () {
        const footer = getEl(`.${docsifyClasses.markdownSection} > .${articleFooterClass}`)
        if (!footer) return
        const route = vm.route.path
        const { homePath } = calLocalized(articleFooterOptions.localization, route)
        const file = Docsify.util.getPath(vm.router.getBasePath(), homePath, filename + ext)
        try {
            const markdown = await load(file)
            if (footer.isConnected && vm.route.path === route) {
                footer.innerHTML = vm.compiler.compile(markdown)
            }
        } catch {
            footer.remove()
        }
    })
}

window.$docsify['articleFooter'] = Object.assign(
    articleFooterOptions,
    window.$docsify['articleFooter']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
