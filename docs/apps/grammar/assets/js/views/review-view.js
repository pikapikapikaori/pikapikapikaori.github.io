import { h, replace } from '../utils/dom.js'
import { appStore } from '../app-state.js'
import { getLanguage } from '../data/languages.js'
import { buildQueue, answer, createSessionStats } from '../services/review-service.js'
import { createParadigmTable } from '../components/paradigm-table.js'
import { posLabel } from '../models/word.js'
import { termsOf } from '../models/grammar.js'
import { bdiNode } from '../utils/bdi.js'
import { annotateBreves, setBreveVisible } from '../utils/breve.js'
import { createPageTools } from '../components/page-tools.js'
import { toast } from '../components/toast.js'
import { setBreadcrumbs } from '../utils/breadcrumbs.js'
import { loadGrammar, getParadigmTemplate } from '../services/grammar-service.js'

export default {
    needsUser: true,
    layout: 'shell',

    async mount(main, ctx) {
        const { userId, settings } = appStore.get()
        const lang = ctx.params.lang
        const language = getLanguage(lang)

        if (!language) {
            replace(main, h('div', { class: 'empty' }, '未知语言：' + lang))
            return
        }

        setBreadcrumbs([
            { label: '语言列表', href: '#/languages' },
            { label: language.name, href: `#/lang/${lang}/words` },
            { label: '复习' }
        ])

        const grammarDoc = await loadGrammar(lang)
        const order = (settings && settings.reviewOrder) || 'mastery-asc'
        const queue = await buildQueue(userId, lang, { order })
        if (!ctx.isCurrent()) return

        const statEl = h('div', { class: 'review-counts' })
        const headEl = h('div', { class: 'page-head page-head--display' },
            h('div', {},
                h('h1', { class: 'page-head__title' },
                    bdiNode(language.native, lang), ' · ', language.name),
                h('div', { class: 'page-head__sub' }, '复习')
            ),
            statEl
        )

        if (queue.length === 0) {
            statEl.hidden = true
            replace(main,
                headEl,
                h('div', { class: 'review-sheet review-sheet--empty' },
                    h('div', { class: 'empty' },
                        h('div', { class: 'empty__title' }, '暂无生词可复习'),
                        h('button', {
                            class: 'btn btn--primary',
                            type: 'button',
                            onclick: () => location.hash = `#/lang/${lang}/words`
                        }, '返回列表')
                    )
                )
            )
            return
        }

        const stats = createSessionStats(queue)
        const wrongWords = []
        let idx = 0
        let answering = false

        const barEl = h('div', { class: 'review-sheet__fill', style: { width: '0%' } })
        const faceWrap = h('div', { class: 'review-face', onclick: () => toggleFace(), title: '点击翻面' })

        const tools = createPageTools({
            lang,
            toRoman: null,
            anchorEl: main,
            onBreveChange: (on) => {
                setBreveVisible(on)
                annotateBreves(faceWrap, { selector: '.review-word, .review-done__lemma' })
            }
        })
        document.body.appendChild(tools.el)
        if (tools.isBreveOn()) setBreveVisible(true)
        let showBack = false
        const actionEl = h('div', { class: 'review-actions' })
        actionEl.addEventListener('click', (e) => {
            if (e.detail > 1) e.stopPropagation()
        }, true)
        actionEl.addEventListener('keydown', (e) => {
            if (e.repeat && e.key === 'Enter') e.preventDefault()
        })
        const hintEl = h('div', { class: 'review-hint' },
            h('kbd', {}, '空格'), '翻面',
            h('span', { class: 'review-hint__sep' }, '·'),
            h('kbd', {}, '←'), '记错',
            h('span', { class: 'review-hint__sep' }, '·'),
            h('kbd', {}, '→'), '记对'
        )

        replace(main,
            headEl,
            h('div', { class: 'review-sheet' },
                h('div', { class: 'review-sheet__bar', 'aria-hidden': 'true' }, barEl),
                faceWrap,
                actionEl
            ),
            hintEl
        )

        function renderStats() {
            const left = Math.max(0, stats.total - stats.done)
            replace(statEl,
                h('span', {},
                    h('b', { class: 'num' }, String(stats.done)), ' / ', String(stats.total),
                    left > 0 ? '' : ' · 已走完'),
                h('span', {},
                    '正确率 ',
                    stats.done ? `${Math.round(stats.accuracy * 100)}%` : '—')
            )
            barEl.style.width = `${Math.round((stats.progress || 0) * 100)}%`
        }

        function renderActions() {
            replace(actionEl,
                h('button', {
                    class: 'btn',
                    type: 'button',
                    'aria-keyshortcuts': 'ArrowLeft 1',
                    onclick: () => doAnswer(false)
                }, '← 记错'),
                h('button', {
                    class: 'btn btn--primary',
                    type: 'button',
                    'aria-keyshortcuts': 'ArrowRight 2',
                    onclick: () => doAnswer(true)
                }, '记对 →')
            )
        }

        function toggleFace() {
            if (!queue[idx]) return
            showBack = !showBack
            renderFace()
        }

        function renderFace() {
            const word = queue[idx]
            if (!word) return
            faceWrap.classList.remove('review-face--in')
            replace(faceWrap, showBack ? buildBack(word) : buildFront(word))
            annotateBreves(faceWrap, { selector: '.review-word, .review-done__lemma' })
            void faceWrap.offsetWidth
            faceWrap.classList.add('review-face--in')
        }

        function buildFront(word) {
            return h('div', { class: 'review-front' },
                h('div', { class: 'review-word' }, bdiNode(word.lemma, lang))
            )
        }

        function buildBack(word) {
            const t = termsOf(language, word.pos)
            const source = (word.meanings || []).filter((m) => (m.text || '').trim())
            const meanings = source.filter((m) => (m.source || 'manual') === 'manual')
            const list = meanings.length ? meanings : source

            const parts = [
                h('div', { class: 'review-section' },
                    h('div', { class: 'review-section__label' }, t.meanings),
                    list.length
                        ? h('ol', { class: 'review-meanings' },
                            ...list.map((m) => h('li', { class: 'review-meaning' },
                                bdiNode(m.text, m.lang === 'en' ? 'en' : 'zh')))
                        )
                        : h('div', { class: 'review-empty' }, t.emptyMeanings)
                )
            ]

            const tpl = getParadigmTemplate(grammarDoc, word.pos)
            const tables = []
            for (const tableTpl of tpl?.tables || []) {
                if (!word.paradigm || !word.paradigm[tableTpl.key]) continue
                const tbl = createParadigmTable(tableTpl, word.paradigm[tableTpl.key], {
                    lang,
                    mode: 'view',
                    showTitle: true
                })
                if (tbl) tables.push(tbl)
            }
            if (tables.length) {
                parts.push(h('div', { class: 'review-section review-section--table' },
                    h('div', { class: 'review-section__label' }, t.paradigmTable),
                    ...tables
                ))
            }

            return h('div', { class: 'review-back' }, ...parts)
        }

        function renderCard() {
            if (!queue[idx]) { renderDone(); return }
            showBack = false
            hintEl.hidden = false
            renderFace()
        }

        async function doAnswer(correct) {
            const word = queue[idx]
            if (!word || answering) return
            answering = true
            try {
                await answer(word.id, correct)
            } catch (err) {
                toast.error(`保存失败：${err.message}`)
                return
            } finally {
                answering = false
            }
            if (!correct) wrongWords.push(word)
            stats.record(correct)
            idx += 1
            renderStats()
            if (idx >= queue.length) renderDone()
            else renderCard()
        }

        function renderDone() {
            hintEl.hidden = true
            showBack = false
            faceWrap.classList.remove('review-face--in')
            faceWrap.removeAttribute('title')
            faceWrap.classList.add('review-face--done')
            replace(faceWrap,
                h('div', { class: 'review-done' },
                    h('div', { class: 'review-done__title' }, '本轮完成'),
                    h('div', { class: 'review-done__stats' },
                        `共 ${stats.done} 张 · 正确 ${stats.correct} · 错误 ${stats.wrong}`
                    ),
                    wrongWords.length
                        ? h('div', { class: 'review-done__wrong' },
                            h('div', { class: 'review-done__wrong-title' }, '这轮记错的词'),
                            ...wrongWords.map((w) => h('button', {
                                class: 'review-done__word',
                                type: 'button',
                                onclick: () => { location.hash = `#/lang/${lang}/words/${w.id}` }
                            },
                            h('span', { class: 'review-done__lemma' }, bdiNode(w.lemma, lang)),
                            h('span', { class: 'review-done__pos' }, posLabel(w.pos))
                            ))
                        )
                        : null
                )
            )
            replace(actionEl,
                h('button', {
                    class: 'btn', type: 'button',
                    onclick: () => location.hash = `#/lang/${lang}/words`
                }, '返回列表'),
                h('button', {
                    class: 'btn btn--primary', type: 'button',
                    onclick: () => location.reload()
                }, '再来一轮')
            )
        }

        function onKey(e) {
            if (e.defaultPrevented || e.isComposing || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
            if (e.target.isContentEditable || e.target.closest?.('a, button, input, textarea, select, [role="button"], [role="dialog"]')) return

            switch (e.key) {
                case ' ':
                case 'Spacebar':
                    e.preventDefault()
                    toggleFace()
                    break
                case 'ArrowLeft':
                case '1':
                    e.preventDefault()
                    doAnswer(false)
                    break
                case 'ArrowRight':
                case '2':
                    e.preventDefault()
                    doAnswer(true)
                    break
            }
        }
        document.addEventListener('keydown', onKey)

        renderStats()
        renderActions()
        renderCard()

        return () => {
            document.removeEventListener('keydown', onKey)
            tools?.destroy()
            setBreveVisible(false)
        }
    }
}
