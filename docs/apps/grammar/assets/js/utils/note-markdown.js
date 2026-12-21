import { h, htmlFragment, labelAttrs } from './dom.js'
import { annotateBdi } from './bdi.js'
import { checkMarkIcon } from '../components/icons.js'
import { splitRow } from './markdown.js'

const headingRe = /^(#{1,6})\s+(.*)$/
const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/
const checkRe = /^[-*+]\s+\[([ xX])\]\s*(.*)$/
const bulletRe = /^[-*+]\s+(.*)$/
const numberedRe = /^\d{1,3}[.)]\s+(.*)$/
const quoteRe = /^>\s?(.*)$/
const imageOnly = /^!\[([^\]]*)\]\(([^)\s]+)\)$/
const detailsLine = /^<(details|summary)\b/i

const pipeStart = /^\s*\|/
const tableSep = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/

export const indentWidth = 2

export function leadingIndent(source) {
    const m = /^[ \t]*/.exec(String(source ?? ''))
    return m ? m[0] : ''
}

export function indentLevel(source) {
    return Math.floor(leadingIndent(source).replace(/\t/g, '  ').length / indentWidth)
}

export function lineInfo(source) {
    const raw = String(source ?? '')
    const level = indentLevel(raw)
    const text = raw.slice(leadingIndent(raw).length).trim()
    if (checkRe.test(text)) return { kind: 'todo', level }
    if (bulletRe.test(text)) return { kind: 'ul', level }
    if (numberedRe.test(text)) return { kind: 'ol', level }
    return { kind: 'none', level }
}

function isPipeLine(source) {
    return pipeStart.test(String(source ?? ''))
}

function isTableSeparator(source) {
    const text = String(source ?? '').trim()
    return text.startsWith('|') && tableSep.test(text)
}

export function isTableBlock(source) {
    const rows = tableLines(source)
    return rows.length >= 3
        && rows.every((row) => isPipeLine(row.text))
        && isTableSeparator(rows[1].text)
}

function tableLines(source) {
    const parts = String(source ?? '').replace(/\r\n?/g, '\n').split('\n')
    const rows = []
    let offset = 0
    for (const text of parts) {
        if (text.trim()) rows.push({ text, offset })
        offset += text.length + 1
    }
    return rows
}

export function isQuoteLine(source) {
    const first = String(source ?? '').split('\n', 1)[0].replace(/^[ \t]+/, '')
    return quoteRe.test(first)
}

