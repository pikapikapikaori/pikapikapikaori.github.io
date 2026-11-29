export const grammarFiles = [
    'la', 'grc', 'he', 'sa', 'mnc', 'ja', 'zh-cls', 'en', 'fr', 'de',
]

export const externalSources = [
    { id: 'wiktionary', label: 'Wiktionary', file: 'wiktionary' },
]

export const externalBase = new URL('../../external/js/', import.meta.url)

export const defaultDataSource = {
    file: 'pikapikapi-20261111-1101.json',
    base: new URL('../../../data/user/', import.meta.url)
}

export const analyzeSources = [
    { id: 'perseus', label: 'Perseus', file: 'perseus', langs: ['grc', 'la'] },
]

export const scriptPopupLangs = {
    mnc: /[\u1800-\u18AF]/
}

export const breveLangs = ['la', 'grc']

export const scriptSearchLangs = ['sa', 'grc', 'he', 'mnc']

export const posList = [
    { value: 'noun',      label: '名词' },
    { value: 'verb',      label: '动词' },
    { value: 'adj',       label: '形容词' },
    { value: 'adv',       label: '副词' },
    { value: 'pron',      label: '代词' },
    { value: 'prep',      label: '前置介词' },
    { value: 'postp',     label: '后置介词' },
    { value: 'ambip',     label: '中置介词' },
    { value: 'conj',      label: '连词' },
    { value: 'particle',  label: '助词' },
    { value: 'participle', label: '分词' },
    { value: 'num',       label: '数词' },
    { value: 'interj',    label: '感叹词' },
    { value: 'other',     label: '其它' },
]

export const wordSourceOptions = [
    { value: 'manual', label: '手动' },
    ...externalSources.map((s) => ({ value: s.id, label: s.label })),
]

export const themes = [
    { value: 'auto',  label: '跟随系统' },
    { value: 'light', label: '浅色' },
    { value: 'dark',  label: '深色' },
]

export const pageSizeOptions = [20, 30, 40, 50]

export const copyrightStartYear = 2026
export const copyrightHolder = '李亦杨'

function getAppRuntime() {
    if (!window.appRuntime) throw new Error('grammar config requires window.appRuntime from startup.js')
    return window.appRuntime
}

const appRuntime = getAppRuntime()

export const storagePrefix = appRuntime.storagePrefix
export const versionPromise = appRuntime.versionPromise

export const lsKeys = {
    user: storagePrefix + 'user',
    theme: appRuntime.themeStorageKey,
    font: storagePrefix + 'font:mode',
    fontFamily: storagePrefix + 'font:family',
    fontSize: storagePrefix + 'font:size',
    defaultSourceUser: storagePrefix + 'default-source-user',
}

export const defaultSettings = {
    theme: 'auto',
    fontMode: 'default',
    fontFamily: null,
    fontUrl: null,
    pageSize: 30,
    reviewOrder: 'mastery-asc',
    defaultSource: 'manual',
    sortField: 'addedAt',
    sortOrder: 'desc',
    languageOrder: [],
    groupOrder: ['classical', 'modern'],
}
