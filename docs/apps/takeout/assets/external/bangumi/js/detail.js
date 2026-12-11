import { categories, statusLabels } from './config.js'
import { escapeHtml } from '../../../js/dom.js'

export function describe(item) {
    const displayName = item.nameCn || item.name
    const catLabel = categories.find(c => c.key === item.cat)?.label || item.cat
    const statusLabel = item.status === 'onhold' ? '搁置'
        : item.status === 'dropped' ? '抛弃'
            : statusLabels[item.cat]?.[item.status] || item.status
    const eps = toNumber(item.eps)
    const volumes = toNumber(item.volumes)
    const volStatus = toNumber(item.volStatus)
    const watchedEps = toNumber(item.epStatus) || toNumber(item.watchedCount)
    const rate = toNumber(item.rate)
    const rank = toNumber(item.rank)
    const score = item.publicScore == null ? null : toNumber(item.publicScore, null)
    const coverUrl = item.images?.large || item.images?.common || ''
    const progressText = !item.progressFetched ? '未取得'
        : !item.hasWatchRecords ? '未观看'
            : watchedEps > 0 ? `${watchedEps}${eps ? ' / ' + eps : ''} 集`
                : `${volStatus}${volumes ? ' / ' + volumes : ''} 卷`

    return {
        displayName, coverUrl, subtitle: item.nameCn && item.name !== item.nameCn ? item.name : '',
        meta: [catLabel, item.date, eps ? eps + ' 集' : '', score != null ? '大众评分 ' + score.toFixed(1) : '', rank ? 'Rank #' + rank : ''].filter(Boolean),
        status: statusLabel, rating: { value: rate, max: 10 },
        fields: [
            { label: '进度', value: progressText },
            ...(item.progressFetched && watchedEps > 0 && volStatus ? [{ label: '卷进度', value: volStatus + (volumes ? ' / ' + volumes : '') + ' 卷' }] : []),
            { label: '最后更新', value: (item.updatedAt || '').slice(0, 10) },
        ],
        tags: item.myTags, comment: item.comment, commentLabel: '我的评论', summary: item.summary || '暂无简介',
        sections: [
            item.scoreDetails ? renderScoreHistogram(item.scoreDetails) : '',
            item.favorite ? renderFavorite(item.favorite) : '',
            item.episodes?.length ? renderEpisodes(item.episodes, item.progressFetched) : '',
            item.subjectTags?.length ? renderSubjectTags(item.subjectTags) : '',
            item.infobox ? renderInfobox(item.infobox) : '',
        ].join(''),
    }
}

function renderScoreHistogram(details) {
    const keys = ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1']
    const counts = keys.map(k => toNumber(details?.[k]))
    const max = Math.max(...counts)
    if (!max) return ''
    return `
        <section class="detail-section">
            <div class="detail-section-title">评分分布</div>
            ${keys.map((k, index) => {
                const count = counts[index]
                const pct = max ? (count / max) * 100 : 0
                return `<div class="score-bar">
                <span class="score-bar-label">${k}</span>
                <span class="score-bar-fill"><span style="width:${pct}%"></span></span>
                <span class="score-bar-count">${count}</span>
                </div>`
            }).join('')}
        </section>
    `
}

function renderFavorite(f) {
    const labels = {
        doing: '在看 / 读 / 玩 / 听',
        done: '已看 / 读 / 玩 / 听',
        wish: '想看 / 读 / 玩 / 听',
        on_hold: '搁置',
        dropped: '抛弃',
    }
    return `
        <section class="detail-section">
            <div class="detail-section-title">大众收藏分布</div>
            <div class="my-grid">
                ${['doing', 'done', 'wish', 'on_hold', 'dropped'].map(k => `
                <div class="my-item">
                    <div class="my-item-label">${labels[k]}</div>
                    <div class="my-item-value">${toNumber(f[k])}</div>
                </div>
                `).join('')}
            </div>
        </section>
    `
}

function renderEpisodes(eps, progressFetched) {
    return `
        <section class="detail-section">
            <div class="detail-section-title">分集 · 共 ${eps.length} 集${progressFetched ? '' : ' · 进度未取得'}</div>
            <ul class="ep-list">
                ${eps.map((ep, index) => {
                    const epNo = ep.ep == null ? index + 1 : toNumber(ep.ep, index + 1)
                    return `
                <li class="ep-item">
                    <div class="ep-no">${epNo}</div>
                    <div class="ep-body">
                    <div class="ep-title">
                        ${escapeHtml(ep.name || '（未命名）')}
                        ${ep.watched ? '<span class="ep-watched">✓ 已看</span>' : ''}
                    </div>
                    ${ep.nameCn ? `<div class="ep-title-cn">${escapeHtml(ep.nameCn)}</div>` : ''}
                    <div class="ep-date">${escapeHtml(ep.airdate || '')}${ep.duration ? ' · ' + escapeHtml(ep.duration) : ''}</div>
                    ${ep.desc ? `<div class="ep-desc">${escapeHtml(ep.desc)}</div>` : ''}
                    </div>
                    <div>${ep.desc ? '<button type="button" class="ep-toggle icon-btn" title="展开/收起">▾</button>' : ''}</div>
                </li>
                `
                }).join('')}
            </ul>
        </section>
    `
}

export function bind(root) {
    root.querySelectorAll('.ep-item').forEach(li => {
        const btn = li.querySelector('.ep-toggle')
        if (!btn) return
        btn.addEventListener('click', () => {
            const on = li.classList.toggle('is-expanded')
            btn.textContent = on ? '▴' : '▾'
        })
    })
}

function renderSubjectTags(tags) {
    return `
        <section class="detail-section">
            <div class="detail-section-title">作品标签</div>
            <div class="tag-list">
                ${tags.slice(0, 60).map(t => {
                    const count = t?.count == null ? null : toNumber(t.count, null)
                    return `
                <span class="tag">${escapeHtml(t?.name)}${count != null ? ` <span class="faint">${count}</span>` : ''}</span>
                `
                }).join('')}
            </div>
        </section>
    `
}

function renderInfobox(text) {
    return `
        <section class="detail-section">
            <details class="info-details">
                <summary>原始 infobox</summary>
                <pre>${escapeHtml(text)}</pre>
            </details>
        </section>
    `
}

function toNumber(value, fallback = 0) {
    const n = Number(value)
    return Number.isFinite(n) ? n : fallback
}

export async function missingDetail(storage, username, id, category) {
    try {
        await storage.items.invalidateDetail(username, id, category)
        return '详情数据未取得，下次备份时补全。'
    } catch {
        return '详情数据未取得，下次备份时补全；清除进度有效期失败，下次备份可能仍跳过该条目。'
    }
}
