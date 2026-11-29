import { normalizeUser } from './media.js'
import { isValidOwner } from './model.js'

export function buildBlob(user, generatedAt, records) {
    if (!isValidOwner(user?.username)) throw new Error('豆瓣账号编号无效')
    const entries = records.map(record => {
        const { subject_id, owner, sourceId, ...out } = record
        return out
    })
    return new Blob([JSON.stringify({
        format: 'douban-takeout-v1', meta: { sourceId: 'douban' },
        accountId: user.username, user: normalizeUser(user, user.username), createdAt: generatedAt, entries,
    })], { type: 'application/json' })
}
