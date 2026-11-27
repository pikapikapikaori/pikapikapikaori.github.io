const long = '\u0304'
const short = '\u0306'
const vowels = 'aeiouy'

export default {
    name: '拉丁语',
    placeholderBase: 'a',
    cased: true,
    marks: [
        { key: 'length', label: '音长', row: 0, items: [{ c: long, label: '长音' }, { c: short, label: '短音' }] }
    ],
    applies: (base, group) => group === 'length' && vowels.includes(String(base || '').normalize('NFD')[0]?.toLowerCase() || ''),
    keyboard: null,
}
