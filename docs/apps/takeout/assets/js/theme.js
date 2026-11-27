import { themeStorageKey, themeModes } from './config.js'

let sourceColors = null

export function applySourceColors(colors) {
    sourceColors = colors
    paintSourceColors()
}

function paintSourceColors() {
    const colors = sourceColors?.[document.documentElement.dataset.theme || 'light']
    if (!colors) return
    for (const [name, value] of Object.entries(colors)) {
        document.documentElement.style.setProperty('--color-' + name, value)
    }
}

const mq = window.matchMedia('(prefers-color-scheme: dark)')

new MutationObserver(paintSourceColors).observe(document.documentElement, { attributeFilter: ['data-theme'] })

function resolve(mode) {
    if (mode === 'dark') return 'dark'
    if (mode === 'light') return 'light'
    return mq.matches ? 'dark' : 'light'
}

export function applyTheme(mode) {
    if (!themeModes.includes(mode)) mode = 'auto'
    try { localStorage.setItem(themeStorageKey, mode) } catch { }
    const real = resolve(mode)
    document.documentElement.dataset.theme = real
    document.documentElement.dataset.themeMode = mode
    paintSourceColors()
}

export function getTheme() {
    let saved
    try { saved = localStorage.getItem(themeStorageKey) } catch { }
    return themeModes.includes(saved) ? saved : 'auto'
}
