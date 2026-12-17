import { docsifyClasses } from '../utils/constants.js'
import { addClass, createEl, getAllEls, getElByClass, onListen, removeClass } from '../utils/dom.js'
import { calLocalized } from '../utils/localization.js'

let copyCodeOptions = {
    enable: false,
    localization: {
        buttonText: 'Copy to clipboard',
        errorText: 'Error',
        successText: 'Copied'
    }
}

function copySelection(code) {
    const selection = window.getSelection()
    const previous = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i))
    const range = document.createRange()
    range.selectNodeContents(code)

    try {
        selection.removeAllRanges()
        selection.addRange(range)
        return document.execCommand('copy')
    }
    finally {
        selection.removeAllRanges()
        for (const saved of previous) selection.addRange(saved)
    }
}

async function copyText(code) {
    try {
        if (!window.isSecureContext || !navigator.clipboard?.writeText) return copySelection(code)

        await navigator.clipboard.writeText(code.textContent)
        return true
    }
    catch {
        return false
    }
}

function plugin(hook, vm) {
    if (!copyCodeOptions.enable) return

    const status = createEl('div', { className: 'copy-code-status', attrs: { role: 'status' } })
    let latestCopy = 0

    function addCopyButton(code, localized) {
        const button = createEl('button', { className: 'copy-code-button', attrs: { type: 'button' } })
        const label = createEl('span', { className: 'copy-code-label', text: localized.buttonText })
        const error = createEl('span', { className: 'copy-code-error', text: localized.errorText, attrs: { 'aria-hidden': true } })
        const success = createEl('span', { className: 'copy-code-success', text: localized.successText, attrs: { 'aria-hidden': true } })
        button.append(label, error, success)
        code.after(button)

        // 每个按钮独立显示结果，读屏区域只播报最后一次操作。
        let buttonCopy
        let resetTimer
        onListen(button, 'click', async function () {
            const current = ++latestCopy
            buttonCopy = current
            clearTimeout(resetTimer)
            removeClass(button, 'is-error is-success')
            status.textContent = ''

            const copied = await copyText(code)
            if (buttonCopy !== current || !button.isConnected) return

            const state = copied ? 'is-success' : 'is-error'
            addClass(button, state)
            if (latestCopy === current) status.textContent = copied ? localized.successText : localized.errorText

            resetTimer = setTimeout(function () {
                removeClass(button, state)
                if (latestCopy === current) status.textContent = ''
            }, 1000)
        })
    }

    hook.mounted(function () {
        document.body.appendChild(status)
    })

    hook.doneEach(function () {
        status.textContent = ''
        const localized = calLocalized(copyCodeOptions.localization, vm.route.path)
        const section = getElByClass(docsifyClasses.markdownSection)
        for (const code of getAllEls('pre[data-lang]>code', section)) {
            if (!getElByClass('copy-code-button', code.parentElement)) addCopyButton(code, localized)
        }
    })
}

window.$docsify['copyCode'] = Object.assign(
    copyCodeOptions,
    window.$docsify['copyCode']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