function safeUrl(raw) {
    const url = String(raw ?? '').trim()
    if (!url) return null
    if (/^https?:\/\//i.test(url)) return url
    if (/^data:image\//i.test(url)) return url
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return null
    if (/^[\\/]{2}/.test(url)) return null
    return url
}

const inlineSource = [
    '(<bdi[^>]*>[^<]*<\\/bdi>)',
    '(<kbd>[^<]*<\\/kbd>)',
    '(<u>[^<]*<\\/u>)',
    '(<s>[^<]*<\\/s>)',
    '(<del>[^<]*<\\/del>)',
    '(<ins>[^<]*<\\/ins>)',
    '(<mark>[^<]*<\\/mark>)',
    '(<br\\s*\\/?>)',
    '(`[^`\\n]+`)',
    '(!\\[[^\\]\\n]*\\]\\([^)\\s]+\\))',
    '(\\[[^\\]\\n]+\\]\\([^)\\s]+\\))',
    '(\\*\\*[^*\\n]+\\*\\*)',
    '(~~[^~\\n]+~~)',
    '(\\*[^*\\n]+\\*)',
    '((?<![\\p{L}\\p{N}])_[^_\\n]+_(?![\\p{L}\\p{N}]))'
].join('|')

export function renderNoteLine(source, { lang = null, placeholder = '', marker = null } = {}) {
    const raw = String(source ?? '')
    const level = indentLevel(raw)
    const text = raw.slice(leadingIndent(raw).length).trim()

    const el = (!text && !marker)
        ? blankLine(placeholder)
        : buildLine(text, level, marker)

    annotateBdi(el, lang)
    return el
}

function blankLine(placeholder) {
    const blank = h('div', { class: 'note-line note-line--blank' })
    if (placeholder) blank.appendChild(h('span', { class: 'note-line__hint' }, placeholder))
    return blank
}

function buildLine(text, level, marker) {
    if (!text) return h('div', { class: 'note-line note-line--blank' })

    if (rule.test(text)) return h('hr', { class: 'note-line note-rule' })

    const heading = headingRe.exec(text)
    if (heading) {
        const size = Math.min(6, heading[1].length)
        return h(`h${size}`, {
            class: 'note-line note-h',
            dataset: { level: String(size) }
        }, ...inline(heading[2]))
    }

    if (detailsLine.test(text)) {
        return h('div', { class: 'note-line note-details' }, htmlFragment(text))
    }

    const image = imageOnly.exec(text)
    if (image) {
        const src = safeUrl(image[2])
        if (src) {
            return h('figure', { class: 'note-line note-figure' },
                noteImage(src, image[1]),
                image[1] ? h('figcaption', {}, ...inline(image[1])) : null
            )
        }
    }

    const check = checkRe.exec(text)
    if (check) {
        const done = check[1] !== ' '
        return itemNode('todo', level, null, check[2], { done })
    }

    const quote = quoteRe.exec(text)
    if (quote) return h('blockquote', { class: 'note-line note-quote' }, ...inline(quote[1]))

    const bullet = bulletRe.exec(text)
    if (bullet) return itemNode('ul', level, marker ? marker.label : '•', bullet[1])

    const numbered = numberedRe.exec(text)
    if (numbered) {
        const label = marker ? marker.label : '1.'
        return itemNode('ol', level, label, numbered[1])
    }

    return h('p', { class: 'note-line note-p' }, ...inline(text))
}

function itemNode(kind, level, label, content, { done = false } = {}) {
    const el = h('div', {
        class: `note-line note-item note-item--${kind}`,
        dataset: { level: String(level) },
        style: level ? { paddingLeft: `${level * 1.6}em` } : null
    })

    if (kind === 'todo') {
        el.dataset.done = done ? 'true' : 'false'
        el.append(
            h('button', {
                class: 'note-check',
                type: 'button',
                role: 'checkbox',
                'aria-checked': done ? 'true' : 'false',
                ...labelAttrs(content.trim() || '待办')
            }, done ? checkMarkIcon() : null),
            h('span', { class: 'note-item__text' }, ...inline(content))
        )
        return el
    }

    el.append(
        h('span', { class: 'note-item__mark' }, label),
        h('span', { class: 'note-item__text' }, ...inline(content))
    )
    return el
}

export function renderNoteQuote(source) {
    const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n')
    return lines.map((line, i) => {
        const text = line.replace(/^[ \t]*>\s?/, '')
        return i < lines.length - 1 ? text.replace(/\\\s*$/, '') : text
    }).join('\n')
}

export function renderNoteTable(source, { lang = null } = {}) {
    const rows = tableLines(source)
    const header = splitRow(rows[0] ? rows[0].text : '')
    const aligns = splitRow(rows[1] ? rows[1].text : '').map((cell) => {
        const left = cell.startsWith(':')
        const right = cell.endsWith(':')
        if (left && right) return 'center'
        if (right) return 'right'
        if (left) return 'left'
        return null
    })

    const table = h('table', { class: 'note-table doc-table' })
    const headRow = h('tr', { dataset: { offset: String(rows[0] ? rows[0].offset : 0) } })
    header.forEach((cell, i) => {
        headRow.appendChild(h('th', { class: alignClass(aligns[i]) }, ...inline(cell)))
    })
    table.appendChild(h('thead', {}, headRow))

    const tbody = h('tbody')
    for (let i = 2; i < rows.length; i++) {
        const cells = splitRow(rows[i].text)
        const tr = h('tr', { dataset: { offset: String(rows[i].offset) } })
        header.forEach((_, c) => {
            tr.appendChild(h('td', { class: alignClass(aligns[c]) }, ...inline(cells[c] ?? '')))
        })
        tbody.appendChild(tr)
    }
    table.appendChild(tbody)

    const wrap = h('div', { class: 'doc-table-wrap' }, table)
    annotateBdi(wrap, lang)
    return wrap
}

function alignClass(align) {
    return align && align !== 'left' ? `doc-cell--${align}` : null
}

function inline(text) {
    const out = []
    const source = String(text ?? '')
    const re = new RegExp(inlineSource, 'gu')
    let last = 0
    for (;;) {
        const m = re.exec(source)
        if (!m) break
        if (m.index > last) out.push(source.slice(last, m.index))
        out.push(tokenNode(m[0]))
        last = m.index + m[0].length
    }
    if (last < source.length) out.push(source.slice(last))
    return out
}

function tokenNode(token) {
    if (token.startsWith('<bdi')) return bdiNode(token)
    if (token.startsWith('<kbd>')) return h('kbd', { text: token.slice(5, -6) })
    if (token.startsWith('<u>')) return h('u', {}, ...inline(token.slice(3, -4)))
    if (token.startsWith('<s>')) return h('s', {}, ...inline(token.slice(3, -4)))
    if (token.startsWith('<del>')) return h('del', {}, ...inline(token.slice(5, -6)))
    if (token.startsWith('<ins>')) return h('ins', {}, ...inline(token.slice(5, -6)))
    if (token.startsWith('<mark>')) return h('mark', {}, ...inline(token.slice(6, -7)))
    if (/^<br/i.test(token)) return h('br')
    if (token.startsWith('`')) return h('code', { class: 'note-code' }, token.slice(1, -1))
    if (token.startsWith('![')) return imageNode(token)
    if (token.startsWith('[')) return linkNode(token)
    if (token.startsWith('**')) return h('strong', {}, ...inline(token.slice(2, -2)))
    if (token.startsWith('~~')) return h('s', {}, ...inline(token.slice(2, -2)))
    if (token.startsWith('*') || token.startsWith('_')) {
        return h('em', {}, ...inline(token.slice(1, -1)))
    }
    return document.createTextNode(token)
}

function bdiNode(token) {
    const m = /^<bdi([^>]*)>([\s\S]*)<\/bdi>$/u.exec(token)
    if (!m) return document.createTextNode(token)
    const lang = (/lang="([^"]*)"/.exec(m[1]) || [])[1] || undefined
    const dir = (/dir="([^"]*)"/.exec(m[1]) || [])[1] || undefined
    return h('bdi', { lang, dir }, m[2])
}

function noteImage(src, description, className) {
    const alt = description.trim() || '笔记插图'
    return h('img', { class: className, src, alt, ...labelAttrs(alt), loading: 'lazy' })
}

function imageNode(token) {
    const m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(token)
    const src = m && safeUrl(m[2])
    if (!src) return document.createTextNode(token)
    return noteImage(src, m[1], 'note-img')
}

function linkNode(token) {
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
    if (!m) return document.createTextNode(token)
    const label = inline(m[1])
    const href = m[2]
    if (/^https?:/i.test(href) || /^mailto:/i.test(href)) {
        return h('a', { class: 'note-link', href, target: '_blank', rel: 'noopener noreferrer' }, ...label)
    }
    if (href.startsWith('#') || href.startsWith('.')) {
        return h('a', { class: 'note-link', href }, ...label)
    }
    return h('span', { class: 'note-link note-link--plain' }, ...label)
}
