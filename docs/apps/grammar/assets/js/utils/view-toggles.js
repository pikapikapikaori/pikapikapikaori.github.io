const event = 'ln:toggles'

export function notifyToggles() {
    document.dispatchEvent(new CustomEvent(event, {
        detail: {
            roman: document.documentElement.classList.contains('show-dual-text'),
            breve: document.documentElement.classList.contains('show-breve')
        }
    }))
}

export function onToggles(handler) {
    const listener = (e) => handler(e.detail)
    document.addEventListener(event, listener)
    return () => document.removeEventListener(event, listener)
}

export function isRomanOn() {
    return document.documentElement.classList.contains('show-dual-text')
}

export function isBreveOn() {
    return document.documentElement.classList.contains('show-breve')
}
