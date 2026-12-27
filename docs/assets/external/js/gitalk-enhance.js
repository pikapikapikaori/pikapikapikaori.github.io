import { isSingleKey, makeButtonLike } from '../../js/utils/keyboard.js'
import { setAttrs, setImageLabels } from '../../js/utils/dom.js'
import { calLocalized, calLocalizedPath } from '../../js/utils/localization.js'
import { getMediaSrc } from '../../js/plugins/markdownHelper.js'

const gitalkBaseUrl = new URL('../../sources/npm/gitalk/dist/', import.meta.url).href
const gitalkCssUrl = new URL('gitalk.css', gitalkBaseUrl).href
const gitalkEnhanceCssUrl = new URL('../css/gitalk-enhance.css', import.meta.url).href
const gitalkJsUrl = new URL('gitalk.min.js', gitalkBaseUrl).href

let gitalkLoadPromise = null
let detachInteraction = null

export function isIgnoredImg(img) {
    return getMediaSrc(img).includes('avatars.githubusercontent')
}

function loadCss(href) {
    const loaded = document.querySelector('link[data-comment-stylesheet="' + href + '"]')
    if (loaded) return Promise.resolve(true)

    return new Promise(resolve => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.dataset.commentStylesheet = href
        link.onload = () => resolve(true)
        link.onerror = () => resolve(false)
        document.head.appendChild(link)
    })
}

function loadScript(src, globalName) {
    if (globalName && window[globalName]) return Promise.resolve(true)

    const loaded = document.querySelector('script[data-comment-script="' + src + '"]')
    if (loaded) {
        if (loaded.dataset.loaded === '1') {
            return Promise.resolve(globalName ? !!window[globalName] : true)
        }

        return new Promise(resolve => {
            loaded.addEventListener('load', () => resolve(true), { once: true })
            loaded.addEventListener('error', () => resolve(false), { once: true })
        })
    }

    return new Promise(resolve => {
        const script = document.createElement('script')
        script.src = src
        script.dataset.commentScript = src
        script.onload = () => {
            script.dataset.loaded = '1'
            resolve(true)
        }
        script.onerror = () => resolve(false)
        document.head.appendChild(script)
    })
}

function loadGitalk() {
    if (gitalkLoadPromise) return gitalkLoadPromise

    gitalkLoadPromise = Promise.all([
        loadCss(gitalkCssUrl),
        loadCss(gitalkEnhanceCssUrl),
        loadScript(gitalkJsUrl, 'Gitalk')
    ]).then(() => {
        if (!window.Gitalk) return null

        return {
            Gitalk: window.Gitalk
        }
    }).catch(() => null)

    return gitalkLoadPromise
}

// Gitalk 在 getUserInfo 的 Promise 完成后才读取 Issue。只接管当前实例的公开 REST 请求。
function proxyGitalkReads(component, signal) {
    const { owner, repo, proxy, labels, id, number, perPage, createIssueManually } = component.options
    const { clientID = '', clientSecret = '' } = component.options
    const issues = `https://api.github.com/repos/${owner}/${repo}/issues`
    const headers = { Authorization: 'Basic ' + btoa(clientID + ':' + clientSecret) }

    async function read(target, allowMissing = false) {
        const url = new URL(proxy, location.href)
        url.searchParams.set('url', target)
        const response = await fetch(url, { signal, headers, credentials: 'omit' })
        if (allowMissing && response.status === 404) return null
        if (!response.ok) throw new Error('GitHub HTTP ' + response.status)
        return response.json()
    }

    component.getIssueById = async function () {
        const issue = await read(issues + '/' + number, true)
        if (issue?.number !== number) return null
        component.setState({ issue, isNoInit: false })
        return issue
    }

    component.getIssueByLabels = async function () {
        const query = new URLSearchParams({ labels: labels.concat(id).join(',') })
        const [issue = null] = await read(issues + '?' + query)
        if (!issue && !createIssueManually && component.isAdmin) return component.createIssue()
        component.setState({ issue, isNoInit: !issue })
        return issue
    }

    component.getCommentsV3 = async function (issue) {
        const { page } = component.state
        const query = new URLSearchParams({ page, per_page: perPage })
        let data
        try {
            data = await read(`${issues}/${issue.number}/comments?${query}`)
        } catch (error) {
            if (!signal.aborted) component.setState({ isOccurError: true, errorMsg: error.message })
            return
        }
        const comments = component.state.comments.concat(data)
        const isLoadOver = comments.length >= issue.comments || data.length < perPage
        component.setState({ comments, isLoadOver, page: page + 1, isOccurError: false, errorMsg: '' })
        return comments
    }
}

