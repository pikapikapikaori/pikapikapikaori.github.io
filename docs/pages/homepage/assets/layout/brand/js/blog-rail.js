import { createPin } from './scroll-pin.js'

const app = window.App
const utils = app.utils
const feed = app.feed

const follow = 0.16
const followEnd = 0.95
const rampStart = 0.62

function followFor(p) {
    const t = utils.clamp01((p - rampStart) / Math.max(0.0001, 1 - rampStart))
    return utils.lerp(follow, followEnd, t)
}

function renderPost(p) {
    const esc = utils.escapeHtml
    const title = esc(p.title)
    const label = p.cover ? ' title="' + title + '" aria-label="' + title + '"' : ''
    const img = p.cover
        ? '<img src="' + esc(p.cover) + '" alt="' + title + '" loading="lazy" ' +
        'decoding="async" referrerpolicy="no-referrer">'
        : ''

    return '<article class="post-card">' +
        '<a href="' + esc(p.link) + '"' + label + '>' +
        '<div class="post-cover">' + img + '</div>' +
        '<div class="post-body">' +
        (p.date ? '<time>' + esc(p.date) + '</time>' : '') +
        '<h3>' + title + '</h3>' +
        '<p>' + esc(p.excerpt) + (p.excerpt ? '…' : '') + '</p>' +
        '</div>' +
        '</a>' +
        '</article>'
}

export function createBlogRail(options) {
    const section = options.section
    const railBtns = options.railBtns || []
    const pins = options.pins

    const rail = section.querySelector('.rail')
    const wrap = section.querySelector('.rail-wrap')
    const sticky = section.querySelector('.shelf-sticky')
    const bar = section.querySelector('.rail-progress > span')
    const controls = new AbortController()

    let maxX = 0
    let pin = null
    let resizeObserver = null
    let loadSeq = 0
    let disposed = false

    function onCoverError(event) {
        const link = event.target.closest('.post-card a')
        if (!link) return
        link.removeAttribute('title')
        link.removeAttribute('aria-label')
        event.target.remove()
    }

    function sizeFn() {
        const last = rail.lastElementChild

        if (!last) {
            maxX = 0
        } else {
            const padRight = parseFloat(
                getComputedStyle(rail).paddingRight
            ) || 0
            const railLeft = rail.getBoundingClientRect().left
            const lastRight = last.getBoundingClientRect().right
            maxX = Math.max(
                0,
                (lastRight - railLeft + padRight) - wrap.clientWidth
            )
        }

        const on = maxX > 1
        section.classList.toggle('pin-on', on)

        return {
            total: on ? maxX : 0,
            height: sticky.offsetHeight + (on ? maxX : 0)
        }
    }

    function apply(p) {
        const x = p * maxX
        rail.style.transform = 'translate3d(' + (-x).toFixed(2) + 'px,0,0)'
        if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'
        section.classList.toggle('at-start', p <= 0.002)
        section.classList.toggle('at-end', p >= 0.998)
    }

    function cardStep() {
        const card = rail.firstElementChild
        if (!card) return 300
        const gap = parseFloat(getComputedStyle(rail).columnGap) || 16
        return card.getBoundingClientRect().width + gap
    }

    function attachControls() {
        const { signal } = controls
        for (const b of railBtns) {
            b.addEventListener('click', function () {
                pin.scrollTo(pin.destination + Number(b.dataset.dir) * cardStep())
            }, { signal })
        }

        rail.addEventListener('focusin', onFocusin, { signal })
        section.addEventListener('focusout', event => {
            if (!section.contains(event.relatedTarget)) pin.cancelScroll()
        }, { signal })
        window.addEventListener('wheel', pin.cancelScroll, { passive: true, signal })
        window.addEventListener('pointerdown', event => {
            if (!event.target.closest?.('.rail-btn')) pin.cancelScroll()
        }, { signal })
        window.addEventListener('keydown', event => {
            if (event.key === ' ' && event.target.closest?.('.rail-btn')) return
            if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) pin.cancelScroll()
        }, { signal })

        if (window.ResizeObserver) {
            resizeObserver = new ResizeObserver(function () {
                if (pin) pin.scheduleMeasure()
            })
            resizeObserver.observe(wrap)
        }
    }

    function onFocusin(e) {
        if (maxX <= 1 || !e.target.matches(':focus-visible')) return
        const card = e.target.closest('.post-card')
        if (!card) return

        pin.scrollTo(() => {
            const pad = parseFloat(getComputedStyle(rail).paddingLeft) || 0
            const min = card.offsetLeft + card.offsetWidth + pad - wrap.clientWidth
            const max = card.offsetLeft - pad
            return Math.min(max, Math.max(min, pin.destination))
        })
    }

    function doLoad(lang) {
        const ticket = ++loadSeq

        return feed.loadPosts(lang).then(function (posts) {
            if (disposed || ticket !== loadSeq) return

            rail.innerHTML = posts.map(renderPost).join('')

            if (pin) {
                pin.cancelScroll()
                pin.scheduleMeasure()
            } else {
                pin = createPin(section, apply, sizeFn, followFor)
                attachControls()
                if (pins) pins.push(pin)
            }
        })
    }

    rail.addEventListener('error', onCoverError, true)
    doLoad(app.i18n.get())

    return {
        reload: function (lang) {
            return doLoad(lang)
        },
        destroy: function () {
            disposed = true
            loadSeq++
            controls.abort()
            rail.removeEventListener('error', onCoverError, true)
            if (resizeObserver) resizeObserver.disconnect()
            if (pin) pin.destroy()
            rail.innerHTML = ''
            rail.style.transform = ''
            section.style.height = ''
            section.classList.remove('pin-on', 'at-start', 'at-end')
        }
    }
}
