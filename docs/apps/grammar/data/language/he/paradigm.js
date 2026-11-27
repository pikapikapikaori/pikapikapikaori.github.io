/**
 * 用固定符号而不是「按顺序自动编号 + 下标数字」，是因为数字夹在占位符和它的元音附标之间时，
 * 附标会挂到数字上、在 RTL 里叠成一团。
 */
export const accentModes = ['he-milra', 'he-milel']

/**
 * 词根占位符：下标 0–3 依次是第 1 / 2 / 3 / 4 个词根辅音。
 * 顺便导出第一个，供只关心「有没有占位符」的地方使用。
 */
export const rootSlots = ['־', '׳', '״', '׀']
export const rootSlot = rootSlots[0]

const finalToRegular = { 'ץ': 'צ', 'ף': 'פ', 'ן': 'נ', 'ם': 'מ', 'ך': 'כ' }
const regularToFinal = { 'צ': 'ץ', 'פ': 'ף', 'נ': 'ן', 'מ': 'ם', 'כ': 'ך' }

const meteg = '\u05BD'
const fullVowels = new Set(['\u05B4', '\u05B5', '\u05B6', '\u05B7', '\u05B8', '\u05B9', '\u05BB'])
const vav = 'ו'
const dagesh = '\u05BC'


const combiningChar = /\p{M}/u
const begadkefat = new Set(['ב', 'ג', 'ד', 'כ', 'פ', 'ת'])

export function dageshLene(text) {
    const chars = [...String(text ?? '').normalize('NFC')]
    const out = []
    for (let i = 0; i < chars.length; i += 1) {
        const ch = chars[i]
        const marks = []
        while (i + 1 < chars.length && combiningChar.test(chars[i + 1])) {
            marks.push(chars[i + 1])
            i += 1
        }
        if (out.length === 0 && begadkefat.has(ch) && !marks.includes(dagesh)) {
            marks.unshift(dagesh)
        }
        out.push(ch, ...marks)
    }
    return out.join('').normalize('NFC')
}

export function applySkeleton(root, skeleton, options = {}) {
    const letters = [...String(root ?? '').replace(/[-\u2010-\u2015\s]/g, '')]
    const chars = [...String(skeleton ?? '')]

    const leneSlots = new Set((options?.leneSlots || []).map((x) => String(x)))

    const units = []
    for (let k = 0; k < chars.length; k += 1) {
        const ch = chars[k]
        const rootIndex = rootSlots.indexOf(ch)
        if (rootIndex >= 0) {
            const rootLetter = letters[rootIndex]
            const unit = { ch: rootLetter ?? ch, marks: [], fromRoot: true }
            while (k + 1 < chars.length && combiningChar.test(chars[k + 1])) {
                unit.marks.push(chars[k + 1])
                k += 1
            }
            if (leneSlots.has(String(rootIndex + 1)) && rootLetter && !begadkefat.has(rootLetter)) {
                unit.marks = unit.marks.filter((m) => m !== dagesh)
            }
            units.push(unit)
            continue
        }
        if (combiningChar.test(ch)) {
            const prev = units[units.length - 1]
            if (prev) prev.marks.push(ch)
            continue
        }
        units.push({ ch, marks: [], fromRoot: false })
    }

    let lastLetter = -1
    units.forEach((u, index) => { if (!rootSlots.includes(u.ch)) lastLetter = index })
    units.forEach((u, index) => {
        if (index === lastLetter) {
            if (regularToFinal[u.ch]) u.ch = regularToFinal[u.ch]
        } else if (finalToRegular[u.ch]) {
            u.ch = finalToRegular[u.ch]
        }
    })

    let out = ''
    let letterIndex = 0
    for (const unit of units) {
        const isLetter = !rootSlots.includes(unit.ch)
        const hasDagesh = unit.marks.includes(dagesh)
        const addDagesh = isLetter
            && begadkefat.has(unit.ch)
            && !hasDagesh
            && letterIndex === 0
        out += unit.ch
        if (addDagesh) out += dagesh
        for (const mark of unit.marks) out += mark
        if (isLetter) letterIndex += 1
    }
    return out.normalize('NFC')
}

export function toSkeleton(form, root) {
    const letters = [...String(root ?? '').replace(/[-\u2010-\u2015\s]/g, '')]
        .map((ch) => finalToRegular[ch] || ch)
    const chars = [...String(form ?? '').normalize('NFC')]
    let from = 0
    letters.forEach((letter, k) => {
        const at = chars.findIndex((ch, i) => i >= from && (finalToRegular[ch] || ch) === letter)
        if (at < 0) return
        chars[at] = rootSlots[k] ?? rootSlot
        from = at + 1
    })
    return chars.join('').normalize('NFC')
}

export function skeletonKey(skeleton) {
    return String(skeleton ?? '').normalize('NFC')
        .split(dagesh).join('')
}

function vowelPositions(text) {
    const chars = [...String(text ?? '').normalize('NFC')]
    const out = []
    for (let i = 0; i < chars.length; i += 1) {
        const ch = chars[i]
        if (fullVowels.has(ch)) {
            out.push(i)
            continue
        }
        if (ch === vav) {
            const next = chars[i + 1]
            if (next === dagesh) out.push(i + 1)
        }
    }
    return { chars, positions: out }
}

export function accent(text, mode) {
    const src = String(text ?? '').normalize('NFC')
    if (!src || mode === 'none' || !mode) return src
    if (mode !== 'he-milra' && mode !== 'he-milel') return src
    if (src.includes(meteg)) return src

    const { chars, positions } = vowelPositions(src)
    if (!positions.length) return src

    const index = mode === 'he-milel'
        ? (positions.length >= 2 ? positions[positions.length - 2] : positions[0])
        : positions[positions.length - 1]

    chars.splice(index + 1, 0, meteg)
    return chars.join('').normalize('NFC')
}

export function realize(root, skeleton, options = {}) {
    return accent(dageshLene(applySkeleton(root, skeleton, options)), options.mode)
}
