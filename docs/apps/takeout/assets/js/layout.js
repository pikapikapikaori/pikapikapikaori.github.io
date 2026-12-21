import { state, clearCurrentUser, switchSource } from './app.js'
import { applyTheme, getTheme } from './theme.js'
import { themeLabels, themeModes, themeIcons, href } from './config.js'
import { initSearch, closeSearch } from './search.js'
import { beginLoading } from './ui/loading.js'
import { navigate } from './router.js'
import { getExternal, sourceOptions } from './external.js'
import { getCurrentSourceId } from './source-context.js'
import { escapeHtml, labelAttrs, setLabel, symbolLabel } from './dom.js'

const headerEvents = new AbortController()
const narrow = matchMedia('(max-width: 768px)')
let layoutReady = false
let activeNav = 'collection'
let closeDataSource = null
let closeSourcePicker = null
let availableSources = []
let sourceRequest = 0
let closeUserPanel = null

// 头部节点只在此函数内创建，后续读取不再判空。
function buildHeader() {
    const el = document.getElementById('site-header')
    el.innerHTML = `
        <div class="header-inner">
            <a class="brand" href="${href.index}">${escapeHtml(getExternal().config.brandName)}</a>
            <nav class="main-nav" aria-label="页面导航">
                <span class="datasrc" id="source-picker">
                    <button type="button" class="nav-item datasrc-btn" id="source-picker-btn" data-nav="collection" aria-haspopup="true" aria-expanded="false">收藏</button>
                    <div class="datasrc-pop" id="source-picker-pop" hidden></div>
                </span>
                <span class="datasrc" id="datasrc">
                    <button type="button" class="nav-item datasrc-btn" data-nav="source"
                        id="datasrc-btn" aria-haspopup="true" aria-expanded="false">获取数据</button>
                    <div class="datasrc-pop" id="datasrc-pop" hidden>
                    </div>
                </span>
                <a class="nav-item" data-nav="data" href="${href.data}">数据管理</a>
                <a class="nav-item" data-nav="about" href="${href.about}">关于</a>
            </nav>
            <div class="header-actions">
                <div class="header-search">
                    <input type="search" id="global-search" placeholder="搜索收藏" autocomplete="off" ${labelAttrs('搜索收藏')}>
                    <div id="global-search-panel" class="search-panel" hidden></div>
                </div>
                <button type="button" id="theme-btn" class="icon-btn"></button>
                <div class="user-menu" id="user-menu" hidden>
                    <button type="button" class="user-trigger" id="user-trigger" aria-haspopup="true" aria-expanded="false">
                        <img id="user-avatar" alt="用户头像" hidden>
                        <span id="user-nickname"></span>
                        <span class="caret" aria-hidden="true">▾</span>
                    </button>
                    <div class="user-panel" id="user-panel" hidden>
                        <button type="button" class="user-logout" id="user-logout">退出当前查看用户</button>
                    </div>
                </div>
            </div>
        </div>
    `

    bindThemeButton()
    closeDataSource = bindDataSource('datasrc', async (item, button) => {
        const target = item.dataset.href
        if (target === location.hash) return
        const loading = beginLoading('正在打开…', { returnFocus: button })
        try { await navigate(target) } finally { loading.close() }
    })
    closeSourcePicker = bindDataSource('source-picker', async (item, button) => {
        const sourceId = item.dataset.sourceId
        const ticket = ++sourceRequest
        const loading = beginLoading('正在切换数据源…', { returnFocus: button })
        try {
            await navigate(href.index)
            if (ticket !== sourceRequest) return
            if (await switchSource(sourceId) && ticket === sourceRequest) {
                syncHeader()
                window.dispatchEvent(new Event('app:rerender'))
            }
        } catch {
            syncHeader()
            if (ticket === sourceRequest) {
                const message = document.createElement('div')
                message.className = 'form-status is-error'
                message.setAttribute('role', 'status')
                message.textContent = '无法切换数据源，请重试。'
                document.getElementById('main')?.prepend(message)
            }
        } finally { loading.close() }
    })
    paintSourceMenus()
    sourceOptions().then(options => { availableSources = options; paintSourceMenus() }).catch(() => {})
    bindUserMenu()
    narrow.addEventListener('change', updateUserLabel, { signal: headerEvents.signal })
}

function paintNav() {
    document.querySelectorAll('#site-header [data-nav]').forEach(el => {
        el.classList.toggle('is-active', el.dataset.nav === activeNav)
    })
}

function updateUserLabel() {
    const trigger = document.getElementById('user-trigger')
    const hasAvatar = !document.getElementById('user-avatar').hidden
    const nickname = document.getElementById('user-nickname').textContent
    const title = nickname + '的用户菜单'
    setLabel(trigger, nickname && (hasAvatar || narrow.matches) ? title : symbolLabel(nickname, title))
}

