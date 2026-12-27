import { calLocalized } from '../utils/localization.js'
import { createEl, getAllEls, setData } from '../utils/dom.js'

let interceptImgOptions = {
    enable: false,
    localization: {
        separator: ':',
        img: 'image',
        video: 'video',
        audio: 'audio',
        iframe: 'iframe',
        source: 'source'
    }
}

function plugin(hook, vm) {
    if (!interceptImgOptions.enable) return

    function formatMediaPlaceholder(tag, el, localizedNames) {
        const name = localizedNames[tag]
        if (!name) return `[${tag}]`

        const text = el.getAttribute('alt')?.trim() ||
            el.getAttribute('title')?.trim() ||
            el.getAttribute('aria-label')?.trim()
        if (!text) return `[${name}]`

        const separator = localizedNames.separator
        return `[${name}${separator}${text}]`
    }

    hook.afterEach(function (html) {
        const template = createEl('template')
        template.innerHTML = html

        const localizedNames = calLocalized(interceptImgOptions.localization, vm.route.path)

        getAllEls('img, video, audio, iframe, source', template.content)
            .forEach(el => {
                const tag = el.tagName.toLowerCase()
                const text = formatMediaPlaceholder(tag, el, localizedNames)

                const ph = createEl('span', {
                    className: 'blocked-media',
                    text: text,
                    data: { blockedTag: tag }
                })

                for (const attr of el.attributes) {
                    if (attr.name === 'class' || attr.name === 'style') continue
                    const camel = attr.name.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())
                    setData(ph, 'original' + camel, attr.value)
                }

                el.replaceWith(ph)
            })

        return template.innerHTML
    })
}

window.$docsify['interceptImg'] = Object.assign(
    interceptImgOptions,
    window.$docsify['interceptImg']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
