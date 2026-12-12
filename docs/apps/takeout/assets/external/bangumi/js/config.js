import { identity, storagePrefix as appStoragePrefix } from '../../../js/config.js'

export function upstreamUserAgent(version) {
    return version ? 'pikapikapi-takeout-web/' + version : 'pikapikapi-takeout-web'
}
export const apiHeaders = { Accept: 'application/json' }
export const tokenHeaders = { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }
export const sourceIcon = new URL('../resources/icon/favicon.ico', import.meta.url).href
export const primaryColors = {
    light: { primary: '#e9657a', 'primary-dim': '#c94e63', 'primary-soft': '#fde8ec' },
    dark: { primary: '#e9657a', 'primary-dim': '#ff859a', 'primary-soft': '#3a2028' },
}

const appRootUrl = new URL('../../../../', import.meta.url)
const storagePrefix = appStoragePrefix + 'bangumi:'

export const taskModes = ['full', 'incremental']
export const taskStage = {
    collections: 'collections',
    subjects: 'subjects',
    episodes: 'episodes',
    progress: 'progress',
    finalize: 'finalize',
}
export const taskStages = Object.values(taskStage)

export const bgmDataUrl = new URL('data/bgm-data', appRootUrl).href


export const statusByType = {
    1: 'wish',
    2: 'done',
    3: 'doing',
    4: 'onhold',
    5: 'dropped',
}

export const categoryBySubjectType = {
    1: 'book',
    2: 'anime',
    3: 'music',
    4: 'game',
    6: 'real',
}

export const categories = [
    { key: 'anime', label: '动画' },
    { key: 'book', label: '书籍' },
    { key: 'game', label: '游戏' },
    { key: 'music', label: '音乐' },
    { key: 'real', label: '三次元' },
]

export const statusOrder = ['doing', 'done', 'wish', 'onhold', 'dropped', 'deleted']

export const statusLabels = {
    anime: { doing: '在看', done: '已看', wish: '想看' },
    real: { doing: '在看', done: '已看', wish: '想看' },
    book: { doing: '在读', done: '已读', wish: '想读' },
    game: { doing: '在玩', done: '已玩', wish: '想玩' },
    music: { doing: '在听', done: '已听', wish: '想听' },
}

export const commonStatusLabels = {
    onhold: '搁置',
    dropped: '抛弃',
    deleted: '已删除',
}


export const rateFilterOptions = [
    { key: 'all', label: '全部' },
    { key: 'unrated', label: '未评分' },
    { key: '1', label: '=1' }, { key: '2', label: '=2' },
    { key: '3', label: '=3' }, { key: '4', label: '=4' },
    { key: '5', label: '=5' }, { key: '6', label: '=6' },
    { key: '7', label: '=7' }, { key: '8', label: '=8' },
    { key: '9', label: '=9' }, { key: '10', label: '=10' },
]

export const requestIntervalLimits = { min: 300, max: 2000, fallback: 700 }
export const requestRetryLimits = { min: 2, max: 10, fallback: 5 }
export const requestIntervalKey = storagePrefix + 'request-interval'
export const requestRetryKey = storagePrefix + 'request-retries'

export const requestIntervalOptions = [
    { value: 300, label: '300ms（不推荐）' },
    { value: 500, label: '500ms' },
    { value: 700, label: '700ms（默认）' },
    { value: 1000, label: '1000ms' },
    { value: 1500, label: '1500ms' },
    { value: 2000, label: '2000ms' },
]
export const requestRetryOptions = [
    { value: 2, label: '2 次' },
    { value: 3, label: '3 次' },
    { value: 5, label: '5 次（默认）' },
    { value: 8, label: '8 次' },
    { value: 10, label: '10 次' },
]


export const sourceId = 'bangumi'
export const collectionVersionField = 'updated_at'
export const defaultCategory = 'anime'
export const defaultStatus = 'doing'
export const ratingMax = 10
export const brandName = 'Bangumi Takeout'
export const displayName = 'Bangumi'
export const collectionTimeLabel = '更新时间'
// 控制从来源网站备份是否可用，仅在带中间件的部署环境打开
export const backupEnabled = false
export const capabilities = Object.freeze({ collection: true, credentials: true, backup: true, progress: true, rank: true, episodes: true, incremental: true })

export const stageLabels = ['收藏列表', '条目', '分集', '进度', '收尾']
export const stageIndexByName = {
    '拉取收藏列表': 0,
    '拉取条目': 1,
    '拉取分集': 2,
    '拉取观看进度': 3,
    '收尾合并': 4,
    '读取静态 subject 数据': 1,
    '读取静态 episode 数据': 2,
}
export const taskStageIndex = {
    collections: 0,
    subjects: 1,
    episodes: 2,
    progress: 3,
    finalize: 4,
}

export const targetPlaceholder = '任意 Bangumi username'

export const apiBase = 'https://api.bgm.tv'
export const authBase = 'https://bgm.tv/oauth'
export const proxyUrl = `/_cross_origin?identity=${identity}&url=`
export const retryWaitMs = 5000
export const requestTimeoutMs = 30000

export const oauth = {
    app: 'Bangumi Takeout',
    clientId: 'bgm71356aa8a71822b75',
    clientSecret: '84b443fcb27f06906a7cce10eca9aa7a',
    metadataUrl: `/_cross_origin?identity=${identity}&oauth=metadata`,
}
