import { openDB } from './store/db.js'
import { getUser } from './store/user-store.js'
import { getSettings, saveSettings } from './store/settings-store.js'
import { createRouter } from './router.js'
import { appStore, setUser, setLanguage, setSettings, setRoute, setNavContext } from './app-state.js'
import { h, replace, qs, labelAttrs } from './utils/dom.js'
import { attachVerticalPopover, hideVerticalPopover } from './components/vertical-popover.js'
import { enhanceSelects } from './components/select-menu.js'
import { createThemeToggle, applyTheme } from './components/theme-toggle.js'
import { initFont, applyFontSize, getStoredFontSize } from './services/font-service.js'
import { settingsIcon } from './components/icons.js'
import { clearBreadcrumbs, applyBreadcrumbs } from './utils/breadcrumbs.js'
import { loadLanguages } from './data/languages.js'
import { lsKeys, getEnum, getString, remove } from './store/local-storage.js'
import { themes, scriptSearchLangs } from './config/config.js'
import { preloadScriptProfiles } from './services/grammar-service.js'
import { createDevTools } from './dev/index.js'

const defaultTheme = themes[0].value
const themeValues = themes.map((t) => t.value)

const noShellRoutes = new Set(['/', '/welcome'])

function getShell() {
    return qs('#app')
}

function renderHeader() {
    const themeToggle = createThemeToggle({
        onChange: async (t) => {
            const { userId } = appStore.get()
            if (!userId) return
            try {
                const s = await saveSettings(userId, { theme: t })
                setSettings(s)
            } catch {
            }
        }
    })

    const home = () => appStore.get().navContext === 'welcome'

    return h('header', { class: 'app-header' },
        h('a', {
            class: 'app-header__brand js-header-brand',
            href: home() ? '#/welcome' : '#/languages'
        }, '生词本'),
        h('div', { class: 'app-header__spacer' }),
        h('div', { class: 'app-header__actions' },
            themeToggle,
            h('button', {
                class: 'btn btn--ghost btn--icon', ...labelAttrs('设置'),
                onclick: () => router.navigate(home() ? '/welcome' : '/settings')
            }, settingsIcon()),
            h('button', {
                class: 'btn btn--ghost',
                onclick: () => logout()
            }, '注销')
        )
    )
}

function syncHeader() {
    const brand = qs('.js-header-brand')
    if (!brand) return
    brand.setAttribute('href', appStore.get().navContext === 'welcome' ? '#/welcome' : '#/languages')
}

function logout() {
    remove(lsKeys.user)
    setUser(null)
    appStore.set({ settings: null })
    router.navigate('/welcome')
}

function renderShell({ withHeader, withMain }) {
    const root = getShell()
    root.className = 'app'

    if (!withMain) {
        replace(root)
        return root
    }

    replace(root)
    if (withHeader) root.appendChild(renderHeader())
    const main = h('main', { class: 'app-main', id: 'view' })
    root.appendChild(main)
    return main
}

function renderFatal(message) {
    const root = getShell()
    replace(root, h('div', { class: 'welcome' },
        h('div', { class: 'welcome__panel' },
            h('h1', { class: 'welcome__title' }, '无法启动'),
            h('p', { class: 'welcome__sub' }, message)
        )
    ))
}

const imeViews = new Set(['words', 'wordNew', 'wordEdit', 'notes'])

const viewModules = {
    welcome: () => import('./views/welcome-view.js'),
    languages: () => import('./views/language-select-view.js'),
    words: () => import('./views/word-list-view.js'),
    wordNew: () => import('./views/word-form-view.js'),
    wordEdit: () => import('./views/word-form-view.js'),
    review: () => import('./views/review-view.js'),
    notes: () => import('./views/notes-view.js'),
    grammar: () => import('./views/grammar-view.js'),
    schema: () => import('./views/schema-view.js'),
    settings: () => import('./views/settings-view.js')
}

async function loadView(name) {
    const loader = viewModules[name]
    if (!loader) throw new Error(`未知视图：${name}`)
    const mod = await loader()
    return mod.default || mod
}


