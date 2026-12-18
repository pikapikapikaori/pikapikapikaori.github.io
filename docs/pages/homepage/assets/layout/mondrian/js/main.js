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
        let unsubscribeSlogan = null

        applyGrid(root)

        function flipLabel(card) {
            return App.i18n.t(card.classList.contains('flipped')
                ? 'common.flip.close'
                : 'common.flip.open')
        }

        function toggleFlip(card) {
            card.classList.toggle('flipped')
            const flipped = card.classList.contains('flipped')

            card.setAttribute('aria-pressed', flipped ? 'true' : 'false')
            card.setAttribute('aria-label', flipLabel(card))
        }

        function closeFlip(card) {
            card.classList.remove('flipped')
            card.setAttribute('aria-pressed', 'false')
            card.setAttribute('aria-label', flipLabel(card))
        }

        function onCardClick(card) {
            toggleFlip(card)
        }

        function onCardKey(card, event) {
            if (!App.utils.isSingleKey(event)) return
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                if (!event.repeat) toggleFlip(card)
            } else if (event.key === 'Escape' && card.classList.contains('flipped')) {
                closeFlip(card)
            }
        }

        function onClick(event) {
            const card = event.target.closest('[data-m-flip]')

            if (card && root.contains(card)) {
                onCardClick(card)
            } else {
                cards.forEach(closeFlip)
            }
        }

        function onKey(event) {
            const card = event.target.closest('[data-m-flip]')

            if (!card || !root.contains(card)) return

            onCardKey(card, event)
        }

        let lastTap = 0

        function onTouchStart(event) {
            const now = Date.now()

            if (now - lastTap < 300) event.preventDefault()
            lastTap = now
        }

        function pickSlogan() {
            if (!slogan) return

            const list = App.i18n.list('common.slogans')

            if (!list || !list.length) return

            slogan.innerHTML = list[Math.floor(Math.random() * list.length)]
        }

        const unsubscribe = App.i18n.onChange(function () {
            cards.forEach(function (card) {
                if (card.classList.contains('flipped')) {
                    card.setAttribute('aria-label', flipLabel(card))
                }
            })
        })

        pickSlogan()
        unsubscribeSlogan = App.i18n.onChange(pickSlogan)

        root.addEventListener('click', onClick)
        root.addEventListener('keydown', onKey)
        root.addEventListener('touchstart', onTouchStart, { passive: false })
        cards.forEach(function (card) {
            card.setAttribute('aria-pressed', 'false')
            card.setAttribute('aria-label', flipLabel(card))
        })

        return {
            unmount() {
                root.removeEventListener('click', onClick)
                root.removeEventListener('keydown', onKey)
                root.removeEventListener('touchstart', onTouchStart)
                unsubscribe()
                if (unsubscribeSlogan) unsubscribeSlogan()
            }
        }
    }
}
