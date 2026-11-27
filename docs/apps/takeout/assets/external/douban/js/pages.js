import { backupEnabled } from './config.js'

const backupEntry = { key: 'backup', label: '从豆瓣备份', description: '短信登录后备份本人收藏', icon: '☁', primary: true, href: '#/backup' }
const acquisitionItems = [
    { key: 'import', label: '导入豆瓣备份', description: 'JSON 或 ZIP 文件', icon: '⬆', href: '#/import' },
    { key: 'users', label: '选择已有用户', description: '查看本机缓存', icon: '◉', href: '#/users' },
]

export const acquisition = Object.freeze(backupEnabled ? [backupEntry, ...acquisitionItems] : acquisitionItems)

export { renderAcquire } from './auth-ui.js'
