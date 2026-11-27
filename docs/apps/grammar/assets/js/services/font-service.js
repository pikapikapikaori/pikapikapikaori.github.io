import { lsKeys, getEnum, getString, setString, remove } from '../store/local-storage.js'

const lsFontMode = lsKeys.font
const lsFontFamily = lsKeys.fontFamily
const lsFontSize = lsKeys.fontSize

const fontModeValues = ['default', 'system', 'local']

const styleId = 'ln-user-font'

const systemStack = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif'

let currentObjectUrl = null

export function getStoredFontMode() {
    return getEnum(lsFontMode, fontModeValues, 'default')
}

function getStoredFontFamily() {
    return getString(lsFontFamily, '')
}

export const fontSizes = [
    { value: '14', label: '小' },
    { value: '16', label: '标准' },
    { value: '18', label: '大' },
    { value: '20', label: '特大' }
]

const fontSizeValues = fontSizes.map((f) => f.value)

export function getStoredFontSize() {
    return getEnum(lsFontSize, fontSizeValues, '16')
}

export function applyFontSize(size) {
    const px = fontSizes.some((f) => f.value === String(size)) ? String(size) : '16'
    document.documentElement.style.setProperty('--fs-base', `${px}px`)
    setString(lsFontSize, px)
}

export function applyFont({ mode = 'default', family = '' } = {}) {
    const html = document.documentElement

    if (mode === 'system') {
        html.dataset.fontMode = 'system'
        html.style.setProperty('--ff-ui', systemStack)
        removeStyle()
        persist(mode, '')
        return
    }

    if (mode === 'local' && family) {
        html.dataset.fontMode = 'local'
        const stack = `"${family}", ${systemStack}`
        html.style.setProperty('--ff-ui', stack)
        persist(mode, family)
        return
    }

    html.dataset.fontMode = 'default'
    html.style.removeProperty('--ff-ui')
    removeStyle()
    persist('default', '')
}

function persist(mode, family) {
    setString(lsFontMode, mode)
    if (family) setString(lsFontFamily, family)
    else remove(lsFontFamily)
}

export async function applyLocalFontFile(file) {
    if (!file) throw new Error('未选择字体文件')
    const name = deriveFontName(file.name)
    const url = URL.createObjectURL(file)

    const css = `@font-face {
    font-family: "${name}";
    src: url("${url}") format("${formatFromExt(file.name)}");
    font-display: swap;
  }`

    let style = document.getElementById(styleId)
    if (!style) {
        style = document.createElement('style')
        style.id = styleId
        document.head.appendChild(style)
    }
    const previousCss = style.textContent
    style.textContent = css

    const faces = await loadFace(name).catch(() => [])
    if (!faces.length || faces.some((face) => face.status === 'error')) {
        style.textContent = previousCss
        URL.revokeObjectURL(url)
        throw new Error('这个文件不是能用的字体')
    }

    if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = url

    applyFont({ mode: 'local', family: name })
    return { name, url }
}

function loadFace(name) {
    return document.fonts.load(`16px "${name}"`)
}

function deriveFontName(filename) {
    const base = String(filename).replace(/\.[^.]+$/, '')
    return `UserLocal-${base.replace(/[^\w\-]+/g, '_').slice(0, 40)}`
}

function formatFromExt(filename) {
    const ext = String(filename).split('.').pop().toLowerCase()
    switch (ext) {
        case 'woff2': return 'woff2'
        case 'woff':  return 'woff'
        case 'ttf':   return 'truetype'
        case 'otf':   return 'opentype'
        default:      return 'truetype'
    }
}

function removeStyle() {
    const style = document.getElementById(styleId)
    if (style) style.remove()
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl)
        currentObjectUrl = null
    }
}

export function initFont() {
    const mode = getStoredFontMode()
    const family = getStoredFontFamily()
    if (mode === 'local' && family) {
        const html = document.documentElement
        html.dataset.fontMode = 'local'
        const stack = `"${family}", ${systemStack}`
        html.style.setProperty('--ff-ui', stack)
        return
    }
    applyFont({ mode, family })
}

export const fontModes = [
    { value: 'default', label: '内置字体' },
    { value: 'system',  label: '系统字体' },
    { value: 'local',   label: '本地字体' }
]
