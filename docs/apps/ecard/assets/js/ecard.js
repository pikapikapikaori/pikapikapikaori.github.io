const toggle = document.querySelector('.card button')
const message = document.getElementById('message')

function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open))
    toggle.setAttribute('aria-describedby', open ? 'inside' : 'cover')
    toggle.title = open ? 'Close birthday card' : 'Open birthday card'
    toggle.setAttribute('aria-label', toggle.title)
    message.setAttribute('aria-hidden', String(!open))
}

toggle.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') setOpen(true)
})
toggle.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') setOpen(false)
})
toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'))
document.addEventListener('pointerdown', event => {
    if (!toggle.contains(event.target)) setOpen(false)
})
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setOpen(false)
})
