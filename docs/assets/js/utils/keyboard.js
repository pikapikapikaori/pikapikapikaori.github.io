import { clamp } from './common.js'
import { onListen } from './dom.js'

const pressedKeys = new Set()
let singleKey = null

function resetKeys() {
    pressedKeys.clear()
    singleKey = null
}

onListen(window, 'keydown', event => {
    if (event.repeat) return
    const key = event.code || event.key
    pressedKeys.add(key)
    singleKey = pressedKeys.size === 1 ? key : null
}, true)

onListen(window, 'keyup', event => {
    // macOS may omit keyup for keys pressed with Command.
    if (event.key === 'Meta') return resetKeys()
    pressedKeys.delete(event.code || event.key)
    singleKey = null
}, true)
onListen(window, 'blur', resetKeys)
onListen(document, 'visibilitychange', resetKeys)

export function isComposing(event) {
    return event.isComposing || event.keyCode === 229
}

export function isEditable(target) {
    return target?.isContentEditable || target?.matches?.('input, textarea, select')
}

export function isSingleKey(event) {
    return singleKey === (event.code || event.key) && !event.defaultPrevented && !isComposing(event) &&
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
        !event.getModifierState('AltGraph') && !event.getModifierState('CapsLock')
}

export const pageActions = {
    prev: 'prev',
    next: 'next',
    first: 'first',
    last: 'last'
}

const actionByKey = {
    ArrowLeft: pageActions.prev,
    ArrowRight: pageActions.next,
    ArrowUp: pageActions.first,
    ArrowDown: pageActions.last
}

export function paginationTarget(action, current, total, wrap = false) {
    if (action === pageActions.first) return 1
    if (action === pageActions.last) return total
    const next = current + (action === pageActions.prev ? -1 : 1)
    return wrap ? (next - 1 + total) % total + 1 : clamp(next, 1, total)
}

export function bindPaginationKeys(target, handler, when) {
    return onListen(target, 'keydown', event => {
        const action = actionByKey[event.code]
        if (!action || !isSingleKey(event)) return
        if (isEditable(event.target) || (when && !when(event))) return

        event.preventDefault()
        handler(action, event)
    })
}

const buttonLikeElements = new WeakSet()

export function makeButtonLike(el) {
    if (buttonLikeElements.has(el)) return
    buttonLikeElements.add(el)

    el.tabIndex = 0
    onListen(el, 'keydown', event => {
        if (!isSingleKey(event)) return
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) el.click()
    })
}
