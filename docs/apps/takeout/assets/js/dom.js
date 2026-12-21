export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;'
    }[c]))
}

export function labelAttrs(value) {
    const label = escapeHtml(value)
    return `title="${label}" aria-label="${label}"`
}

export function setLabel(element, label) {
    if (!label) {
        element.removeAttribute('title')
        element.removeAttribute('aria-label')
        return
    }
    element.title = label
    element.setAttribute('aria-label', label)
}

export function unique(list) {
    return Array.from(new Set(list.filter(Boolean)))
}

export function symbolLabel(text, title = `选择 ${text}`) {
    return /^[\p{N}\p{P}\p{S}\s]+$/u.test(text) ? title : null
}

export function makeMenuButton(label, { disabled = false, title } = {}) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'menu-btn'
    button.setAttribute('aria-haspopup', 'listbox')
    button.setAttribute('aria-expanded', 'false')
    button.disabled = disabled
    paintMenuButton(button, label, title)
    return button
}

export function paintMenuButton(button, label, title) {
    button.innerHTML = `${escapeHtml(label)}<span class="menu-caret" aria-hidden="true"></span>`
    setLabel(button, symbolLabel(label, title))
}
