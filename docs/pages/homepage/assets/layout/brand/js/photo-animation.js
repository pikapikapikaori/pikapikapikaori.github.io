import { createPin } from './scroll-pin.js'

const app = window.App
const utils = app.utils
const photos = app.photos

const photoConfig = {
    totalScreens: 6.875,

    phases: {
        flyIn: 0.24,
        zoom: 0.40
    },

    stackScaleMax: 1.7,

    entries: [
        { x: -180, y: -90, r: -26, s: 0.60 },
        { x: 170, y: -130, r: 22, s: 0.68 },
        { x: -195, y: 115, r: 16, s: 0.64 },
        { x: 185, y: 100, r: -20, s: 0.66 },
        { x: 12, y: -200, r: 12, s: 0.58 },
        { x: -150, y: -160, r: -18, s: 0.62 },
        { x: 155, y: 150, r: 14, s: 0.66 },
        { x: -165, y: 165, r: -14, s: 0.62 }
    ],

    entryStagger: 0.09,
    exitStagger: 0.10,
    stackOffset: { x: 3.2, y: 2.6, r: 2.2 },
    exitY: 108,
    magnetFlat: 0.30,
    followPhaseC: 0.09,
    followBlendRange: 0.06
}

const globalFollow = 0.16
const phaseCFollow = photoConfig.followPhaseC
const blendRange = photoConfig.followBlendRange
const zoomEnd = photoConfig.phases.zoom

function renderPhoto(ph, i) {
    const esc = utils.escapeHtml
    const ratio = ph.ratio || '16/9'
    const caption = esc(app.i18n.t('photo.caption.' + ph.id) || app.i18n.t('common.untitled'))
    const img = ph.src
        ? '<img src="' + esc(ph.src) + '" alt="' + caption + '" ' +
        'title="' + caption + '" aria-label="' + caption + '" ' +
        'loading="lazy" decoding="async" onerror="this.remove()">'
        : ''
    return '<figure class="photo-card" ' +
        'style="z-index:' + i + ';aspect-ratio:' + esc(ratio) + '">' +
        img +
        '<figcaption>' + caption + '</figcaption>' +
        '</figure>'
}

function followFor(targetP) {
    if (targetP <= zoomEnd) return globalFollow
    const blend = utils.clamp01((targetP - zoomEnd) / Math.max(0.0001, blendRange))
    return utils.lerp(globalFollow, phaseCFollow, blend)
}

export function createPhotoStack(options) {
    const section = options.section
    const pins = options.pins

    const sticky = section.querySelector('.shelf-sticky')
    const stack = section.querySelector('.photo-stack')
    const bar = section.querySelector('.rail-progress > span')

    let pin = null
    let resizeObserver = null

    let cards = []
    let n = 0
    let mid = 0
    let seg = 1
    let entries = []
    let stackPos = []
    let baseH = 300

    function rebuildDerived() {
        cards = [].slice.call(stack.querySelectorAll('.photo-card'))
        n = cards.length
        mid = (n - 1) / 2
        seg = n > 1 ? 1 / (n - 1) : 1

        entries = cards.map(function (_, i) {
            return photoConfig.entries[i % photoConfig.entries.length]
        })

        stackPos = cards.map(function (_, i) {
            return {
                x: (i - mid) * photoConfig.stackOffset.x,
                y: (i - mid) * photoConfig.stackOffset.y,
                r: (i - mid) * photoConfig.stackOffset.r
            }
        })
    }

    function sizeFn() {
        baseH = cards.length ? (cards[0].offsetHeight || 300) : 300

        const vh = sticky.offsetHeight || window.innerHeight
        const total = vh * photoConfig.totalScreens
        return { total: total, height: vh + total }
    }

    function apply(progress) {
        const endA = photoConfig.phases.flyIn
        const endB = photoConfig.phases.zoom

        const tA = utils.clamp01(progress / endA)
        const tB = utils.clamp01((progress - endA) / Math.max(0.0001, endB - endA))
        const tCraw = utils.clamp01((progress - endB) / Math.max(0.0001, 1 - endB))

        const tC = utils.magnetize(tCraw, n, photoConfig.magnetFlat)

        const stageScale = 1 + (photoConfig.stackScaleMax - 1) * utils.easeInOutCubic(tB)
        stack.style.transform = 'scale(' + stageScale.toFixed(4) + ')'

        for (let i = 0; i < n; i++) {
            const card = cards[i]
            const entry = entries[i]
            const sp = stackPos[i]

            let x, y, r, s

            if (i === 0) {
                x = sp.x; y = sp.y; r = sp.r; s = 1
            } else {
                const staggerA = (i - 1) * photoConfig.entryStagger
                const ltA = utils.clamp01((tA - staggerA) / Math.max(0.001, 1 - staggerA))
                const eA = utils.easeOutCubic(ltA)
                x = utils.lerp(entry.x, sp.x, eA)
                y = utils.lerp(entry.y, sp.y, eA)
                r = utils.lerp(entry.r, sp.r, eA)
                s = utils.lerp(entry.s, 1, eA)
            }

            if (i > 0) {
                const staggerB = (i - 1) * photoConfig.exitStagger
                const ltB = utils.clamp01((tB - staggerB) / Math.max(0.001, 1 - staggerB))
                y = utils.lerp(y, photoConfig.exitY, utils.easeInOutCubic(ltB))
            }

            if (i > 0 && tC > 0) {
                const start = (i - 1) * seg
                const ltC = utils.clamp01((tC - start) / seg)
                y = utils.lerp(photoConfig.exitY, 0, utils.easeInOutCubic(ltC))
            }

            const dx = x / 100 * baseH
            const dy = y / 100 * baseH

            card.style.transform =
                'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0) ' +
                'rotate(' + r.toFixed(3) + 'deg) ' +
                'scale(' + s.toFixed(4) + ')'
        }

        if (bar) bar.style.transform = 'scaleX(' + progress.toFixed(4) + ')'
    }

    function doRender() {
        stack.classList.remove('ready')

        const photoList = photos.list()
        stack.innerHTML = photoList.map(renderPhoto).join('')
        photos.preload()

        rebuildDerived()

        if (pin) {
            pin.measure()
        } else {
            pin = createPin(section, apply, sizeFn, followFor)
            if (pins) pins.push(pin)

            if (window.ResizeObserver) {
                resizeObserver = new ResizeObserver(function () {
                    pin.scheduleMeasure()
                })
                resizeObserver.observe(sticky)
            }
        }

        stack.classList.add('ready')
    }

    doRender()

    return {
        reload: function () {
            doRender()
        },
        destroy: function () {
            if (resizeObserver) resizeObserver.disconnect()
            if (pin) pin.destroy()
            stack.innerHTML = ''
            stack.style.transform = ''
            section.style.height = ''
            section.classList.remove('pin-on', 'at-start', 'at-end')
        }
    }
}
