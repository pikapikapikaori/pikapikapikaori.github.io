import { categories, statusLabels, commonStatusLabels } from './config.js'
import { renderTextSection, renderFields } from '../../../js/ui/detail-view.js'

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

function displayText(text) {
    return text.split('\n').map(line => line.trim()).join('\n')
}

export function describe(item) {
    const displayName = item.name || '未命名条目'
    const category = categories.find(value => value.key === item.cat)?.label || ''
    const status = statusLabels[item.cat]?.[item.status] || commonStatusLabels[item.status] || ''
    const fields = item.fields || {}
    const rows = Object.entries(fieldLabels).map(([key, label]) => ({ label, value: fieldText(fields[key]) })).filter(row => row.value)
    return {
        displayName, coverUrl: item.images?.common || '', subtitle: '',
        meta: [category, item.publicScore == null ? '' : '大众评分 ' + item.publicScore.toFixed(1) + ' / 10', item.totalEpisodes ? '共 ' + item.totalEpisodes + ' 集' : ''].filter(Boolean),
        status, rating: { value: item.rate, max: 5 },
        fields: item.updatedAt ? [{ label: '收藏时间', value: item.updatedAt }] : [],
        tags: item.myTags, comment: item.comment, commentLabel: '我的短评', summary: displayText(item.summary),
        sections: [
            rows.length ? renderFields('条目信息', rows) : '',
            renderTextSection('资料', displayText(item.info)),
            renderTextSection('作者简介', fieldText(fields.author_intro)),
            renderTextSection('目录', fieldText(fields.catalog)),
            renderTextSection('曲目', fieldText(fields.songs)),
        ].join(''),
    }
}
