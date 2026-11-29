import { getExternal } from './external.js'

// 备份入口随来源配置关闭；静态环境直接访问 #/backup 时须在渲染前回首页，故集中在此判断
export function backupBlocked() {
    return !getExternal().config.backupEnabled
}
