const pressedKeys = new Set()
let singleKey = null

function resetKeys () {
    pressedKeys.clear()
    singleKey = null
}

window.addEventListener('keydown', event => {
    if (event.repeat) return
    const key = event.code || event.key
    pressedKeys.add(key)
    singleKey = pressedKeys.size === 1 ? key : null
}, true)

window.addEventListener('keyup', event => {
    // macOS may omit keyup for keys pressed with Command.
    if (event.key === 'Meta') return resetKeys()
    pressedKeys.delete(event.code || event.key)
    singleKey = null
}, true)
window.addEventListener('blur', resetKeys)
document.addEventListener('visibilitychange', resetKeys)

export function isSingleKey (event) {
    return singleKey === (event.code || event.key) && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229 &&
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
        !event.getModifierState('AltGraph') && !event.getModifierState('CapsLock')
}

export function escapeHtml (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[char]
    })
}

export function pad (value) {
    return String(value).padStart(2, '0')
}

export function formatText (template, values) {
    return String(template).replace(/\{(\w+)\}/g, function (match, key) {
        return key in values ? String(values[key]) : match
    })
}

export function hostName (url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '')
    } catch {
        return ''
    }
}

export function isEditable (target) {
    if (!target || !target.tagName) return false
    return ['INPUT', 'TEXTAREA', 'SELECT'].indexOf(target.tagName) !== -1 || target.isContentEditable
}

export function announce (text) {
    const live = document.getElementById('live-region')
    if (!live) return
    live.textContent = ''
    window.setTimeout(function () {
        live.textContent = text
    }, 30)
}

export function safeUrl (value) {
    const text = String(value == null ? '' : value).trim()
    if (!text) return ''
    try {
        const url = new URL(text, window.location.href)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
        return url.href
    } catch {
        return ''
    }
}

export function openUrl (url, invalidMessage) {
    const target = safeUrl(url)
    if (!target) {
        announce(invalidMessage)
        return false
    }
    window.open(target, '_blank', 'noopener,noreferrer')
    return true
}

export function captureFocus (entries) {
    const active = document.activeElement
    if (!active || !active.closest) return null
    for (let index = 0; index < entries.length; index++) {
        const entry = entries[index]
        if (!entry.root.contains(active)) continue
        return { name: entry.name, attribute: entry.attribute, value: active.getAttribute(entry.attribute) }
    }
    return null
}

export function restoreFocus (focus, entries) {
    if (!focus || !focus.value) return
    for (let index = 0; index < entries.length; index++) {
        const entry = entries[index]
        if (entry.name !== focus.name) continue
        const button = entry.root.querySelector('[' + entry.attribute + '="' + CSS.escape(focus.value) + '"]')
        if (button) button.focus({ preventScroll: true })
        return
    }
}
