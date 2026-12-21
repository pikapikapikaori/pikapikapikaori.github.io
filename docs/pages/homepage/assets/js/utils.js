(function () {
    'use strict'

    const App = window.App = window.App || {}
    const utils = App.utils = {}

    const pressedKeys = new Set()
    let singleKey = null

    function resetKeys() {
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

    utils.isSingleKey = function (event) {
        return singleKey === (event.code || event.key) && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229 &&
            !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
            !event.getModifierState('AltGraph') && !event.getModifierState('CapsLock')
    }

    utils.escapeHtml = function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                '\'': '&#39;'
            }[c]
        })
    }

    utils.clamp01 = function (v) {
        return v < 0 ? 0 : v > 1 ? 1 : v
    }

    utils.scrollToTopInstant = function () {
        const html = document.documentElement
        html.style.scrollBehavior = 'auto'
        /* 读取布局属性强制一次样式重算，确保滚动执行时已应用 auto 而非 CSS 的 smooth。 */
        void html.offsetHeight
        window.scrollTo(0, 0)
        requestAnimationFrame(function () {
            html.style.scrollBehavior = ''
        })
    }

    utils.lerp = function (a, b, t) {
        return a + (b - a) * t
    }

    utils.easeOutCubic = function (t) {
        return 1 - Math.pow(1 - t, 3)
    }

    utils.easeInOutCubic = function (t) {
        return t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2
    }

    utils.magnetize = function (t, n, flat) {
        if (n <= 1) return t
        flat = flat == null ? 0.3 : flat

        const step = 1 / (n - 1)
        const x = t / step
        const i = Math.floor(x)
        const f = x - i

        const a = flat
        const b = 1 - flat
        const u = utils.clamp01((f - a) / (b - a))
        const s = utils.easeInOutCubic(u)

        return Math.min(1, (i + s) * step)
    }

    utils.debounceRaf = function (fn) {
        let raf = 0

        function run() {
            raf = 0
            fn()
        }

        function debounced() {
            if (raf) return
            raf = requestAnimationFrame(run)
        }

        debounced.cancel = function () {
            if (raf) cancelAnimationFrame(raf)
            raf = 0
        }

        return debounced
    }
})()
