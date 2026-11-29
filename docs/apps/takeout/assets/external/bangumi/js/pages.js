import { backupEnabled } from './config.js'

const backupEntry = { key: 'backup', label: '从 Bangumi 备份', description: '授权后拉取收藏', icon: '☁', primary: true, href: '#/backup' }
const acquisitionItems = [
    { key: 'import', label: '导入数据', description: 'JSON 或 ZIP 文件', icon: '⬆', href: '#/import' },
    { key: 'users', label: '选择已有用户', description: '查看本机缓存', icon: '◉', href: '#/users' },
]

export const acquisition = Object.freeze(backupEnabled ? [backupEntry, ...acquisitionItems] : acquisitionItems)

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