const router = createRouter([
    { path: '/welcome',              view: (ctx) => mountView('welcome',    ctx) },
    { path: '/languages',            view: (ctx) => mountView('languages',  ctx) },
    { path: '/lang/:lang/words',     view: (ctx) => mountView('words',      ctx) },
    { path: '/lang/:lang/words/new', view: (ctx) => mountView('wordNew',    ctx) },
    { path: '/lang/:lang/words/:id', view: (ctx) => mountView('wordEdit',   ctx) },
    { path: '/lang/:lang/review',    view: (ctx) => mountView('review',     ctx) },
    { path: '/lang/:lang/notes',     view: (ctx) => mountView('notes',      ctx) },
    { path: '/grammar',              view: () => router.navigate('/languages', { replace: true }) },
    { path: '/grammar/:lang/:group',  view: (ctx) => mountView('grammar',    ctx) },
    { path: '/grammar/:lang',        view: (ctx) => mountView('grammar',    ctx) },
    { path: '/schema',               view: (ctx) => mountView('schema',     ctx) },
    { path: '/schema/:doc',          view: (ctx) => mountView('schema',     ctx) },
    { path: '/settings',             view: (ctx) => mountView('settings',   ctx) },
    { path: '/',                     view: () => router.navigate('/welcome', { replace: true }) }
])

let currentUnmount = null

async function mountView(name, ctx) {
    const view = await loadView(name)
    if (!ctx.isCurrent()) return
    const isFull = view.layout === 'full'
    || noShellRoutes.has(ctx.path)

    if (typeof currentUnmount === 'function') {
        try { currentUnmount() } catch { }
        currentUnmount = null
    }
    import('./components/input-helper.js')
        .then((mod) => {
            if (ctx.isCurrent()) mod.unmountInputHelper()
        })
        .catch(() => {   })
    
    clearBreadcrumbs()
    hideVerticalPopover()
    setNavContext('user')

    const container = isFull
        ? renderShell({ withHeader: false, withMain: false })
        : renderShell({
            withHeader: view.layout !== 'none' && !noShellRoutes.has(ctx.path),
            withMain: true
        })

    if (view.needsUser && !appStore.get().userId) {
        router.navigate('/welcome', { replace: true })
        return
    }

    if (ctx.params && ctx.params.lang) {
        setLanguage(ctx.params.lang)
    }

    setRoute(name, ctx.params, ctx.query)
    const unmount = await view.mount(container || getShell(), ctx)
    if (!ctx.isCurrent()) {
        if (typeof unmount === 'function') unmount()
        return
    }
    if (typeof unmount === 'function') currentUnmount = unmount

    if (imeViews.has(name) && ctx.params && ctx.params.lang) {
        const lang = ctx.params.lang
        import('./components/input-helper.js')
            .then((mod) => {
                if (ctx.isCurrent()) mod.mountInputHelper({ lang })
            })
            .catch(() => {})
    }
    applyBreadcrumbs()
    syncHeader()
}

function hideBootLoader() {
    const el = document.getElementById('boot-loader')
    if (!el) return
    el.classList.add('boot-loader--hidden')
    setTimeout(() => el.remove(), 400)
}

function setBootLoaderText(text) {
    const el = document.querySelector('#boot-loader .boot-loader__text')
    if (el) el.textContent = text
}

async function bootstrap() {
    try {
        await openDB()
    } catch (err) {
        renderFatal(`IndexedDB 初始化失败：${err.message}`)
        hideBootLoader()
        return
    }

    const theme = getEnum(lsKeys.theme, themeValues, defaultTheme)
    applyTheme(theme)

    initFont()
    applyFontSize(getStoredFontSize())

    setBootLoaderText('正在加载语言数据…')
    try {
        await loadLanguages()
    } catch {
    }

    await preloadScriptProfiles(scriptSearchLangs)

    let cur = null
    const uid = getString(lsKeys.user, null)
    if (uid) {
        cur = await getUser(uid)
        if (!cur) remove(lsKeys.user)
    }
    if (cur) {
        setUser(cur)
        const s = await getSettings(cur.id)
        setSettings(s)
        applyTheme(s.theme || theme)
    }

    enhanceSelects()

    router.onNotFound(() => {
        router.navigate('/welcome', { replace: true })
    })

    router.onError(({ error }) => {
        const main = document.getElementById('view')
        if (main) {
            replace(main,
                h('div', { class: 'empty' },
                    h('div', { class: 'empty__title' }, '页面加载失败'),
                    h('div', { class: 'empty__desc' }, String(error && error.message || error))
                )
            )
        }
    })

    router.start()

    // 调试入口：控制台可用 __ln 直接查语法与状态
    window.__ln = { router, appStore, dev: createDevTools() }

    // 首帧渲染完成后再撤下遮罩（用 timeout 而不是 rAF：后台标签页里 rAF 不触发）
    setTimeout(hideBootLoader, 30)

    attachVerticalPopover()
}

bootstrap().catch((err) => {
    setBootLoaderText('启动失败')
    renderFatal(String(err && err.message || err))
    hideBootLoader()
})
