export const acquisition = Object.freeze([
    { key: 'backup', label: '从豆瓣备份', description: '短信登录后备份本人收藏', icon: '☁', primary: true, href: '#/backup' },
    { key: 'import', label: '导入豆瓣备份', description: 'JSON 或 ZIP 文件', icon: '⬆', href: '#/import' },
    { key: 'users', label: '选择已有用户', description: '查看本机缓存', icon: '◉', href: '#/users' },
])

export const aboutDescription = '查看豆瓣影视、图书与音乐收藏。数据保存在浏览器本地。'
export const aboutSections = []
export const aboutRequestLimits = ''

export { renderAcquire } from './auth-ui.js'
