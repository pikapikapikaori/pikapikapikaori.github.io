import { state } from '../app.js'
import { storageFor } from '../storage.js'
import { getExternal } from '../external.js'
import { sourceContext, isCurrentContext } from '../source-context.js'
import {
    href,
} from '../config.js'
import { escapeHtml } from '../dom.js'
import { renderDetailContent } from './detail-view.js'

export async function renderDetail(id, { category, goBack, isCurrent } = {}) {
    const context = sourceContext(state.data?.user?.username)
    const external = getExternal(context.sourceId)
    const storage = storageFor(context.sourceId)
    const { items } = storage
    const main = document.getElementById('main')
    if (!state.data) {
        renderEmpty(main, '尚无本地数据，请先备份或导入。', goBack)
        return null
    }
    if (!external.model.isValidSubjectId(id)) {
        renderEmpty(main, '条目编号无效。', goBack)
        return null
    }

    const username = state.data.user.username
    const listed = state.data.items.find(it => it.id === id && (!category || it.cat === category))
    if (!listed) {
        renderEmpty(main, '未找到该条目。', goBack)
        return null
    }

    const stale = () => !isCurrentContext(context) || main.dataset.route !== 'detail'
        || (isCurrent && !isCurrent())
        || state.data?.user?.username !== username
    const { record, hasDetail } = await items.getWithDetail(username, id, listed.cat)
    if (stale()) return null

    if (!record) {
        renderEmpty(main, '未找到该条目。', goBack)
        return null
    }
    if (!hasDetail) {
        const message = await external.detail.missingDetail(storage, username, id, listed.cat)
        if (stale()) return null
        renderEmpty(main, message, goBack)
        return listed.nameCn || listed.name
    }
    const item = external.model.toDetailItem(record)
    if (!item) {
        renderEmpty(main, '未找到该条目。', goBack)
        return null
    }

    const view = external.detail.describe(item)
    const { displayName, coverUrl } = view
    main.innerHTML = renderDetailContent(view)
    external.detail.bind?.(main)

    paintCover(main, coverUrl)
    bindBack(main, goBack)
    return displayName
}

function renderEmpty(main, message, goBack) {
    main.innerHTML = `
        <a class="back-link" href="${href.index}" id="detail-back">← 返回总览</a>
        <div class="empty">${escapeHtml(message)}</div>
    `
    bindBack(main, goBack)
}

function bindBack(main, goBack) {
    const back = main.querySelector('#detail-back')
    if (!back || !goBack) return
    back.addEventListener('click', event => {
        event.preventDefault()
        goBack()
    })
}

function paintCover(main, url) {
    if (!url) return
    const host = main.querySelector('.detail-cover')
    if (!host) return
    const img = document.createElement('img')
    img.alt = ''
    img.src = String(url)
    host.appendChild(img)
}
