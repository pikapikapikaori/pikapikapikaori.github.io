const vowels = {
    a: 'अ', ā: 'आ', i: 'इ', ī: 'ई', u: 'उ', ū: 'ऊ',
    ṛ: 'ऋ', ṝ: 'ॠ', ḷ: 'ऌ', ḹ: 'ॡ',
    e: 'ए', ai: 'ऐ', o: 'ओ', au: 'औ'
}

const matras = {
    a: '', ā: 'ा', i: 'ि', ī: 'ी', u: 'ु', ū: 'ू',
    ṛ: 'ृ', ṝ: 'ॄ', ḷ: 'ॢ', ḹ: 'ॣ',
    e: 'े', ai: 'ै', o: 'ो', au: 'ौ'
}

const consonants = {
    k: 'क', kh: 'ख', g: 'ग', gh: 'घ', ṅ: 'ङ',
    c: 'च', ch: 'छ', j: 'ज', jh: 'झ', ñ: 'ञ',
    ṭ: 'ट', ṭh: 'ठ', ḍ: 'ड', ḍh: 'ढ', ṇ: 'ण',
    t: 'त', th: 'थ', d: 'द', dh: 'ध', n: 'न',
    p: 'प', ph: 'फ', b: 'ब', bh: 'भ', m: 'म',
    y: 'य', r: 'र', l: 'ल', v: 'व',
    ś: 'श', ṣ: 'ष', s: 'स', h: 'ह'
}

const signs = {
    ṃ: 'ं',
    ṁ: 'ँ',
    m̐: 'ँ',
    ḥ: 'ः',
    '\u2019': 'ऽ',
    '\'': 'ऽ'
}

const upper = {
    Ā: 'ā', Ī: 'ī', Ū: 'ū', Ṛ: 'ṛ', Ṝ: 'ṝ', Ḷ: 'ḷ', Ḹ: 'ḹ',
    Ṃ: 'ṃ', Ḥ: 'ḥ', Ś: 'ś', Ṣ: 'ṣ', Ṭ: 'ṭ', Ḍ: 'ḍ', Ṇ: 'ṇ', Ñ: 'ñ', Ṅ: 'ṅ'
}

const acuteVowels = {
    á: 'a\u0301', í: 'i\u0301', ú: 'u\u0301', é: 'e\u0301', ó: 'o\u0301'
}
const combiningAcute = '\u0301'
const udatta = '॑'

const virama = '्'
const devanagari = /[\u0900-\u097F]/

const iastKeys = [
    ...Object.keys(consonants),
    ...Object.keys(vowels),
    ...Object.keys(signs)
].sort((a, b) => b.length - a.length)

const charCache = new Map()

function readToken(text, index) {
    for (const key of iastKeys) {
        if (text.startsWith(key, index)) return key
    }
    return null
}

export const scriptRange = /[\u0900-\u097F]/

export function hasScript(text) {
    return devanagari.test(String(text ?? ''))
}

export function toScript(input) {
    let text = String(input ?? '')
    if (!text) return ''
    text = [...text].map((ch) => upper[ch] ?? acuteVowels[ch] ?? ch).join('')
    const cached = charCache.get(text)
    if (cached !== undefined) return cached

    let out = ''
    let pendingConsonant = false

    for (let i = 0; i < text.length;) {
        const token = readToken(text, i)
        if (token && consonants[token]) {
            if (pendingConsonant) out += virama
            out += consonants[token]
            pendingConsonant = true
            i += token.length
            continue
        }
        if (token && Object.prototype.hasOwnProperty.call(vowels, token)) {
            if (pendingConsonant) {
                out += matras[token]
                pendingConsonant = false
            } else {
                out += vowels[token]
            }
            i += token.length
            continue
        }
        if (text[i] === combiningAcute) {
            out += udatta
            i += 1
            continue
        }
        if (token && signs[token]) {
            if (pendingConsonant) {
                out += matras.a
                pendingConsonant = false
            }
            out += signs[token]
            i += token.length
            continue
        }
        if (pendingConsonant) {
            out += virama
            pendingConsonant = false
        }
        out += text[i]
        i += 1
    }
    if (pendingConsonant) out += virama

    out = out.replace(/ओं/g, 'ॐ')
    if (charCache.size < 5000) charCache.set(text, out)
    return out
}


const devConsonants = new Map(Object.entries(consonants).map(([roman, dev]) => [dev, roman]))
const devVowels = new Map(Object.entries(vowels).map(([roman, dev]) => [dev, roman]))
const devMatras = new Map(Object.entries(matras).map(([roman, dev]) => [dev, roman]))
const devSigns = new Map([
    ['ं', 'ṃ'], ['ँ', 'm̐'], ['ः', 'ḥ'], ['ऽ', '\''], ['ॐ', 'oṃ'],
    ['।', '|'], ['॥', '||'], ['॑', '\u0301']
])

export function toRoman(input) {
    const text = String(input ?? '')
    if (!text) return ''

    let out = ''
    for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        if (devConsonants.has(ch)) {
            out += devConsonants.get(ch)
            const next = text[i + 1]
            if (next && devMatras.has(next)) {
                out += devMatras.get(next)
                i += 1
            } else if (next === virama) {
                i += 1
            } else {
                out += 'a'
            }
            continue
        }
        if (devVowels.has(ch)) { out += devVowels.get(ch); continue }
        if (devSigns.has(ch)) { out += devSigns.get(ch); continue }
        if (devMatras.has(ch)) { out += devMatras.get(ch); continue }
        if (ch === virama) continue
        out += ch
    }
    return out
}
