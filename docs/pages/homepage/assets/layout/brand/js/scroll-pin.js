const utils = window.App.utils

const follow = 0.16
const rootMargin = '400px 0px'
const scrollDamping = 18

export function createPin(section, applyFn, sizeFn, followFn) {
    let total = 0
    let target = 0
    let current = 0
    let last = -1
    let running = false
    let visible = false
    let motion = null
    let rafId = 0
    let firstMeasure = true
    let disposed = false

    const getFollow = (typeof followFn === 'function')
        ? followFn
        : function () { return follow }

    const io = new IntersectionObserver(function (entries) {
        if (disposed) return

        entries.forEach(function (e) {
            visible = e.isIntersecting
            if (visible) start()
            else if (!motion) stop()
        })
    }, { rootMargin: rootMargin })

    function doMeasure() {
        if (disposed) return

        const r = sizeFn()
        total = r.total
        section.style.height = r.height > 0 ? r.height + 'px' : ''
        if (motion && total <= 1) cancelScroll()

        if (firstMeasure) {
            firstMeasure = false
            current = 0
            last = -1
            applyFn(0)
        } else if (motion) {
            scrollTo(motion.offset)
        } else {
            readTarget()
            current = target
            applyFn(current)
            last = current
        }
    }

    function readTarget() {
        if (disposed || total <= 1) { target = 0; return }
        const top = section.getBoundingClientRect().top
        target = utils.clamp01(-top / total)
    }

    function cancelScroll() {
        motion = null
        if (!visible) stop()
    }

    function scrollTo(offset) {
        if (disposed || total <= 1) return
        const x = typeof offset === 'function' ? offset() : offset
        const end = Math.max(0, Math.min(total, x))
        if (!motion) {
            const position = -section.getBoundingClientRect().top
            if (Math.abs(end - position) < 1) return
            motion = { position, velocity: 0, time: performance.now() }
            start()
        }
        motion.offset = offset
        motion.end = end
    }

    function advanceScroll(now) {
        // 临界阻尼让目标改变时的位置和速度都保持连续。
        const dt = Math.max(0, Math.min(0.05, (now - motion.time) / 1000))
        const distance = motion.position - motion.end
        const decay = Math.exp(-scrollDamping * dt)
        const step = (motion.velocity + scrollDamping * distance) * dt
        motion.time = now
        motion.position = motion.end + (distance + step) * decay
        motion.velocity = (motion.velocity - scrollDamping * step) * decay

        const done = Math.abs(motion.position - motion.end) < 0.5 && Math.abs(motion.velocity) < 5
        const offset = done ? motion.end : motion.position
        const top = window.scrollY + section.getBoundingClientRect().top
        // 平滑轨迹已逐帧算好，用 instant 立即应用当前帧的位置，避免反复启动原生平滑滚动。
        window.scrollTo({ top: top + offset, behavior: 'instant' })
        current = utils.clamp01(offset / total)
        if (done) cancelScroll()
    }

    function loop(now) {
        if (disposed || !running) return
        rafId = requestAnimationFrame(loop)

        if (motion) {
            advanceScroll(now)
        } else {
            readTarget()
            const diff = target - current
            if (Math.abs(diff) < 0.0002) current = target
            else current += diff * getFollow(target)
        }

        if (Math.abs(current - last) > 0.0001) {
            applyFn(current)
            last = current
        }
    }

    function start() {
        if (running) return
        running = true
        rafId = requestAnimationFrame(loop)
    }

    function stop() {
        running = false
        cancelAnimationFrame(rafId)
    }

    const onResize = utils.debounceRaf(doMeasure)

    io.observe(section)

    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    window.addEventListener('load', onResize)
    document.fonts.ready.then(function () {
        if (!disposed) doMeasure()
    })

    const api = {
        measure: doMeasure,
        scheduleMeasure: onResize,
        scrollTo,
        cancelScroll,
        get destination() {
            return motion ? motion.end : Math.max(0, Math.min(total, -section.getBoundingClientRect().top))
        },
        destroy: function () {
            disposed = true
            motion = null
            io.disconnect()
            stop()
            onResize.cancel()
            window.removeEventListener('resize', onResize)
            window.removeEventListener('orientationchange', onResize)
            window.removeEventListener('load', onResize)
            section.style.height = ''
        }
    }

    doMeasure()
    return api
}
