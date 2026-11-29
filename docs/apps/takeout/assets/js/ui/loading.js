let mask = null
let cardEl = null
let srEl = null
let cancelEl = null
let bound = false
let entries = []
let inertRecords = []
let inertObserver = null
let focusRecord = null

function ensureMask() {
    if (mask) return mask
    // index.html 已放置启动遮罩，首次加载直接复用该节点，避免叠加两层
    mask = document.getElementById('loading-mask')
    if (!mask) return null
    mask.tabIndex = -1

    cardEl = mask.querySelector('.loading-card')
    if (!cardEl) {
        cardEl = document.createElement('div')
        cardEl.className = 'loading-card'
        mask.append(cardEl)
    }
    cardEl.tabIndex = -1

    srEl = cardEl.querySelector('.loading-sr')
    if (!srEl) {
        srEl = document.createElement('span')
        srEl.className = 'loading-sr'
        cardEl.append(srEl)
    }
    // 常驻 live 区域，遮罩在对话框态交出 role 后仍能播报状态文字
    srEl.setAttribute('role', 'status')
    srEl.setAttribute('aria-live', 'polite')
    srEl.setAttribute('aria-atomic', 'true')

    cancelEl = cardEl.querySelector('.loading-cancel')
    if (!cancelEl) {
        cancelEl = document.createElement('button')
        cancelEl.type = 'button'
        cancelEl.className = 'btn loading-cancel'
        cancelEl.id = 'loading-cancel'
        cancelEl.hidden = true
        cancelEl.textContent = '取消'
        cardEl.append(cancelEl)
    }

    if (!bound) {
        bound = true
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
    return mask
}

export function initLoadingMask() {
    if (!ensureMask()) return
    mask.setAttribute('role', 'status')
    mask.setAttribute('aria-live', 'polite')
    mask.setAttribute('aria-busy', 'true')
    // 节点就绪后下一帧再写文案，保证 live 区域已挂载再更新
    requestAnimationFrame(() => {
        // 已进入对话框加载或已失败时不再覆盖状态文案，遮罩已收起也照写首屏文案
        if (entries.length || mask.classList.contains('is-error')) return
        srEl.textContent = '正在加载'
    })
}

export function hideInitialMask() {
    // 正在显示加载遮罩时由其自身负责收起，避免提前关闭正在使用的遮罩
    if (entries.length) return
    const initial = ensureMask()
    if (initial) {
        initial.hidden = true
        initial.setAttribute('aria-busy', 'false')
    }
}

function markDialog() {
    cardEl.setAttribute('role', 'dialog')
    cardEl.setAttribute('aria-modal', 'true')
    mask.removeAttribute('role')
    mask.removeAttribute('aria-live')
    mask.setAttribute('aria-busy', 'true')
}

function clearDialog() {
    cardEl.removeAttribute('role')
    cardEl.removeAttribute('aria-modal')
    cardEl.removeAttribute('aria-label')
    mask.setAttribute('role', 'status')
    mask.setAttribute('aria-live', 'polite')
    mask.setAttribute('aria-busy', 'false')
}

function focusInner() {
    if (cancelEl.hidden) cardEl.focus({ preventScroll: true })
    else cancelEl.focus({ preventScroll: true })
}

function top() {
    return entries[entries.length - 1] || null
}

function paint() {
    const entry = top()
    if (!entry) return
    srEl.textContent = entry.label
    if (cardEl.getAttribute('role') === 'dialog') cardEl.setAttribute('aria-label', entry.label)
    if (entry.cancelLabel) cancelEl.textContent = entry.cancelLabel
    const cancelFocused = document.activeElement === cancelEl
    cancelEl.hidden = !entry.onCancel
    if (cancelFocused && cancelEl.hidden) cardEl.focus({ preventScroll: true })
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
    if (!mask) ensureMask()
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
