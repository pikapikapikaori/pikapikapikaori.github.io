import { categories, statusLabels } from './config.js'
import { href } from '../../../js/config.js'
import { escapeHtml } from '../../../js/dom.js'

const fieldLabels = {
    author: '作者', translator: '译者', book_subtitle: '副标题', publisher: '出版社',
    press: '出版方', pubdate: '发行日期', pages: '页数', price: '定价',
    genres: '类型', singer: '表演者', media: '介质', discs: '唱片数', isrc: 'ISRC',
}

function fieldText(value) {
    if (typeof value === 'string' || typeof value === 'number') return String(value)
    if (value && typeof value === 'object' && !Array.isArray(value)) return fieldText(value.name || value.title)
    if (Array.isArray(value)) return value.map(fieldText).filter(Boolean).join(' / ')
    return ''
}

export function render(main, item) {
    const displayName = item.name || '未命名条目'
    const category = categories.find(value => value.key === item.cat)?.label || ''
    const status = statusLabels[item.cat]?.[item.status] || ''
    const fields = item.fields || {}
    const rows = Object.entries(fieldLabels).map(([key, label]) => ({ label, value: fieldText(fields[key]) })).filter(row => row.value)
    const section = (title, text) => text ? `<section class="detail-section"><div class="detail-section-title">${escapeHtml(title)}</div><div class="detail-summary">${escapeHtml(text)}</div></section>` : ''
    main.innerHTML = `
        <a class="back-link" href="${href.index}" id="detail-back">← 返回总览</a>
        <div class="detail">
            <aside><div class="detail-cover"></div></aside>
            <div class="detail-main">
                <h1 class="detail-title">${escapeHtml(displayName)}</h1>
                <div class="detail-meta">
                    <span>${escapeHtml(category)}</span>
                    ${item.publicScore == null ? '' : `<span class="sep">·</span><span>大众评分 ${item.publicScore.toFixed(1)} / 10</span>`}
                    ${item.totalEpisodes ? `<span class="sep">·</span><span>共 ${item.totalEpisodes} 集</span>` : ''}
                </div>
                <section class="detail-section">
                    <div class="detail-section-title">我的收藏</div>
                    <div class="my-grid">
                        <div class="my-item"><div class="my-item-label">状态</div><div class="my-item-value">${escapeHtml(status)}</div></div>
                        <div class="my-item"><div class="my-item-label">我的评分</div><div class="my-item-value">${item.rate == null ? '未评分' : `<span class="stars stars-lg">${'★'.repeat(item.rate)}${'☆'.repeat(5 - item.rate)}</span><span class="dim"> ${item.rate} / 5</span>`}</div></div>
                        ${item.updatedAt ? `<div class="my-item"><div class="my-item-label">收藏时间</div><div class="my-item-value">${escapeHtml(item.updatedAt)}</div></div>` : ''}
                    </div>
                    ${item.myTags?.length ? `<div class="my-item-label">我的标签</div><div class="tag-list">${item.myTags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div>` : ''}
                    ${item.comment ? `<div class="my-item-label">我的短评</div><div class="detail-summary">${escapeHtml(item.comment)}</div>` : ''}
                </section>
                ${section('简介', item.summary)}
                ${rows.length ? `<section class="detail-section"><div class="detail-section-title">条目信息</div><div class="my-grid">${rows.map(row => `<div class="my-item"><div class="my-item-label">${escapeHtml(row.label)}</div><div class="my-item-value">${escapeHtml(row.value)}</div></div>`).join('')}</div></section>` : ''}
                ${section('资料', item.info)}
                ${section('作者简介', fieldText(fields.author_intro))}
                ${section('目录', fieldText(fields.catalog))}
                ${section('曲目', fieldText(fields.songs))}
            </div>
        </div>
    `
    return { displayName, coverUrl: item.images?.common || '' }
}

export function missingDetail() {
    return '该条目未保存详情，请导入包含详情的备份。'
}
