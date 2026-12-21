import {
    addClass,
    createEl,
    getData,
    onListen,
    getEl,
    getAllEls,
    setData
} from '../utils/dom.js'

let controller = null

function petalSize(value) {
    return value / 16 + 'rem'
}

function petalSelector(className) {
    return String(className)
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(name => `.${name}`)
        .join('')
}

export function Sakura(selector, options = {}) {
    if (typeof selector === 'undefined') {
        throw new Error('No selector present. Define an element.')
    }

    this.el = getEl(selector)

    let defaults = {
        className: 'sakura',
        fallSpeed: 1,
        maxSize: 14,
        minSize: 10,
        delay: 1000,
        autoStart: true,
        colors: [{
            gradientColorStart: 'rgba(255, 183, 197, 0.9)',
            gradientColorEnd: 'rgba(255, 197, 208, 0.9)',
            gradientColorDegree: 120,
        },],
    }

    let extend = function extend(originalObj, newObj) {
        Object.keys(originalObj).forEach(function (key) {
            if (newObj && Object.prototype.hasOwnProperty.call(newObj, key)) {
                let origin = originalObj

                origin[key] = newObj[key]
            }
        })

        return originalObj
    }

    this.settings = extend(defaults, options)

    this.running = false
    this.petalFrame = null
    this.petalTimeout = null
    this.cleanupTimeout = null

    this.el.style.overflowX = 'hidden'

    function randomArrayElem(arr) {
        return arr[Math.floor(Math.random() * arr.length)]
    }

    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min
    }

    function elementInViewport(el) {
        let rect = el.getBoundingClientRect()

        return rect.top >= 0 && rect.left >= 0 && rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) && rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    }

    this.createPetal = () => {
        this.petalFrame = null

        if (!this.running) return

        let animationNames = {
            blowAnimations: ['blow-soft-left', 'blow-medium-left', 'blow-soft-right', 'blow-medium-right',],
            swayAnimations: ['sway-0', 'sway-1', 'sway-2', 'sway-3', 'sway-4', 'sway-5', 'sway-6', 'sway-7', 'sway-8',],
        }

        let blowAnimation = randomArrayElem(animationNames.blowAnimations)
        let swayAnimation = randomArrayElem(animationNames.swayAnimations)

        let fallTime = (document.documentElement.clientHeight * 0.007 + Math.round(Math.random() * 5)) * this.settings.fallSpeed

        let animationsArr = ['fall '.concat(fallTime, 's linear 0s 1'), ''.concat(blowAnimation, ' ').concat((fallTime > 30 ? fallTime : 30) - 20 + randomInt(0, 20), 's linear 0s infinite'), ''.concat(swayAnimation, ' ').concat(randomInt(2, 4), 's linear 0s infinite'),]
        let animations = animationsArr.join(', ')

        let petal = createEl('div')

        addClass(petal, this.settings.className)

        let height = randomInt(this.settings.minSize, this.settings.maxSize)
        let width = height - Math.floor(randomInt(0, this.settings.minSize) / 3)
        let color = randomArrayElem(this.settings.colors)

        petal.style.background = 'linear-gradient('.concat(color.gradientColorDegree, 'deg, ').concat(color.gradientColorStart, ', ').concat(color.gradientColorEnd, ')')
        petal.style.animation = animations
        const longRadius = randomInt(this.settings.maxSize, this.settings.maxSize + randomInt(0, 9))
        const shortRadius = randomInt(1, Math.floor(width / 4))
        petal.style.borderRadius = petalSize(longRadius) + ' ' + petalSize(shortRadius)
        petal.style.height = petalSize(height)
        petal.style.left = `calc(${Math.random() * 100}% - 6.25rem)`
        petal.style.marginTop = petalSize(-randomInt(15, 34))
        petal.style.width = petalSize(width)

        onListen(petal, 'animationend', function () {
            petal.remove()
        })

        onListen(petal, 'animationiteration', function () {
            if (!elementInViewport(petal)) {
                petal.remove()
            }
        })

        this.el.appendChild(petal)

        if (!this.running) return

        this.petalTimeout = window.setTimeout(() => {
            this.petalTimeout = null

            if (!this.running) return

            this.petalFrame = window.requestAnimationFrame(this.createPetal)
            setData(this.el, 'sakuraAnimId', this.petalFrame)
        }, this.settings.delay)
    }

    if (this.settings.autoStart) this.start()
}

Sakura.prototype.start = function () {
    if (this.running) return

    if (this.cleanupTimeout !== null) {
        window.clearTimeout(this.cleanupTimeout)
        this.cleanupTimeout = null
    }

    this.running = true
    this.petalFrame = window.requestAnimationFrame(this.createPetal)
    setData(this.el, 'sakuraAnimId', this.petalFrame)
}

Sakura.prototype.stop = function () {
    let graceful = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false

    this.running = false

    if (this.petalTimeout !== null) {
        window.clearTimeout(this.petalTimeout)
        this.petalTimeout = null
    }

    if (this.petalFrame !== null) {
        window.cancelAnimationFrame(this.petalFrame)
        this.petalFrame = null
    }

    let animId = getData(this.el, 'sakuraAnimId')

    if (animId) window.cancelAnimationFrame(animId)

    setData(this.el, 'sakuraAnimId', '')

    if (this.cleanupTimeout !== null) {
        window.clearTimeout(this.cleanupTimeout)
        this.cleanupTimeout = null
    }

    if (!graceful) {
        this.cleanupTimeout = window.setTimeout(() => {
            this.cleanupTimeout = null

            getAllEls(petalSelector(this.settings.className)).forEach(petal => petal.remove())
        }, this.settings.delay + 50)
    }
}

Sakura.prototype.isRunning = function () {
    return this.running
}

Sakura.prototype.toggle = function (force) {
    const next = typeof force === 'boolean' ? force : !this.isRunning()

    if (next) this.start()
    else this.stop()

    return this.isRunning()
}

Sakura.prototype.destroy = function () {
    this.running = false

    if (this.petalTimeout !== null) {
        window.clearTimeout(this.petalTimeout)
        this.petalTimeout = null
    }

    if (this.petalFrame !== null) {
        window.cancelAnimationFrame(this.petalFrame)
        this.petalFrame = null
    }

    if (this.cleanupTimeout !== null) {
        window.clearTimeout(this.cleanupTimeout)
        this.cleanupTimeout = null
    }

    let animId = getData(this.el, 'sakuraAnimId')

    if (animId) window.cancelAnimationFrame(animId)

    setData(this.el, 'sakuraAnimId', '')

    getAllEls(petalSelector(this.settings.className), this.el).forEach(petal => petal.remove())
}

export function createSakura(options = {}) {
    if (controller) return controller

    const settings = Object.assign({ autoStart: false }, options)

    const sakura = new Sakura('body', settings)

    controller = {
        start() {
            return sakura.start()
        },
        stop(graceful = true) {
            return sakura.stop(graceful)
        },
        isRunning() {
            return sakura.isRunning()
        },
        toggle(force) {
            const next = typeof force === 'boolean' ? force : !sakura.isRunning()

            if (next) sakura.start()
            else sakura.stop(true)

            return sakura.isRunning()
        },
        destroy() {
            sakura.destroy()
            controller = null
        }
    }

    return controller
}
