let mask = null
let labelEl = null
let cancelEl = null
let entries = []
let inertRecords = []
let inertObserver = null
let focusRecord = null

function build() {
    // index.html 已放置启动遮罩，首次加载直接复用该节点，避免叠加两层
    mask = document.getElementById('loading-mask')
    mask.hidden = true
    mask.tabIndex = -1
    mask.innerHTML = `
        <div class="loading-card">
            <span class="loading-spinner" aria-hidden="true"></span>
            <span class="loading-text" id="loading-text" role="status" aria-live="polite"></span>
            <button type="button" class="btn loading-cancel" id="loading-cancel" hidden>取消</button>
        </div>
    `
    labelEl = mask.querySelector('.loading-text')
    cancelEl = mask.querySelector('.loading-cancel')
    cancelEl.addEventListener('click', () => {
        top()?.onCancel?.()
    })
    ;['click', 'mousedown', 'keydown'].forEach(type => {
        mask.addEventListener(type, event => event.stopPropagation())
    })
    mask.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return
        event.preventDefault()
        focusInner()
    })
}

export function hideInitialMask() {
    // 正在显示加载遮罩时由其自身负责收起，避免提前关闭正在使用的遮罩
    if (entries.length) return
    const initial = document.getElementById('loading-mask')
    if (initial) initial.hidden = true
}

function markDialog() {
    mask.setAttribute('role', 'dialog')
    mask.setAttribute('aria-modal', 'true')
    mask.setAttribute('aria-labelledby', 'loading-text')
}

function clearDialog() {
    mask.removeAttribute('role')
    mask.removeAttribute('aria-modal')
    mask.removeAttribute('aria-labelledby')
}

function focusInner() {
    if (cancelEl.hidden) mask.focus({ preventScroll: true })
    else cancelEl.focus({ preventScroll: true })
}

function top() {
    return entries[entries.length - 1] || null
}

function paint() {
    const entry = top()
    if (!entry) return
    labelEl.textContent = entry.label
    if (entry.cancelLabel) cancelEl.textContent = entry.cancelLabel
    const cancelFocused = document.activeElement === cancelEl
    cancelEl.hidden = !entry.onCancel
    if (cancelFocused && cancelEl.hidden) mask.focus({ preventScroll: true })
}

function lockBody() {
    inertRecords = []
    for (const child of Array.from(document.body.children)) {
        if (child === mask) continue
        inertRecords.push([child, child.hasAttribute('inert')])
        child.setAttribute('inert', '')
    }
    inertObserver = new MutationObserver(records => {
        records.forEach(record => {
            record.addedNodes.forEach(node => {
                if (!(node instanceof HTMLElement) || node === mask) return
                if (node.hasAttribute('inert')) return
                inertRecords.push([node, false])
                node.setAttribute('inert', '')
            })
        })
    })
    inertObserver.observe(document.body, { childList: true })
}

function unlockBody() {
    inertObserver?.disconnect()
    inertObserver = null
    for (const [child, already] of inertRecords) {
        if (!already) child.removeAttribute('inert')
    }
    inertRecords = []
}

function resolveFocus(target) {
    if (typeof target !== 'function') return target || null
    try {
        return target() || null
    } catch {
        return null
    }
}

function focusElement(target) {
    const el = resolveFocus(target)
    if (!el || !el.isConnected || el.disabled) return false
    if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    el.focus({ preventScroll: true })
    return document.activeElement === el
}

function restoreFocus() {
    const record = focusRecord
    focusRecord = null
    if (!record) return
    const candidates = [
        record.returnFocus,
        record.fallbackFocus,
        () => document.getElementById('main'),
        () => document.querySelector('#main .form-status'),
    ]
    for (const candidate of candidates) {
        if (focusElement(candidate)) return
    }
}

function drop(entry) {
    const index = entries.indexOf(entry)
    if (index !== -1) entries.splice(index, 1)
    if (entries.length) {
        paint()
        return
    }
    mask.hidden = true
    clearDialog()
    unlockBody()
    restoreFocus()
}

export function beginLoading(label, {
    onCancel = null, cancelLabel = null, returnFocus = null, fallbackFocus = null,
} = {}) {
    if (!mask) build()
    const opening = !entries.length
    const entry = {
        label: String(label ?? ''),
        onCancel,
        cancelLabel,
    }
    if (opening) {
        const active = document.activeElement
        focusRecord = {
            returnFocus: returnFocus
                || (active instanceof HTMLElement && active !== document.body ? active : null),
            fallbackFocus,
        }
        lockBody()
        markDialog()
        mask.hidden = false
    }
    entries.push(entry)
    paint()
    if (opening) focusInner()

    let closed = false
    return {
        close() {
            if (closed) return
            closed = true
            drop(entry)
        },
        setLabel(text) {
            entry.label = String(text ?? '')
            if (top() === entry) paint()
        },
        update({ label: nextLabel, onCancel: nextCancel = null, cancelLabel: nextCancelLabel = null } = {}) {
            entry.label = String(nextLabel ?? entry.label)
            entry.onCancel = nextCancel
            entry.cancelLabel = nextCancelLabel
            if (top() === entry) paint()
        },
    }
}
