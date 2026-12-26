import pathNameData from '../config/breadcrumbData.json.js'
import { elementStatus, docsifyIds } from '../utils/constants.js'
import { is404Page, notFoundPageTitle } from '../utils/common.js'
import { createEl, getEl, getElById } from '../utils/dom.js'
import { calLocalized, calLocalizedPath } from '../utils/localization.js'

let breadcrumbOptions = {
    enable: false,
    localization: { homePath: '/' }
}

export const breadcrumbClass = 'breadcrumb'
const names = new Map(pathNameData.map(item => [item.path, item.name]))

function plugin(hook, vm) {
    if (!breadcrumbOptions.enable) return

    hook.doneEach(function () {
        const main = getElById(docsifyIds.main)
        const heading = getEl('h1', main)?.textContent.trim()
        const notFound = is404Page(heading)
        const { homePath } = calLocalized(breadcrumbOptions.localization, vm.route.path)
        const path = calLocalizedPath(vm.route.path, homePath)
        const parts = (notFound ? homePath + notFoundPageTitle : path).split('/').filter(Boolean)
        const list = createEl('ul', { className: breadcrumbClass })
        let prefix = '/'

        parts.forEach((part, index) => {
            prefix += part + '/'
            const item = createEl('li')
            const name = names.get(prefix) || part.replace(/\.md$/, '').replace(/[_-]/g, ' ')
            if (index < parts.length - 1) {
                item.append(createEl('a', { text: name, attrs: { href: '#' + prefix } }))
            } else {
                item.className = elementStatus.active
                item.textContent = path.endsWith('/') && !notFound ? name : heading || name
            }
            list.append(item)
        })

        main.prepend(list)
    })
}

window.$docsify['breadcrumb'] = Object.assign(
    breadcrumbOptions,
    window.$docsify['breadcrumb']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
