const grid = {
    columns: 10,
    rows: 10,
    areas: [
        'white-left white-left red red red red red red red red',
        'white-left white-left red red red red red red red red',
        'white-left white-left red red red red red red red red',
        'white-left white-left red red red red red red red red',
        'white-2 white-2 red red red red red red red red',
        'white-2 white-2 red red red red red red red red',
        'white-2 white-2 red red red red red red red red',
        'white-2 white-2 red red red red red red red red',
        'blue blue white-main white-main white-main white-main white-main white-main white-main white-small',
        'blue blue white-main white-main white-main white-main white-main white-main white-main yellow'
    ]
}

function applyGrid(root) {
    const gridEl = root.querySelector('.mondrian-grid')
    if (!gridEl) return

    gridEl.style.setProperty('--m-grid-columns', String(grid.columns))
    gridEl.style.setProperty('--m-grid-rows', String(grid.rows))
    gridEl.style.setProperty('--m-grid-areas', grid.areas.map(function (row) {
        return '"' + row + '"'
    }).join(' '))
}

export default {
    mount(root) {
        const App = window.App
        const cards = [].slice.call(root.querySelectorAll('[data-m-flip]'))
        const slogan = root.querySelector('[data-slogan]')
        let preview = null
        applyGrid(root)

        function syncFlip(card) {
            const pinned = card.classList.contains('flipped')
            const flipped = card === preview || pinned
            const action = pinned ? 'close' : flipped ? 'pin' : 'open'
            card.setAttribute('aria-pressed', flipped)
            card.setAttribute('aria-description', App.i18n.t('common.flip.' + action))
            card.querySelector('.m-front').setAttribute('aria-hidden', flipped)
            card.querySelector('.m-back').setAttribute('aria-hidden', !flipped)
        }

        function toggleFlip(card) {
            preview = null
            card.classList.toggle('flipped')
            syncFlip(card)
        }

        function closeFlip(card) {
            if (preview === card) preview = null
            card.classList.remove('flipped')
            syncFlip(card)
        }

        function onPointerEnter(event) {
            if (event.pointerType !== 'mouse') return
            preview = event.currentTarget
            syncFlip(preview)
        }

        function onPointerLeave(event) {
            if (event.pointerType !== 'mouse' || event.currentTarget !== preview) return
            preview = null
            syncFlip(event.currentTarget)
        }

        function onClick(event) {
            const card = event.target.closest('[data-m-flip]')

            if (card && root.contains(card)) {
                toggleFlip(card)
            } else {
                cards.forEach(closeFlip)
            }
        }

        function onKey(event) {
            if (!App.utils.isSingleKey(event)) return
            if (event.key === 'Escape') return cards.forEach(closeFlip)
            if (event.key !== 'Enter' && event.key !== ' ') return
            const card = event.target.closest('[data-m-flip]')
            if (!card || !root.contains(card)) return
            event.preventDefault()
            if (!event.repeat) toggleFlip(card)
        }

        function pickSlogan() {
            if (!slogan) return

            const list = App.i18n.list('common.slogans')

            if (!list || !list.length) return

            slogan.innerHTML = list[Math.floor(Math.random() * list.length)]
        }

        function syncLabels() {
            pickSlogan()
            cards.forEach(syncFlip)
        }

        syncLabels()
        const unsubscribe = App.i18n.onChange(syncLabels)

        cards.forEach(function (card) {
            card.addEventListener('pointerenter', onPointerEnter)
            card.addEventListener('pointerleave', onPointerLeave)
        })
        root.addEventListener('click', onClick)
        document.addEventListener('keydown', onKey)

        return {
            unmount() {
                cards.forEach(function (card) {
                    card.removeEventListener('pointerenter', onPointerEnter)
                    card.removeEventListener('pointerleave', onPointerLeave)
                })
                root.removeEventListener('click', onClick)
                document.removeEventListener('keydown', onKey)
                unsubscribe()
            }
        }
    }
}
