import { requestTimeoutMs } from './config.js'

export const acquisition = Object.freeze([
    { key: 'backup', label: '从 Bangumi 备份', description: '授权后拉取收藏', icon: '☁', primary: true, href: '#/backup' },
    { key: 'import', label: '导入数据', description: 'JSON 或 ZIP 文件', icon: '⬆', href: '#/import' },
    { key: 'users', label: '选择已有用户', description: '查看本机缓存', icon: '◉', href: '#/users' },
])

export const aboutDescription = '纯静态页面，用来查看 Bangumi 收藏。数据只保存在浏览器本地，不上传服务器。'
export const aboutSections = [{
    title: '备份耗时',
    paragraphs: ['按约 1500 条收藏、请求间隔 700ms、每条平均 9 次 API 调用估算，未命中本地缓存时：'],
    items: [
        '首次备份：约 2–3 小时；命中大部分 BGM 数据后可缩短到十几分钟。',
        '再次备份：通常几秒到几分钟。',
        '期间可随时停止并从断点继续。',
    ],
}]
export const aboutRequestLimits = `接口有速率限制，默认请求间隔 700ms，失败会按设置重试；单次请求 ${Math.round(requestTimeoutMs / 1000)} 秒超时。`

export async function renderAcquire({ isCurrent = () => true } = {}) {
    const { renderBackup, setNotice, setPreferredAuth } = await import('../../../js/ui/backup.js')
    const { takeAuthorizationResult } = await import('./auth.js')
    if (!isCurrent()) return
    const result = takeAuthorizationResult()
    if (result?.error) setNotice(result.error)
    else if (result) {
        setPreferredAuth(result.username)
        setNotice('已授权 ' + result.username)
    }
    await renderBackup()
}
