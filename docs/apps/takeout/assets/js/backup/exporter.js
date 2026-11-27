import { storageFor } from '../storage.js'
import { getExternal } from '../external.js'
import { getCurrentSourceId } from '../source-context.js'

function makeFilename(username, sourceId) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return `takeout_${sourceId}_${username}_${stamp}.json`
}

export async function exportUserData(username, sourceId = getCurrentSourceId()) {
    const name = String(username || '').trim()
    if (!name) throw new Error('缺少导出用户名')

    const { meta: record, items: records } = await storageFor(sourceId).readUserExport(name)
    if (!record || record.stagingOnly || (!records.length && !getExternal(sourceId).config.capabilities.emptyCollections)) throw new Error(`本地没有 ${name} 的数据`)

    const user = record?.user || { username: name }
    const generatedAt = record?.generated_at || 0
    return {
        user,
        generatedAt,
        count: records.length,
        filename: makeFilename(name, sourceId),
        blob: getExternal(sourceId).buildBlob(user, generatedAt, records),
    }
}

export function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
}
