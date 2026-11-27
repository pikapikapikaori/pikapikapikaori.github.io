const consonants = [
    ['sh', 'ש'], ['kh', 'ח'], ['ts', 'צ'], ['th', 'ת'],
    ['b', 'ב'], ['g', 'ג'], ['d', 'ד'], ['h', 'ה'], ['v', 'ו'], ['w', 'ו'],
    ['z', 'ז'], ['t', 'ט'], ['y', 'י'], ['k', 'כ'], ['l', 'ל'], ['m', 'מ'],
    ['n', 'נ'], ['s', 'ס'], ['p', 'פ'], ['q', 'ק'], ['r', 'ר'], ['`', 'ע']
]

const vowels = {
    a: '\u05B7', e: '\u05B6', i: '\u05B4', o: '\u05B9', u: '\u05BB', '\u0259': '\u05B0'
}

const final = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' }

const hebrew = /[\u0590-\u05FF\uFB1D-\uFB4F]/

const toRomanConsonant = {
    'ב': 'b', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'kh',
    'ט': 't', 'י': 'y', 'כ': 'k', 'ך': 'k', 'ל': 'l', 'מ': 'm', 'ם': 'm',
    'נ': 'n', 'ן': 'n', 'ס': 's', 'ע': '`', 'פ': 'p', 'ף': 'p', 'צ': 'ts',
    'ץ': 'ts', 'ק': 'q', 'ר': 'r', 'ש': 'sh', 'ת': 'th'
}

const toRomanVowel = {
    '\u05B0': '\u0259', '\u05B4': 'i', '\u05B5': 'e', '\u05B6': 'e',
    '\u05B7': 'a', '\u05B8': 'a', '\u05B9': 'o', '\u05BB': 'u'
}

function consonantAt(word, i) {
    for (const [latin, char] of consonants) {
        if (word.startsWith(latin, i)) return { char, length: latin.length }
    }
    return null
}

function convertWord(word) {
    let out = ''
    let i = 0
    while (i < word.length) {
        const letter = consonantAt(word, i)
        if (letter) {
            out += letter.char
            i += letter.length
            continue
        }
        const vowel = vowels[word[i]]
        if (vowel) { out += vowel; i += 1; continue }
        out += word[i]
        i += 1
    }
    const chars = [...out]
    for (let k = chars.length - 1; k >= 0; k--) {
        const base = chars[k].normalize('NFD')[0]
        if (/[\u05B0-\u05BD]/.test(chars[k])) continue
        if (final[base]) { chars[k] = final[base]; break }
        break
    }
    return chars.join('')
}

export function toScript(input) {
    return String(input ?? '').replace(/[A-Za-z`\u0259]+/g, (word) => convertWord(word.toLowerCase()))
}

export function toRoman(input) {
    const nfd = [...String(input ?? '').normalize('NFD')]
    let out = ''
    for (const ch of nfd) {
        if (toRomanVowel[ch]) { out += toRomanVowel[ch]; continue }
        if (toRomanConsonant[ch]) { out += toRomanConsonant[ch]; continue }
        if (/\p{M}/u.test(ch)) continue
        out += ch
    }
    return out
}

export function hasScript(text) {
    return hebrew.test(String(text ?? ''))
}

export const scriptRange = hebrew
