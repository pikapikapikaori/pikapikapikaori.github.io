import { renderDetail } from '../ui/detail.js'
import { getExternal } from '../external.js'
import { getCurrentSourceId } from '../source-context.js'
import { state } from '../app.js'

export async function renderDetailPage({ params, goBack, setTitle, isCurrent } = {}) {
    if (params?.get('sourceId') && params.get('sourceId') !== getCurrentSourceId()) throw new Error('条目来源与当前来源不符')
    if (params?.get('username') && params.get('username') !== state.data?.user?.username) throw new Error('条目账号与当前账号不符')
    const id = getExternal().model.parseSubjectId(params?.get('id'))
    const name = await renderDetail(id, { category: params?.get('category'), goBack, isCurrent })
    if (name) setTitle?.(name)
}