function paintUserMenu() {
    const menu = document.getElementById('user-menu')
    const user = state.data?.user
    menu.hidden = !user
    document.querySelector('.header-search').hidden = !user
    if (!user) closeSearch()
    const avatar = document.getElementById('user-avatar')
    const nickname = document.getElementById('user-nickname')
    const name = String(user?.nickname || '').trim() || user?.username || '用户'
    const original = user?.avatar?.small || user?.avatar?.medium || ''
    const src = getExternal().model.displayAvatarUrl?.(original) ?? original
    avatar.hidden = !src
    if (src) avatar.src = src
    else avatar.removeAttribute('src')
    avatar.alt = name + '的头像'
    nickname.textContent = user ? name : ''
    updateUserLabel()
}

function paintSourceMenus() {
    const external = getExternal()
    const brand = document.querySelector('#site-header .brand')
    brand.textContent = external.config.brandName
    const sources = document.getElementById('source-picker-pop')
    sources.innerHTML = availableSources.map(item => `
        <button type="button" class="datasrc-item" data-source-id="${escapeHtml(item.sourceId)}" ${item.sourceId === getCurrentSourceId() ? 'disabled' : ''}
            ${item.icon ? labelAttrs(item.label) : ''}>
            ${item.icon ? `<span class="datasrc-ico"><img src="${escapeHtml(item.icon)}" alt="${escapeHtml(item.label)}"></span>` : ''}<strong>${escapeHtml(item.label)}</strong>
        </button>
    `).join('')
    const acquire = document.getElementById('datasrc-pop')
    acquire.innerHTML = external.pages.acquisition.map(item => `
        <button type="button" class="datasrc-item" data-href="${escapeHtml(item.href)}">
            <span class="datasrc-ico">${escapeHtml(item.icon)}</span>
            <span><strong>${escapeHtml(item.label)}</strong><span class="datasrc-desc">${escapeHtml(item.description)}</span></span>
        </button>
    `).join('')
}

function bindDataSource(id, onPick) {
    const host = document.getElementById(id)
    const button = document.getElementById(id + '-btn')
    const pop = document.getElementById(id + '-pop')
    let pinned = false
    const place = () => {
        const margin = 12
        const hostRect = host.getBoundingClientRect()
        const width = Math.min(280, Math.max(0, window.innerWidth - margin * 2))
        let left = hostRect.left
        if (left + width > window.innerWidth - margin) left = window.innerWidth - margin - width
        if (left < margin) left = margin
        pop.style.width = width + 'px'
        pop.style.left = (left - hostRect.left) + 'px'
    }
    const open = () => {
        place()
        pop.hidden = false
        button.setAttribute('aria-expanded', 'true')
    }
    const close = () => {
        pinned = false
        pop.hidden = true
        button.setAttribute('aria-expanded', 'false')
    }
    host.addEventListener('mouseenter', open)
    host.addEventListener('mouseleave', () => { if (!pinned) close() })
    button.addEventListener('click', () => {
        if (pinned) { close(); return }
        pinned = true
        open()
    })
    pop.addEventListener('click', event => {
        const item = event.target.closest('.datasrc-item')
        if (!item || item.disabled || !pop.contains(item)) return
        close()
        onPick(item, button)
    })
    document.addEventListener('click', event => { if (!host.contains(event.target)) close() }, { signal: headerEvents.signal })
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || pop.hidden) return
        event.stopPropagation()
        close()
        button.focus()
    }, { signal: headerEvents.signal })
    window.addEventListener('resize', () => { if (!pop.hidden) place() }, { signal: headerEvents.signal })
    return close
}

function bindUserMenu() {
    const trigger = document.getElementById('user-trigger')
    const panel = document.getElementById('user-panel')

    const closePanel = () => {
        panel.hidden = true
        trigger.setAttribute('aria-expanded', 'false')
    }
    closeUserPanel = closePanel

    trigger.addEventListener('click', event => {
        event.stopPropagation()
        const open = panel.hidden
        panel.hidden = !open
        trigger.setAttribute('aria-expanded', String(open))
    })

    panel.addEventListener('click', event => event.stopPropagation())
    document.addEventListener('click', () => {
        if (panel.hidden) return
        closePanel()
    }, { signal: headerEvents.signal })

    document.getElementById('user-logout').addEventListener('click', () => {
        clearCurrentUser()
        syncHeader()
        const atCollection = location.hash === href.index
        location.href = href.index
        if (atCollection) window.dispatchEvent(new Event('app:rerender'))
    })
}

function bindThemeButton() {
    const button = document.getElementById('theme-btn')
    const update = () => {
        const mode = getTheme()
        setLabel(button, '主题：' + themeLabels[mode])
        button.innerHTML = mode === 'dark' ? themeIcons.dark : mode === 'light' ? themeIcons.light : themeIcons.auto
    }
    update()
    button.addEventListener('click', () => {
        const current = getTheme()
        const index = themeModes.indexOf(current)
        applyTheme(themeModes[(index + 1) % themeModes.length])
        update()
    })
}

export function renderLayout() {
    if (layoutReady) return
    layoutReady = true
    buildHeader()
    initSearch()
    paintNav()
    paintUserMenu()
}

export function setActiveNav(nav) {
    activeNav = nav
    paintNav()
}

export function closeHeaderPopovers() {
    closeDataSource()
    closeSourcePicker()
    closeUserPanel()
}

export function syncHeader() {
    paintSourceMenus()
    paintNav()
    paintUserMenu()
}
