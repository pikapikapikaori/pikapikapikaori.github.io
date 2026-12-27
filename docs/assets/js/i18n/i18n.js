(function () {
    const i18nDefault = 'zh-cn'
    const i18nTexts = window.$i18n.ori
    const locales = Object.keys(i18nTexts)
    const localePrefixes = locales.map(locale => `/${locale}/`)

    function localeOf(path = location.hash.slice(1)) {
        return locales.find(locale => path.startsWith(`/${locale}/`)) || i18nDefault
    }

    const cali18nText = read => ({
        ...Object.fromEntries(locales.map(locale => [
            `/${locale}/`, read(i18nTexts[locale], locale)
        ])),
        '/': read(i18nTexts[i18nDefault], i18nDefault),
        default: read(i18nTexts[i18nDefault], i18nDefault)
    })

    const homePath = cali18nText((_, locale) => `/${locale}/`)

    function cali18nGroup(group) {
        const groups = Object.values(i18nTexts).map(group).filter(Boolean)
        const keys = new Set(groups.flatMap(Object.keys))
        const hasSubgroups = groups.flatMap(Object.values).every(value => typeof value === 'object')
        const calculate = hasSubgroups ? cali18nGroup : cali18nText
        return Object.fromEntries(Array.from(keys, key => [key, calculate(text => group(text)?.[key])]))
    }

    const groupKeys = new Set(Object.values(i18nTexts).flatMap(Object.keys))

    window.$i18n.cal = {
        localePath: {
            homePath,
            coverPaths: ['/', ...localePrefixes]
        },
        ...Object.fromEntries(Array.from(groupKeys, key => [key, cali18nGroup(text => text[key])]))
    }

    window.$i18n.replace = function (template, params = {}) {
        return template.replace(/\{(\w+)\}/g, (match, key) =>
            Object.hasOwn(params, key) ? params[key] : match
        )
    }

    const text = i18nTexts[localeOf()]
    const app = document.getElementById('app')
    app.lang = text.common.lang
    app.textContent = text.markdownHelper.loading
})()
