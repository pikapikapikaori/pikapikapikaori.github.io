import { h, replace } from '../utils/dom.js'
import { themeIcons } from './icons.js'
import { lsKeys, getEnum, setEnum } from '../store/local-storage.js'
import { themes } from '../config/config.js'

const key = lsKeys.theme
const cycle = themes.map((t) => t.value)
const labels = Object.fromEntries(themes.map((t) => [t.value, t.label]))

export function currentTheme() {
    return getEnum(key, cycle, 'auto')
}

export function applyTheme(theme) {
    const v = cycle.includes(theme) ? theme : 'auto'
    document.documentElement.setAttribute('data-theme', v)
    setEnum(key, cycle, v)
    return v
}

export function createThemeToggle({ onChange } = {}) {
    const btn = h('button', {
        class: 'btn btn--ghost btn--icon',
        type: 'button'
    })

    function refresh() {
        const t = currentTheme()
        replace(btn, themeIcons[t]())
        btn.title = `主题：${labels[t]}（点击切换）`
        btn.setAttribute('aria-label', btn.title)
    }

    btn.addEventListener('click', () => {
        const cur = currentTheme()
        const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length]
        applyTheme(next)
        refresh()
        if (typeof onChange === 'function') onChange(next)
    })

    refresh()
    return btn
}
