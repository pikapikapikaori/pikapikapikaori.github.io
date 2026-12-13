import { storageFor } from '../../../js/storage.js'
import { stageLabels, categories, statusLabels } from './config.js'
import { allScopes } from './backup.js'
import { detailComplete } from './records.js'

export { createAccount } from './auth-ui.js'
export const settingKey = key => key
export const runOptions = () => ({ scope: allScopes })
export const completionNotice = '三类九组收藏及详情备份完成。'
export const stoppedNotice = '已停止，旧备份保持不变。'
export const taskAccount = (task, account) => account.username || '—'
export const taskCount = task => task.progress.done + ' / ' + task.progress.total + (task.incomplete && task.stage === 'collections' ? ' 组' : ' 条')

export function stageProgress(label, total, group, previous) {
    return { index: label === '完成' ? stageLabels.length : stageLabels.indexOf(label), label, total, group,
        done: label === previous.label && total === previous.total ? previous.done : 0 }
}

export async function restoreTask(task) {
    if (!task) return { index: -1, label: '就绪', done: 0, total: null }
    if (!task.incomplete) return { index: stageLabels.length, label: '完成', ...task.progress }
    const data = await storageFor('douban').stagedBackup.load(task.username, task.task_id)
    const position = task.scope.findIndex(key => !data.groups.find(group => group.key === key)?.complete)
    if (position !== -1) {
        const key = task.scope[position]
        const saved = data.groups.find(group => group.key === key)
        const [category, status] = key.split(':')
        task.stage = 'collections'
        task.progress = { done: data.groups.filter(group => group.complete).length, total: task.scope.length }
        return { index: 1, label: stageLabels[1], done: saved?.start ?? 0, total: saved?.total ?? null,
            group: { step: position + 1, steps: task.scope.length, name: categories.find(item => item.key === category).label + ' ' + statusLabels[category][status] } }
    }
    task.stage = 'details'
    task.progress = { done: data.records.filter(detailComplete).length, total: data.records.length }
    return { index: 2, label: stageLabels[2], ...task.progress }
}
