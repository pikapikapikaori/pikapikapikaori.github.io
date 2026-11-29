import { getCurrentSourceId } from './source-context.js'

const runtimeScope = typeof self !== 'undefined' ? self : window
const isWorkerScope = typeof document === 'undefined'

function getAppRuntime() {
    if (!runtimeScope.appRuntime) throw new Error('takeout config requires appRuntime injected by the startup script')
    return runtimeScope.appRuntime
}

// module worker 无 window，启动脚本也不注入 appRuntime，以空值占位供 worker 求值
const appRuntime = isWorkerScope
    ? runtimeScope.appRuntime || { storagePrefix: '', versionPromise: Promise.resolve(''), themeStorageKey: '' }
    : getAppRuntime()

export const storagePrefix = appRuntime.storagePrefix
export const versionPromise = appRuntime.versionPromise
export const identity = 'takeout'

export const defaultSourceId = 'bangumi'
export const oauthSourceId = 'bangumi'
export const sourceIds = ['bangumi', 'douban']

const defaultSourceFile = new URL('../resources/meta/default-source.json', import.meta.url)

let defaultSource = null
let defaultSourcePromise = null

function resolveDefaultSource(source) {
    const value = source && typeof source === 'object' ? source : {}
    const username = String(value.username || '')
    const dataUrl = String(value.dataPath || '')
    if (!username || !dataUrl) return null
    return { sourceId: String(value.sourceId || defaultSourceId), username, dataUrl }
}

export function getDefaultSource() {
    return defaultSource?.sourceId === getCurrentSourceId() ? defaultSource : null
}

export function loadDefaultSource() {
    if (!defaultSourcePromise) {
        defaultSourcePromise = fetch(defaultSourceFile, { cache: 'no-store' })
            .then(response => {
                if (!response.ok) throw new Error('default source ' + response.status)
                return response.json()
            })
            .then(data => {
                defaultSource = resolveDefaultSource(data)
                return defaultSource
            })
            .catch(() => null)
    }
    return defaultSourcePromise
}

export const href = {
    index: '#/',
    about: '#/about',
    detail: '#/detail',
    backup: '#/backup',
    import: '#/import',
    users: '#/users',
    data: '#/data',
}

export const dbName = storagePrefix + 'sources'
export const storeItems = 'items'
export const storeMeta = 'meta'
export const storeCredentials = 'credentials'
export const taskDoneChunkSize = 200

export const infoScopes = { private: 'private', public: 'public' }

export const selectedSourceKey = storagePrefix + 'selected-source'

export const copyrightStartYear = 2026
export const copyrightHolder = '李亦杨'

export const sortOptions = [
    { key: 'rate', label: '评分' },
    { key: 'updated', label: '时间' },
]
export const defaultSort = 'updated'

export const sortDirectionLabels = { desc: '降序', asc: '升序' }
export const defaultSortDirection = 'desc'

const sortIconSize = '1em'

export const sortDirectionIcons = {
    desc: `<svg xmlns="http://www.w3.org/2000/svg" width="${sortIconSize}" height="${sortIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16"></path><path d="m6 14 6 6 6-6"></path></svg>`,
    asc: `<svg xmlns="http://www.w3.org/2000/svg" width="${sortIconSize}" height="${sortIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4"></path><path d="m6 10 6-6 6 6"></path></svg>`,
}

export const defaultRateFilter = 'all'

export const defaultTagFilter = ''

export const pageSizeOptions = [30, 60, 90, 150]
export const defaultPageSize = 30

export const currentUserKey = storagePrefix + 'current-user'
export const viewClearedKey = storagePrefix + 'view-cleared'
export const stateKey = storagePrefix + 'overview-state'

export const themeStorageKey = appRuntime.themeStorageKey
export const themeModes = ['auto', 'light', 'dark']
export const themeLabels = { auto: '自动', light: '明亮', dark: '黑暗' }

const themeIconSize = '1em'

export const themeIcons = {
    auto: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"></path></svg>`,
    light: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`,
    dark: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path></svg>`
}

export const maxFileSize = 1024 * 1024 * 1024
export const importTimeoutMs = 60000
export const zipMaxOutputBytes = 1536 * 1024 * 1024

export const taskResume = 'resume'
export let taskModes = []
export let taskStages = []
export let categories = []
export let statusOrder = []
export let statusLabels = {}
export let commonStatusLabels = {}
export let rateFilterOptions = []
export let requestIntervalLimits = { min: 0, max: 0, fallback: 0 }
export let requestRetryLimits = { min: 0, max: 0, fallback: 0 }
export let requestIntervalKey = ''
export let requestRetryKey = ''
export let requestIntervalOptions = []
export let requestRetryOptions = []

export function applySourceConfig(config) {
    taskModes = config.taskModes
    taskStages = config.taskStages
    categories = config.categories
    statusOrder = config.statusOrder
    statusLabels = config.statusLabels
    commonStatusLabels = config.commonStatusLabels
    rateFilterOptions = config.rateFilterOptions
    requestIntervalLimits = config.requestIntervalLimits
    requestRetryLimits = config.requestRetryLimits
    requestIntervalKey = config.requestIntervalKey
    requestRetryKey = config.requestRetryKey
    requestIntervalOptions = config.requestIntervalOptions
    requestRetryOptions = config.requestRetryOptions
}
