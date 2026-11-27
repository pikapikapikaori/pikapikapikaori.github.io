const acute = '\u0301'
const grave = '\u0300'
const circ = '\u0302'
const dia = '\u0308'
const cedilla = '\u0327'

export default {
    name: '法语',
    placeholderBase: 'a',
    cased: true,
    samples: { [cedilla]: 'c', [dia]: 'i' },
    marks: [
        {
            key: 'accent',
            label: '音符',
            row: 0,
            items: [
                { c: acute, label: 'é' }, { c: grave, label: 'è à ù' },
                { c: circ, label: 'ê â î ô û' }, { c: dia, label: 'ë ï ü' }
            ]
        },
        { key: 'cedilla', label: '软音符', row: 0, items: [{ c: cedilla, label: 'ç' }] }
    ],
    applies: (base, group) => {
        const b = String(base || '').normalize('NFD')[0]?.toLowerCase() || ''
        if (group === 'accent') return 'aeiou'.includes(b)
        if (group === 'cedilla') return b === 'c'
        return true
    },
    keyboard: null
}
