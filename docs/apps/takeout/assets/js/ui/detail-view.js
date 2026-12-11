import { href } from '../config.js'
import { escapeHtml } from '../dom.js'

function fieldHtml(label, value) {
    return `<div class="my-item"><div class="my-item-label">${escapeHtml(label)}</div><div class="my-item-value">${value}</div></div>`
}

export function renderFields(title, fields) {
    return `<section class="detail-section"><div class="detail-section-title">${escapeHtml(title)}</div><div class="my-grid">${fields.map(field => fieldHtml(field.label, escapeHtml(field.value))).join('')}</div></section>`
}

export function renderTextSection(title, text) {
    return text ? `<section class="detail-section"><div class="detail-section-title">${escapeHtml(title)}</div><div class="detail-summary">${escapeHtml(text)}</div></section>` : ''
}

function renderRating({ value, max }) {
    if (value == null) return '未评分'
    const stars = Array.from({ length: max }, (_, index) => `<span class="star ${index < value ? '' : 'is-empty'}">★</span>`).join('')
    return `<span class="stars stars-lg">${stars}</span>${value > 0 ? `<span class="dim"> ${value} / ${max}</span>` : ''}`
}

export function renderDetailContent(view) {
    return `<a class="back-link" href="${href.index}" id="detail-back">← 返回总览</a>
        <div class="detail"><aside><div class="detail-cover"></div></aside><div class="detail-main">
            <h1 class="detail-title">${escapeHtml(view.displayName)}</h1>
            ${view.subtitle ? `<div class="detail-subtitle">${escapeHtml(view.subtitle)}</div>` : ''}
            <div class="detail-meta">${view.meta.map(value => `<span>${escapeHtml(value)}</span>`).join('<span class="sep">·</span>')}</div>
            <section class="detail-section"><div class="detail-section-title">我的收藏</div><div class="my-grid">
                ${fieldHtml('状态', escapeHtml(view.status))}${fieldHtml('我的评分', renderRating(view.rating))}
                ${view.fields.map(field => fieldHtml(field.label, escapeHtml(field.value))).join('')}
            </div>
            ${view.tags?.length ? `<div class="detail-note"><div class="my-item-label">我的标签</div><div class="tag-list">${view.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div></div>` : ''}
            ${view.comment ? `<div class="detail-note"><div class="my-item-label">${escapeHtml(view.commentLabel)}</div><div class="detail-summary">${escapeHtml(view.comment)}</div></div>` : ''}
            </section>${renderTextSection('简介', view.summary)}${view.sections}
        </div></div>`
}
