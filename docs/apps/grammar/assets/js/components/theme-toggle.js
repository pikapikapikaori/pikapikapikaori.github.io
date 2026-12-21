import { h, qs, replace, setLabel } from '../utils/dom.js'
import { themeIcons } from './icons.js'
import { lsKeys, getEnum, setEnum } from '../store/local-storage.js'
import { themes } from '../config/config.js'

const key = lsKeys.theme
const cycle = themes.map((t) => t.value)
const labels = Object.fromEntries(themes.map((t) => [t.value, t.label]))

export function currentTheme() {
    return getEnum(key, cycle, 'auto')
}

function refreshToggle(btn, theme) {
    replace(btn, themeIcons[theme]())
    setLabel(btn, `主题：${labels[theme]}（点击切换）`)
}

export function applyTheme(theme) {
    const v = cycle.includes(theme) ? theme : 'auto'
    document.documentElement.setAttribute('data-theme', v)
    setEnum(key, cycle, v)
    const btn = qs('.js-theme-toggle')
    if (btn) refreshToggle(btn, v)
    return v
}

export function createThemeToggle({ onChange } = {}) {
    const btn = h('button', {
        class: 'btn btn--ghost btn--icon js-theme-toggle',
        type: 'button'
    })

    btn.addEventListener('click', () => {
        const cur = currentTheme()
        const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length]
        applyTheme(next)
        if (typeof onChange === 'function') onChange(next)
    })

    refreshToggle(btn, currentTheme())
    return btn
}
