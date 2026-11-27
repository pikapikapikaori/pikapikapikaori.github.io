import { loadExternal } from '../external.js'
import { sourceContext, isCurrentContext } from '../source-context.js'

export async function renderBackupPage({ isCurrent = () => true } = {}) {
    const context = sourceContext()
    const external = await loadExternal({ sourceId: context.sourceId })
    if (!isCurrentContext(context) || !isCurrent()) return
    await external.pages.renderAcquire({ isCurrent: () => isCurrentContext(context) && isCurrent() })
}
