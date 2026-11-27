import { getCurrentSourceId } from './source-context.js'

function deploymentPrefix() {
    const embedded = location.pathname.startsWith('/apps/') || location.pathname.startsWith('/pages/')
    return embedded ? 'pikapikapi:' : ''
}

export const storagePrefix = deploymentPrefix() + 'takeout:'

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

export const dbName = storagePrefix + 'sources-v2'
export const dbVersion = 1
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

export const themeStorageKey = storagePrefix + 'theme'
export const themeModes = ['auto', 'light', 'dark']
export const themeLabels = { auto: '自动', light: '明亮', dark: '黑暗' }

const themeIconSize = '1em'

export const themeIcons = {
    auto: `<svg xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="0.5" stroke-linecap="round" stroke-linejoin="round"><defs><clipPath id="sysClip"><polygon points="24,0 24,24 0,24"></polygon></clipPath></defs><g transform="translate(1 1.5) scale(0.5)" stroke-width="1"><path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z"></path><path d="M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2"></path><path d="M19 11h2m-1 -1v2"></path></g><g clip-path="url(#sysClip)"><g transform="translate(9 9) scale(0.5)" stroke-width="1"><path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656z"></path><path d="M6.343 17.657l-1.414 1.414"></path><path d="M6.343 6.343l-1.414 -1.414"></path><path d="M17.657 6.343l1.414 -1.414"></path><path d="M17.657 17.657l1.414 1.414"></path><path d="M4 12h-2"></path><path d="M12 4v-2"></path><path d="M20 12h2"></path><path d="M12 20v2"></path></g></g><path d="M22 2 2 22"></path></svg>`,
    light: `<svg xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656z"></path><path d="M6.343 17.657l-1.414 1.414"></path><path d="M6.343 6.343l-1.414 -1.414"></path><path d="M17.657 6.343l1.414 -1.414"></path><path d="M17.657 17.657l1.414 1.414"></path><path d="M4 12h-2"></path><path d="M12 4v-2"></path><path d="M20 12h2"></path><path d="M12 20v2"></path></svg>`,
    dark: `<svg xmlns="http://www.w3.org/2000/svg" width="${themeIconSize}" height="${themeIconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z"></path><path d="M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2"></path><path d="M19 11h2m-1 -1v2"></path></svg>`
}

export const maxFileSize = 1024 * 1024 * 1024
export const importTimeoutMs = 60000
export const zipMaxOutputBytes = 1536 * 1024 * 1024

export const taskResume = 'resume'
export let sourceDisplayName = ''
export let sourceCapabilities = {}
export let collectionTimeLabel = ''
export let ratingMax = 10
export let taskModes = []
export let taskStage = {}
export let taskStages = []
export let bgmDataUrl = ''
export let statusByType = {}
export let categoryBySubjectType = {}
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
    sourceDisplayName = config.displayName
    sourceCapabilities = config.capabilities
    collectionTimeLabel = config.collectionTimeLabel
    ratingMax = config.ratingMax
    taskModes = config.taskModes
    taskStage = config.taskStage
    taskStages = config.taskStages
    bgmDataUrl = config.bgmDataUrl
    statusByType = config.statusByType
    categoryBySubjectType = config.categoryBySubjectType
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