function attachGitalkInteraction(container, labels, component, text) {
    if (!container) return function () {}

    const controller = new AbortController()
    const signal = controller.signal
    if (component.options.proxy) proxyGitalkReads(component, signal)

    const popupTimers = new Set()

    let observer = null
    let scheduled = false
    let lastInputWasKeyboard = false
    let lastPopupOpen = false
    let pendingPopupOpen = null
    let lastPopupSnapshot = null
    let pointerOverTrigger = false
    let ringFrame = 0

    document.addEventListener('keydown', function () {
        lastInputWasKeyboard = true
        syncRing()
    }, { capture: true, signal })

    document.addEventListener('pointerdown', function (e) {
        lastInputWasKeyboard = false
        pendingPopupOpen = null
        pointerOverTrigger = !!(e.target && e.target.closest && e.target.closest('.gt-user-inner'))
        syncHover()

        for (const ring of container.querySelectorAll('.gt-focus-ring.is-keyboard')) {
            ring.classList.remove('is-keyboard')
        }
    }, { capture: true, signal })

    function syncRing() {
        const meta = container.querySelector('.gt-meta')
        const name = container.querySelector('.gt-user-name')
        if (!meta || !name) return

        let ring = meta.querySelector(':scope > .gt-focus-ring')
        if (!ring) {
            ring = document.createElement('span')
            ring.className = 'gt-focus-ring'
            meta.appendChild(ring)
        }

        const metaRect = meta.getBoundingClientRect()
        const nameRect = name.getBoundingClientRect()
        ring.style.setProperty('--gitalk-ring-top', (nameRect.top - metaRect.top) + 'px')
        ring.style.setProperty('--gitalk-ring-left', (nameRect.left - metaRect.left) + 'px')
        ring.style.setProperty('--gitalk-ring-width', nameRect.width + 'px')
        ring.style.setProperty('--gitalk-ring-height', nameRect.height + 'px')

        const focused = document.activeElement === name
        ring.classList.toggle('is-keyboard', focused && lastInputWasKeyboard)
    }

    function capturePopupSnapshot() {
        const popup = container.querySelector('.gt-popup:not(.is-leaving)')
        if (!popup || !popup.querySelector('.gt-action')) return
        lastPopupSnapshot = popup.cloneNode(true)
    }

    function spawnPopupGhost(node, parent) {
        if (!parent || !parent.isConnected) return

        const source = lastPopupSnapshot && lastPopupSnapshot.querySelector('.gt-action')
            ? lastPopupSnapshot
            : node
        const ghost = source.cloneNode(true)
        ghost.classList.add('is-leaving')
        ghost.setAttribute('aria-hidden', 'true')
        ghost.setAttribute('inert', '')
        ghost.style.pointerEvents = 'none'

        for (const el of ghost.querySelectorAll('[tabindex], [role], [id]')) {
            el.removeAttribute('tabindex')
            el.removeAttribute('role')
            el.removeAttribute('id')
        }

        parent.appendChild(ghost)

        let done = false
        let timer = null
        const drop = function () {
            if (done) return
            done = true
            if (timer !== null) popupTimers.delete(timer)
            ghost.remove()
        }

        ghost.addEventListener('animationend', drop)
        timer = setTimeout(drop, 600)
        popupTimers.add(timer)
    }

    function harvestRemovedPopups(mutations) {
        for (const mutation of mutations) {
            for (const node of mutation.removedNodes) {
                if (node.nodeType === 1 && node.classList.contains('gt-popup') && !node.classList.contains('is-leaving')) {
                    spawnPopupGhost(node, mutation.target)
                }
            }
        }
    }

    function dropPopupGhosts() {
        for (const ghost of container.querySelectorAll('.gt-popup.is-leaving')) {
            ghost.remove()
        }
    }

    function syncPopupState() {
        const inner = container.querySelector('.gt-user-inner')
        const meta = container.querySelector('.gt-meta')
        if (!inner) return

        const name = inner.querySelector('.gt-user-name')
        const popupOpen = !!container.querySelector('.gt-popup:not(.is-leaving)')
        setAttrs(name, { 'aria-expanded': popupOpen })
        if (popupOpen) dropPopupGhosts()
        if (meta) meta.classList.toggle('is-popup-open', popupOpen)

        // Gitalk 切换菜单时会替换用户名节点，等新节点就绪后再恢复键盘焦点。
        if (pendingPopupOpen === popupOpen && name) {
            pendingPopupOpen = null
            if (document.activeElement === document.body) name.focus({ preventScroll: true })
        }

        if (inner.dataset.popupSynced === '1') return
        inner.dataset.popupSynced = '1'

        inner.classList.toggle('is-popup-open', lastPopupOpen)
        void inner.offsetWidth
        requestAnimationFrame(function () {
            inner.classList.toggle('is-popup-open', popupOpen)
            lastPopupOpen = popupOpen
        })
    }

    function syncHover() {
        const meta = container.querySelector('.gt-meta')
        if (!meta) return
        const hovered = pointerOverTrigger || meta.contains(container.querySelector('.gt-user-name:hover'))
        meta.classList.toggle('is-hover', hovered)
    }

    function updateGitalk() {
        enhanceGitalk()
        syncHover()
        syncPopupState()
        syncRing()
        capturePopupSnapshot()
    }

    function enhanceAction(el, label) {
        if (!el) return
        if (!el.hasAttribute('href')) {
            makeButtonLike(el)
            el.setAttribute('role', 'button')
        }
        if (label) setAttrs(el, { title: label, 'aria-label': label })
    }

    function enhanceGitalk() {
        const input = container.querySelector('.gt-header-textarea')
        if (input) setAttrs(input, { title: input.placeholder, 'aria-label': input.placeholder })

        const login = container.querySelector('.gt-btn-login')
        enhanceAction(container.querySelector('.gt-avatar-github'), login?.textContent.trim())

        for (const image of container.querySelectorAll('.gt-avatar img[alt^="@"]')) {
            const name = image.alt.slice(1)
            const label = window.$i18n.replace(text.avatar, { name })
            setAttrs(image, { alt: label, title: label, 'aria-label': label })
        }

        for (const image of container.querySelectorAll('.markdown-body img')) {
            setImageLabels(image, text.commentImage)
        }

        const userName = container.querySelector('.gt-user-inner .gt-user-name')
        enhanceAction(userName)

        for (const action of container.querySelectorAll('.gt-popup:not(.is-leaving) .gt-action')) {
            enhanceAction(action)
        }

        for (const action of ['like', 'reply', 'edit']) {
            for (const icon of container.querySelectorAll('.gt-comment-' + action)) {
                enhanceAction(icon, labels[action])
            }
        }

        for (const copyright of container.querySelectorAll('.gt-popup:not(.is-leaving) .gt-copyright')) {
            copyright.removeAttribute('role')
            copyright.removeAttribute('tabindex')
            const version = copyright.querySelector('.gt-version')
            if (version) version.removeAttribute('tabindex')
        }

        const meta = container.querySelector('.gt-meta')
        const popup = meta && meta.querySelector(':scope > .gt-popup:not(.is-leaving)')
        const user = meta && meta.querySelector(':scope > .gt-user')
        if (popup && user && popup !== user.nextElementSibling) {
            meta.insertBefore(popup, user.nextSibling)
        }
    }

    observer = new MutationObserver(function (mutations) {
        if (scheduled) return
        scheduled = true
        harvestRemovedPopups(mutations)
        updateGitalk()
        scheduled = false
    })
    observer.observe(container, { childList: true, subtree: true })

    container.addEventListener('pointerover', function (e) {
        if (!e.target.closest) return
        const inner = e.target.closest('.gt-user-inner')
        if (!inner) return
        if (e.relatedTarget && inner.contains(e.relatedTarget)) return
        pointerOverTrigger = true
        syncHover()
    }, { signal })

    container.addEventListener('pointerout', function (e) {
        if (!e.target.closest) return
        const inner = e.target.closest('.gt-user-inner')
        if (!inner) return
        if (e.relatedTarget && inner.contains(e.relatedTarget)) return
        if (!inner.isConnected) return
        pointerOverTrigger = false
        syncHover()
    }, { signal })

    container.addEventListener('focusin', function () {
        syncRing()
    }, { signal })

    container.addEventListener('focusout', function (e) {
        if (e.relatedTarget) pendingPopupOpen = null
        syncRing()
        if (!container.querySelector('.gt-popup:not(.is-leaving)')) return
        if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.gt-meta')) return
        const inner = container.querySelector('.gt-user-inner')
        if (inner) inner.click()
    }, { signal })

    container.addEventListener('keydown', function (e) {
        if (!isSingleKey(e) || e.repeat) return
        if (e.key === 'Escape') {
            if (!e.target.closest('.gt-user-name, .gt-popup:not(.is-leaving)')) return
            if (!container.querySelector('.gt-popup:not(.is-leaving)')) return
            e.preventDefault()
            // 先移回触发器，避免弹层移除时 focusout 再次切换菜单。
            container.querySelector('.gt-user-name').focus({ preventScroll: true })
            pendingPopupOpen = false
            container.querySelector('.gt-user-inner').click()
        } else if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.gt-user-name')) {
            pendingPopupOpen = !container.querySelector('.gt-popup:not(.is-leaving)')
        }
    }, { capture: true, signal })

    // 切换布局时评论区宽度也会变化，窗口尺寸可能保持不变。
    const ringObserver = new ResizeObserver(function () {
        if (ringFrame) return
        ringFrame = requestAnimationFrame(function () {
            ringFrame = 0
            syncRing()
        })
    })
    ringObserver.observe(container)

    updateGitalk()

    return function detach() {
        controller.abort()
        ringObserver.disconnect()
        cancelAnimationFrame(ringFrame)
        if (observer) observer.disconnect()
        for (const timer of popupTimers) clearTimeout(timer)
        popupTimers.clear()

        for (const el of container.querySelectorAll('.gt-focus-ring, .gt-popup.is-leaving')) {
            el.remove()
        }

        const meta = container.querySelector('.gt-meta')
        if (meta) meta.classList.remove('is-hover', 'is-popup-open')
    }
}

