import { sourceContext, isCurrentContext } from '../../../js/source-context.js'
import * as auth from './auth.js'
import { makeMenuButton, escapeHtml, labelAttrs } from '../../../js/dom.js'
import { openMenu } from '../../../js/ui/menu.js'
import { isAbortError } from '../../../js/abort.js'

export function renderPanel({ authUsername, credentials, running }) {
    const authName = authUsername || '未选择'
    const authInitial = authUsername ? authUsername.slice(0, 1) : '?'
    const authState = credentials.some(item => item.username === authUsername) ? '有效凭证' : '远程备份不可用'
    return `
                <section class="panel">
                    <h2 class="panel-title">授权账号</h2>
                    <div class="account-line">
                        <span class="avatar avatar-fallback">${escapeHtml(authInitial)}</span>
                        <div>
                            <div class="account-name">${escapeHtml(authName)}</div>
                            <div class="account-sub">${authState}</div>
                        </div>
                    </div>
                    <div class="field field-stack">
                        <span class="field-label">切换授权账号</span>
                        <span id="auth-select-slot"></span>
                    </div>
                    <div class="row-actions">
                        <button type="button" class="btn" id="b-login" ${running ? 'disabled' : ''}>OAuth 授权新账号</button>
                        <button type="button" class="btn" id="b-paste" ${running ? 'disabled' : ''}>粘贴访问令牌</button>
                        <div class="paste-form" id="paste-form" hidden>
                            <a class="btn" href="https://next.bgm.tv/demo/access-token" target="_blank" rel="noopener noreferrer">获取令牌</a>
                            <input type="password" id="paste-input" autocomplete="off"
                                placeholder="访问令牌" ${labelAttrs('访问令牌')} ${running ? 'disabled' : ''}>
                            <button type="button" class="btn btn-primary" id="paste-save" ${running ? 'disabled' : ''}>保存</button>
                            <button type="button" class="btn" id="paste-cancel" ${running ? 'disabled' : ''}>取消</button>
                        </div>
                    </div>
                    <div class="form-status" id="auth-status" role="status" aria-live="polite"></div>
                </section>

    `
}

export function bindAuth(main, state, { renderBackup, setNotice, paintStatus, paintButtons }) {
    const context = sourceContext()
    const slot = main.querySelector('#auth-select-slot')
    const button = makeMenuButton(
        state.authUsername || (state.credentials.length ? '选择授权账号' : '暂无账号'),
        { disabled: state.running || !state.credentials.length }
    )
    button.id = 'auth-select-btn'
    slot.appendChild(button)

    button.addEventListener('click', () => {
        if (button.disabled) return
        openMenu({
            anchor: button,
            items: state.credentials.map(item => ({
                value: item.username,
                label: item.username,
                tag: '有效凭证',
            })),
            current: state.authUsername,
            onPick: value => {
                state.authUsername = value
                return renderBackup()
            },
        })
    })

    main.querySelector('#b-login').addEventListener('click', () => {
        if (state.running || !isCurrentContext(context)) return
        const external = auth
        external.beginAuthorization().catch(error => {
            if (!error || isAbortError(error) || !isCurrentContext(context)) return
            setNotice(error.message || String(error), 'auth')
            paintStatus()
        })
    })

    const form = main.querySelector('#paste-form')
    main.querySelector('#b-paste').addEventListener('click', () => {
        if (state.running || !isCurrentContext(context)) return
        form.hidden = !form.hidden
        if (!form.hidden) main.querySelector('#paste-input').focus()
    })
    main.querySelector('#paste-cancel').addEventListener('click', () => {
        if (state.verifying) {
            state.verifyController?.abort()
            return
        }
        form.hidden = true
        main.querySelector('#paste-input').value = ''
    })
    main.querySelector('#paste-save').addEventListener('click', async () => {
        if (state.running || state.verifying || !isCurrentContext(context)) return
        const input = main.querySelector('#paste-input')
        const token = input.value.trim()
        if (!token) {
            setNotice('访问令牌为空')
            paintStatus()
            return
        }
        state.verifying = true
        const controller = new AbortController()
        state.verifyController = controller
        paintButtons()
        setNotice('正在核验令牌…')
        paintStatus()
        let result = null
        try {
            const external = auth
            result = await external.addAccessToken(token, { signal: controller.signal })
        } catch (error) {
            if (!isCurrentContext(context) || state.verifyController !== controller) return
            state.verifying = false
            state.verifyController = null
            if (!state.running) {
                if (isAbortError(error)) {
                    form.hidden = true
                    input.value = ''
                    setNotice('已取消核验')
                } else {
                    setNotice(error?.message || String(error))
                }
                paintButtons()
                paintStatus()
            }
            return
        }
        if (!isCurrentContext(context) || state.verifyController !== controller) return
        state.verifying = false
        state.verifyController = null
        if (state.running) return
        state.authUsername = result.username
        setNotice('已添加 ' + result.username)
        form.hidden = true
        input.value = ''
        await renderBackup()
    })
}

export function paintAuth(main, state) {
    const set = (id, disabled) => { main.querySelector('#' + id).disabled = disabled }
    set('b-login', state.running || state.verifying)
    set('b-paste', state.running || state.verifying)
    set('paste-input', state.running || state.verifying)
    set('paste-save', state.running || state.verifying)
    set('paste-cancel', state.running)
    set('auth-select-btn', state.running || state.verifying || !state.credentials.length)
}
