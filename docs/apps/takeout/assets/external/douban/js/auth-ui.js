import { escapeHtml, labelAttrs } from '../../../js/dom.js'
import { isAbortError, abortError } from '../../../js/abort.js'
import { listCredentials, prepareLogin, submit, logout, cancelPending } from './auth.js'
import { displayAvatarUrl } from './media.js'
import { captchaTimeoutMs, smsCooldownMs, captchaHosts } from './config.js'

let activeChallenge
function captchaScriptUrl(value) {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash
        || !captchaHosts.includes(url.hostname)) throw new Error('图形验证地址不受支持。')
    return url.href
}
export function challenge(payload, signal) {
    return new Promise((resolve, reject) => {
        let instance
        let script
        let settled = false
        const finish = (error, result) => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            signal?.removeEventListener('abort', abort)
            if (script) { script.onload = null; script.onerror = null; script.remove() }
            try { instance?.destroy?.() } catch {}
            activeChallenge = null
            error ? reject(error) : resolve(result)
        }
        const abort = () => finish(abortError())
        const timer = setTimeout(() => finish(new Error('图形验证已过期，请重新操作。')), captchaTimeoutMs)
        activeChallenge = abort
        signal?.addEventListener('abort', abort, { once: true })
        const open = () => {
            if (signal?.aborted) { abort(); return }
            try {
                instance = new window.TencentCaptcha(String(payload.tc_app_id), result => {
                    if (result.ret !== 0 || typeof result.ticket !== 'string' || !result.ticket || typeof result.randstr !== 'string' || !result.randstr) { finish(new Error('图形验证未完成。')); return }
                    finish(null, { ticket: result.ticket, randstr: result.randstr, tc_app_id: String(payload.tc_app_id) })
                })
                instance.show()
            } catch { finish(new Error('图形验证未完成。')) }
        }
        try {
            const src = captchaScriptUrl(payload.touch_cap_url)
            if (!/^\d+$/.test(String(payload.tc_app_id))) throw new Error('图形验证配置无效。')
            if (signal?.aborted) { abort(); return }
            if (typeof window.TencentCaptcha === 'function') open()
            else {
                script = document.createElement('script')
                script.src = src
                script.onload = open
                script.onerror = () => finish(new Error('图形验证加载失败。'))
                document.head.append(script)
            }
        } catch (error) { finish(error) }
    })
}
export function createAccount({ isBusy, isCurrent, refresh, paint }) {
    let controller
    let generation = 0
    let sentIdentity = ''
    let cooldownUntil = 0
    let cooldownTimer
    let identity = () => ''
    const cancel = () => {
        generation++
        controller?.abort()
        controller = null
        activeChallenge?.()
        cancelPending()
        sentIdentity = ''
        account.busy = false
    }
    const account = {
        username: '', authUsername: '', user: null, busy: false, notice: '',
        get ready() { return !!this.username },
        async load() {
            if (controller) this.dispose()
            const credentials = await listCredentials()
            if (!isCurrent()) return
            this.user = credentials[0]
            this.username = this.user?.username || ''
            this.authUsername = this.username
        },
        render() {
            const avatar = displayAvatarUrl(this.user?.avatar?.small)
            const name = this.user?.nickname || this.username
            const avatarLabel = name + '的头像'
            return `<section class="panel douban-account"><h2 class="panel-title">备份目标与授权账号</h2>
                ${this.username ? `<div class="account-line">
                    ${avatar ? `<img class="avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(avatarLabel)}" ${labelAttrs(avatarLabel)}>` : ''}
                    <span class="d-account-text"><span class="account-name">${escapeHtml(name)}</span>${this.user.nickname ? `<span class="account-sub">${escapeHtml(this.username)}</span>` : ''}</span>
                    <button class="btn" id="d-logout">退出</button></div>` : `
                    <div class="field-row"><div class="phone-field" role="group" aria-label="手机号">
                        <span class="phone-plus" aria-hidden="true">+</span><input class="phone-area" id="d-area" value="86" inputmode="numeric" autocomplete="tel-country-code" ${labelAttrs('国家代码')}>
                        <span class="phone-sep" aria-hidden="true"></span><input class="phone-number" id="d-phone" inputmode="tel" autocomplete="tel-national" placeholder="手机号" ${labelAttrs('手机号')}>
                    </div><button class="btn" id="d-send">发送短信</button></div>
                    <div class="field-row"><input id="d-code" inputmode="numeric" autocomplete="one-time-code" placeholder="短信验证码" ${labelAttrs('短信验证码')}>
                        <button class="btn" id="d-verify" disabled>验证登录</button><button class="btn" id="d-cancel">取消</button></div>`}
                <div id="auth-status" class="form-status" role="status" aria-live="polite"></div></section>`
        },
        bind(root) {
            const current = () => isCurrent() && root.isConnected
            const byId = id => root.querySelector('#' + id)
            const scheduleCooldown = () => {
                clearTimeout(cooldownTimer)
                if (Date.now() < cooldownUntil) cooldownTimer = setTimeout(() => { if (current()) paint() }, cooldownUntil - Date.now())
            }
            scheduleCooldown()
            identity = () => (byId('d-area')?.value.trim() || '') + '|' + (byId('d-phone')?.value.trim() || '')
            const execute = async action => {
                if (this.busy || isBusy() || !current()) return
                this.busy = true
                const token = ++generation
                controller = new AbortController()
                paint()
                let focusTarget
                try { focusTarget = await action(controller.signal) } catch (error) {
                    if (token === generation && current()) this.notice = isAbortError(error) ? '操作已取消。' : error.message
                } finally {
                    if (token === generation) {
                        this.busy = false
                        controller = null
                        if (current()) { paint(); if (focusTarget) byId(focusTarget).focus() }
                    }
                }
            }
            byId('d-send')?.addEventListener('click', () => execute(async signal => {
                const area = byId('d-area').value.trim()
                const number = byId('d-phone').value.trim()
                if (!/^\d{1,4}$/.test(area) || !/^\d{6,15}$/.test(number)) throw new Error('请填写有效手机号。')
                sentIdentity = ''
                const sent = identity()
                await prepareLogin({ signal })
                await submit('request_phone_code', { area_code: area, number, analytics: 'analytics_log' }, { signal, challenge })
                if (!current() || signal.aborted) return
                sentIdentity = sent
                cooldownUntil = Date.now() + smsCooldownMs
                this.notice = '短信已发送。'
                scheduleCooldown()
                return 'd-code'
            }))
            byId('d-verify')?.addEventListener('click', () => execute(async signal => {
                if (!sentIdentity || sentIdentity !== identity()) throw new Error('请先发送短信。')
                const code = byId('d-code').value.trim()
                if (!/^\d{4,10}$/.test(code)) throw new Error('请填写短信验证码。')
                await submit('verify_phone_code', { area_code: byId('d-area').value.trim(), number: byId('d-phone').value.trim(), code }, { signal, challenge })
                if (!current() || signal.aborted) return
                byId('d-code').value = ''
                sentIdentity = ''
                this.busy = false
                controller = null
                this.notice = '会话已初始化，请备份后核对。'
                await refresh(true)
            }))
            for (const id of ['d-area', 'd-phone']) byId(id)?.addEventListener('input', () => { sentIdentity = ''; byId('d-code').value = ''; paint() })
            const area = byId('d-area')
            if (area) {
                const fit = () => { area.style.width = (Math.max(1, area.value.replace(/\D/g, '').length) + 1) + 'ch' }
                area.addEventListener('input', fit)
                fit()
            }
            root.querySelector('.phone-field')?.addEventListener('click', event => {
                if (!event.target.closest('input')) byId('d-phone').focus()
            })
            byId('d-cancel')?.addEventListener('click', () => {
                cancel()
                byId('d-code').value = ''
                this.notice = '操作已取消。'
                paint()
                ;(byId('d-send').disabled ? byId('d-phone') : byId('d-send')).focus()
            })
            byId('d-logout')?.addEventListener('click', async () => {
                if (this.busy || isBusy() || !current()) return
                logout()
                sentIdentity = ''
                this.notice = ''
                await refresh(true)
            })
        },
        paint(root, disabled) {
            for (const id of ['d-area', 'd-phone', 'd-code', 'd-send', 'd-logout']) {
                const element = root.querySelector('#' + id)
                if (element) element.disabled = disabled || id === 'd-send' && Date.now() < cooldownUntil
            }
            const verify = root.querySelector('#d-verify')
            if (verify) verify.disabled = disabled || !sentIdentity || sentIdentity !== identity()
            root.querySelector('#auth-status').textContent = this.notice
        },
        dispose() {
            cancel()
            clearTimeout(cooldownTimer)
        },
    }
    return account
}