function getGitalkId(path, homePath) {
    const id = calLocalizedPath(path, homePath)
    const archivePath = homePath + 'archive/'
    if (!id.startsWith(archivePath)) return id

    // Keep the archive index distinct from the language homepage.
    const page = id.slice(archivePath.length)
    if (!page || page === 'README' || page === 'README.md') return id
    return homePath + page
}

const gitalkProvider = {
    type: 'gitalk',

    preload() {
        loadGitalk()
    },

    mount(container, ctx) {
        if (!container) return

        loadGitalk().then(api => {
            if (!api) return
            if (ctx.isStale()) return
            if (!container.isConnected) return

            container.innerHTML = ''

            const gitalkConfig = ctx.config.gitalkConfig
            const labels = calLocalized(gitalkConfig.localization, ctx.vm.route.path)
            const gitalk = new api.Gitalk({
                clientID: gitalkConfig.clientID,
                clientSecret: gitalkConfig.clientSecret,
                proxy: gitalkConfig.proxy,
                repo: gitalkConfig.repo,
                owner: gitalkConfig.owner,
                admin: gitalkConfig.admin,
                distractionFreeMode: gitalkConfig.distractionFreeMode,
                language: labels.language,
                id: getGitalkId(ctx.vm.route.path, labels.homePath),
            })
            const component = gitalk.render(container.id)
            const text = calLocalized(ctx.config.commentConfig.localization, ctx.vm.route.path)
            detachInteraction = attachGitalkInteraction(container, labels, component, text)
        })
    },

    destroy(container) {
        if (detachInteraction) {
            detachInteraction()
            detachInteraction = null
        }

        if (container) {
            container.innerHTML = ''
        }
    }
}

export default gitalkProvider
