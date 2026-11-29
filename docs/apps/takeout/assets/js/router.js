import { getCurrentSourceId, onSourceChange } from './source-context.js'
import { renderOverviewPage } from './pages/overview.js'
import { renderDetailPage } from './pages/detail.js'
import { renderBackupPage } from './pages/backup.js'
import { renderImportPage } from './pages/import.js'
import { renderUsersPage } from './pages/users.js'
import { renderDataPage } from './pages/data.js'
import { renderAboutPage } from './pages/about.js'
import { setActiveNav, syncHeader, closeHeaderPopovers } from './layout.js'
import { closeMenu } from './ui/menu.js'
import { closeSearch } from './search.js'
import { escapeHtml } from './dom.js'
import { backupBlocked } from './guard.js'

const baseTitle = document.title

const routes = {
    '/': { name: 'overview', nav: 'collection', render: renderOverviewPage },
    '/detail': { name: 'detail', nav: 'collection', title: '详情', render: renderDetailPage },
    '/backup': { name: 'backup', nav: 'source', title: '备份', render: renderBackupPage },
    '/import': { name: 'import', nav: 'source', title: '导入', render: renderImportPage },
    '/users': { name: 'users', nav: 'source', title: '选择用户', render: renderUsersPage },
    '/data': { name: 'data', nav: 'data', title: '数据管理', render: renderDataPage },
    '/about': { name: 'about', nav: 'about', title: '关于', render: renderAboutPage },
}

const scrollMemory = new Map()

let renderSeq = 0
let activeKey = ''
let activePath = ''
let previousPath = ''
let started = false

const navigateTimeout = 10000
let renderWaiters = []
let startPromise = null

function settleRenderWaiters() {
    const waiters = renderWaiters
    renderWaiters = []
    waiters.forEach(resolve => resolve())
}

export function navigate(target) {
    return new Promise(resolve => {
        if (target === (location.hash || '#/')) {
            resolve()
            return
        }
        let settled = false
        const finish = () => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            const index = renderWaiters.indexOf(finish)
            if (index !== -1) renderWaiters.splice(index, 1)
            resolve()
        }
        const timer = setTimeout(finish, navigateTimeout)
        renderWaiters.push(finish)
        location.href = target
    })
}

function parseHash() {
    const raw = location.hash.slice(1)
    const split = raw.indexOf('?')
    const path = split === -1 ? raw : raw.slice(0, split)
    return {
        path: path || '/',
        params: new URLSearchParams(split === -1 ? '' : raw.slice(split + 1)),
    }
}

function routeKey(path, params) {
    const query = params.toString()
    return getCurrentSourceId() + ':' + (query ? path + '?' + query : path)
}

function setTitle(title) {
    document.title = title ? title + ' - ' + baseTitle : baseTitle
}

function goBack() {
    if (previousPath === '/') {
        history.back()
        return
    }
    location.hash = '#/'
}

function renderError(main, error, route) {
    setActiveNav(route.nav)
    setTitle(route.title)
    main.dataset.route = 'error'
    main.innerHTML = `
        <div class="empty">
            页面加载失败：${escapeHtml(error?.message || String(error))}
            <button type="button" class="btn" id="route-retry">重试</button>
        </div>
    `
    main.querySelector('#route-retry')?.addEventListener('click', () => {
        renderRoute(true)
    })
}

async function renderRoute(force = false) {
    const main = document.getElementById('main')

    let { path, params } = parseHash()
    let route = routes[path]
    // 备份页面不得在来源关闭备份时渲染，故先改地址回首页再走常规渲染
    const backupDenied = path === '/backup' && backupBlocked()
    if (!route || backupDenied || (path === '/detail' && !params.get('id'))) {
        history.replaceState(history.state, '', '#/')
        path = '/'
        params = new URLSearchParams()
        route = routes[path]
    }

    const key = routeKey(path, params)
    if (!force && key === activeKey) return
    const seq = ++renderSeq
    closeMenu()
    closeSearch()
    closeHeaderPopovers()

    const returning = activePath === '/detail' && path === '/'
    if (activePath && activePath !== path) scrollMemory.set(activePath, window.scrollY)

    previousPath = activePath
    activePath = path
    activeKey = key

    setActiveNav(route.nav)
    syncHeader()
    setTitle(route.title)
    main.dataset.route = route.name
    const refocusMain = main.contains(document.activeElement)
    main.innerHTML = ''

    const isCurrent = () => {
        if (seq !== renderSeq) return false
        const now = parseHash()
        return routeKey(now.path, now.params) === key
    }

    let failed = false
    try {
        await route.render({ params, goBack, setTitle, isCurrent })
    } catch (error) {
        if (seq !== renderSeq) return
        failed = true
        renderError(main, error, route)
    } finally {
        if (seq === renderSeq) settleRenderWaiters()
    }
    if (failed) return
    if (seq !== renderSeq) return

    if (refocusMain && document.activeElement === document.body) {
        main.tabIndex = -1
        main.focus({ preventScroll: true })
    }

    const targetY = returning ? (scrollMemory.get('/') || 0) : 0
    requestAnimationFrame(() => {
        if (seq !== renderSeq) return
        window.scrollTo(0, targetY)
    })
    syncHeader()
}

export function startRouter() {
    if (started) return startPromise
    started = true
    history.scrollRestoration = 'manual'
    window.addEventListener('hashchange', () => renderRoute())
    window.addEventListener('app:rerender', () => renderRoute(true))
    // 首次绘制完成前遮罩不得收起，故等待首路由渲染；后续导航仍不等待
    startPromise = document.readyState === 'complete'
        ? renderRoute()
        : new Promise(resolve => {
            window.addEventListener('load', () => resolve(renderRoute()), { once: true })
        })
    return startPromise
}

onSourceChange(() => { renderSeq++; activeKey = ''; if (started) renderRoute(true) })
