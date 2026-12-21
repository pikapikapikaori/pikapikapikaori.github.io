import { h, qs, labelAttrs } from '../utils/dom.js'
import { annotateBdi, bdiFragment } from '../utils/bdi.js'

let activeModal = null

export function bindDialogFocus(dialog, close) {
    const previous = document.activeElement
    const app = qs('#app')
    const wasInert = app.inert
    app.inert = true

    function onKey(e) {
        if (e.defaultPrevented || e.isComposing) return
        if (e.key === 'Escape') {
            e.preventDefault()
            close()
        } else if (e.key === 'Tab') {
            const items = Array.from(dialog.querySelectorAll('a[href], button, input, textarea, select, [tabindex], [contenteditable]'))
                .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
            const index = items.indexOf(document.activeElement)
            const next = e.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length
            e.preventDefault()
            items[next]?.focus()
        }
    }

    document.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', close)
    dialog.querySelector('button').focus({ preventScroll: true })

    return () => {
        document.removeEventListener('keydown', onKey)
        window.removeEventListener('hashchange', close)
        app.inert = wasInert
        if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
}

export function openModal({
    title = '',
    body = null,
    actions = [],
    closeOnBackdrop = true,
    onClose = null
} = {}) {
    const root = qs('#modal-root')
    if (!root) return () => {}

    if (activeModal) activeModal.close()

    const backdrop = h('div', { class: 'modal-backdrop' })

    const modal = h('div', {
        class: 'modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title || '对话框'
    })

    const head = h('div', { class: 'modal__head' },
        h('div', { class: 'modal__title' }, title || ''),
        h('button', {
            class: 'btn btn--ghost btn--icon',
            type: 'button',
            ...labelAttrs('关闭'),
            onclick: () => close()
        }, '✕')
    )
    modal.appendChild(head)

    const bodyEl = h('div', { class: 'modal__body' })
    if (body instanceof Node) bodyEl.appendChild(body)
    else if (body != null) bodyEl.appendChild(document.createTextNode(String(body)))
    modal.appendChild(bodyEl)
    annotateBdi(bodyEl)

    if (actions.length) {
        let pending = false
        const foot = h('div', { class: 'modal__foot' })
        for (const a of actions) {
            foot.appendChild(h('button', {
                class: 'btn ' + (a.className || ''),
                type: 'button',
                onclick: async () => {
                    if (typeof a.onClick === 'function') {
                        if (pending) return
                        pending = true
                        try {
                            if (await a.onClick() === false) return
                        } catch {
                            return
                        } finally {
                            pending = false
                        }
                    }
                    close()
                }
            }, a.label))
        }
        modal.appendChild(foot)
    }

    root.appendChild(backdrop)
    root.appendChild(modal)
    root.setAttribute('aria-hidden', 'false')

    const releaseFocus = bindDialogFocus(modal, close)
    if (closeOnBackdrop) backdrop.addEventListener('click', close)

    function close() {
        if (!activeModal || activeModal.modal !== modal) return
        root.replaceChildren()
        root.setAttribute('aria-hidden', 'true')
        activeModal = null
        releaseFocus()
        if (typeof onClose === 'function') onClose()
    }

    activeModal = { modal, close }
    return close
}

export function confirmModal({
    title = '确认',
    message = '',
    confirmLabel = '确定',
    cancelLabel = '取消',
    danger = false
} = {}) {
    return new Promise((resolve) => {
        let resolved = false
        const done = (v) => {
            if (resolved) return
            resolved = true
            resolve(v)
        }
        openModal({
            title,
            body: h('p', {}, ...(Array.isArray(message) ? message : [bdiFragment(message)])),
            actions: [
                { label: cancelLabel, onClick: () => done(false) },
                {
                    label: confirmLabel,
                    className: danger ? 'btn--danger' : 'btn--primary',
                    onClick: () => done(true)
                }
            ],
            onClose: () => done(false)
        })
    })
}
