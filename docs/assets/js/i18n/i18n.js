(function () {
    const i18nDefault = 'zh-cn'
    const i18nTexts = window.$i18n.ori

    // 全部 locale（含默认），顺序即 i18nTexts 的 key 顺序
    const i18nAllLocales = Object.keys(i18nTexts)

    // 非默认 locale，用于 alias / breadcrumb
    const i18nLocales = i18nAllLocales.filter(locale => locale !== i18nDefault)

    // locale -> 路径前缀
    const i18nPathMap = Object.fromEntries(
        i18nAllLocales.map(locale => [
            locale,
            locale === i18nDefault ? '/' : `/${locale}/`
        ])
    )

    // 路径前缀数组，顺序同 i18nTexts
    const i18nLocalePrefixes = i18nAllLocales.map(locale => i18nPathMap[locale])

    // i18n 文案生成器
    const cali18nText = read => ({
        ...Object.fromEntries(
            i18nAllLocales.map(locale => [
                i18nPathMap[locale],
                read(i18nTexts[locale])
            ])
        ),
        default: read(i18nTexts[i18nDefault])
    })

    function cali18nGroup(group) {
        const groups = Object.values(i18nTexts).map(group).filter(Boolean)
        const keys = new Set(groups.flatMap(Object.keys))
        const hasSubgroups = groups.flatMap(Object.values).every(value => typeof value === 'object')
        const calculate = hasSubgroups ? cali18nGroup : cali18nText
        return Object.fromEntries(Array.from(keys, key => [key, calculate(text => group(text)?.[key])]))
    }

    const groupKeys = new Set(Object.values(i18nTexts).flatMap(Object.keys))

    groupKeys.delete('dateFormats')

    window.$i18n.cal = {
        localePath: {
            locales: i18nLocales,
            localePrefixes: i18nLocalePrefixes,
            pathNamespaces: i18nLocales.map(locale => `/${locale}`)
        },
        dateFormat: cali18nText(text => text.dateFormats),
        ...Object.fromEntries(Array.from(groupKeys, key => [key, cali18nGroup(text => text[key])]))
    }

    window.$i18n.replace = function (template, params = {}) {
        return template.replace(/\{(\w+)\}/g, (match, key) =>
            Object.hasOwn(params, key) ? params[key] : match
        )
    }

    const locale = location.hash.slice(1).split('?')[0].split('/').find(Boolean)
    const text = i18nTexts[i18nLocales.includes(locale) ? locale : i18nDefault].markdownHelper
    const app = document.getElementById('app')
    app.lang = text.lang
    app.textContent = text.loading
})()
