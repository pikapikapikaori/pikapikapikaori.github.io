import { docsifyClasses } from '../utils/constants.js'
import { clamp } from '../utils/common.js'
import { createEl, getAllEls, getElByClass, onListen, setAttrs, setCssVar, setData, toggleClass } from '../utils/dom.js'
import { video as icons } from '../utils/icons.js'
import { isEditable, isSingleKey } from '../utils/keyboard.js'
import { calLocalized } from '../utils/localization.js'
import { loadMedia } from './markdownHelper.js'

let videoPlayerOptions = {
    enable: false,
    localization: {
        play: 'Play',
        pause: 'Pause',
        replay: 'Replay',
        back: 'Skip back 15 seconds',
        forward: 'Skip forward 15 seconds',
        seek: 'Playback position',
        volume: 'Volume',
        mute: 'Mute',
        unmute: 'Unmute',
        fullscreen: 'Enter fullscreen',
        exitFullscreen: 'Exit fullscreen',
        picture: 'Enter picture-in-picture',
        exitPicture: 'Exit picture-in-picture',
        pictureActive: 'Playing in picture-in-picture',
        airPlay: 'Play via AirPlay',
        more: 'More playback options',
        speed: 'Playback speed',
        speedLabel: 'Playback speed {rate}×',
        loop: 'Loop',
        fullscreenError: 'Fullscreen is unavailable',
        pictureError: 'Picture-in-picture is unavailable',
        airPlayError: 'AirPlay is unavailable',
        playError: 'Unable to play the video'
    }
}

const autoHideDelayMs = 2500

export const videoPlayerClass = 'video-player'

const canHover = matchMedia('(hover: hover)')
const supportsProgressAttr = CSS.supports('width', 'attr(data-progress %)')
const playbackObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) entry.target.pause()
    }
})

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60)
    const remainder = Math.floor(seconds % 60)
    return String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0')
}

function labelControl(control, label, pressed) {
    setAttrs(control, { title: label, 'aria-label': label, 'aria-pressed': pressed })
}

function button(name, label, icon) {
    const el = createEl('button', {
        className: 'video-player-' + name,
        attrs: { type: 'button' }
    })
    el.append(createEl('span', { className: 'video-player-icon', html: icon }))
    labelControl(el, label)
    return el
}

function slider(label, max, step) {
    const el = createEl('input', { attrs: { type: 'range', min: 0, max, step } })
    labelControl(el, label)
    return el
}

function updateSlider(input, value, description) {
    input.value = value
    const progress = 100 * value / input.max
    setData(input, 'progress', progress)
    if (!supportsProgressAttr) setCssVar('--slider-progress', progress + '%', input)
    input.setAttribute('aria-valuetext', description)
}

function group(name, ...children) {
    const box = createEl('span', { className: 'video-player-' + name })
    box.append(...children)
    return box
}

function setupPlayer(video, text) {
    const center = button('center', text.play, icons.play)
    const full = button('fullscreen', text.fullscreen, icons.expand)
    const picture = button('picture', text.picture, icons.picture)
    const volume = slider(text.volume, 100, 1)
    const sound = button('sound', text.mute, icons.sound)
    const screen = group('screen', center, group('view', full, picture), group('audio', group('volume', volume), sound))

    const back = button('back', text.back, icons.back)
    const forward = button('forward', text.forward, icons.forward)
    const elapsed = createEl('time')
    const total = createEl('time')
    const seek = slider(text.seek, 1, 0.1)
    const preview = group('preview')
    preview.hidden = true
    const timeline = group('timeline', elapsed, group('seek', seek, preview), total)
    const airPlay = button('airplay', text.airPlay, icons.airPlay)
    const more = button('more', text.more, icons.more)
    const controls = group('controls', group('transport', back, forward), timeline, group('options', airPlay, more))

    const speeds = [0.5, 0.75, 1, 1.5, 2].map(rate => {
        const el = createEl('button', { text: rate + '×', attrs: { type: 'button', value: rate } })
        labelControl(el, window.$i18n.replace(text.speedLabel, { rate }))
        return el
    })
    const speedGroup = group('speeds', ...speeds)
    setAttrs(speedGroup, { role: 'group', 'aria-label': text.speed })
    const loop = createEl('input', { attrs: { type: 'checkbox' } })
    labelControl(loop, text.loop)
    loop.checked = video.loop
    const repeat = createEl('label')
    repeat.title = text.loop
    repeat.append(loop, text.loop)
    const menu = group('menu', text.speed, speedGroup, repeat)
    setMenuOpen(false)
    const notice = createEl('span', { className: 'video-player-notice', attrs: { role: 'status' } })
    const player = createEl('div', { className: videoPlayerClass })
    player.append(screen, controls, menu, notice)

    const dragPointers = new Set()
    const dragListeners = []
    let lastVolume = 100
    let noticeTimer
    let idleTimer

    async function hideNotice() {
        clearTimeout(noticeTimer)
        notice.inert = true
        await Promise.allSettled(notice.getAnimations().map(animation => animation.finished))
        if (notice.inert) notice.textContent = ''
    }

    function notify(message) {
        if (!video.isConnected) return
        clearTimeout(noticeTimer)
        notice.inert = false
        notice.textContent = message
        noticeTimer = setTimeout(hideNotice, autoHideDelayMs)
    }

    function syncControls() {
        clearTimeout(idleTimer)
        const hovering = canHover.matches && player.matches(':hover')
        const visible = center.disabled || dragPointers.size > 0 || hovering || player.matches(':has(:focus-visible, input:active)')
        if (!visible) {
            preview.hidden = true
            if (!menu.inert) setMenuOpen(false)
        }
        toggleClass(player, 'is-idle', !visible)
    }

    function showControls() {
        if (canHover.matches) return syncControls()
        clearTimeout(idleTimer)
        toggleClass(player, 'is-idle', false)
        if (!center.disabled && menu.inert && !dragPointers.size) idleTimer = setTimeout(syncControls, autoHideDelayMs)
    }

    function clearSliderDrag() {
        dragPointers.clear()
        for (const stop of dragListeners) stop()
        dragListeners.length = 0
    }

    function endSliderDrag(event) {
        if (event.type !== 'blur' && (!dragPointers.delete(event.pointerId) || dragPointers.size)) return
        clearSliderDrag()
        showControls()
    }

    function startSliderDrag(event) {
        if (event.button !== 0 || event.currentTarget.disabled) return
        if (!dragPointers.size) {
            dragListeners.push(onListen(window, 'pointerup', endSliderDrag, true))
            dragListeners.push(onListen(window, 'pointercancel', endSliderDrag, true))
            dragListeners.push(onListen(window, 'blur', endSliderDrag))
        }
        dragPointers.add(event.pointerId)
        showControls()
    }

    function syncPlaybackObserver() {
        if (video.paused || video.ended || isFullscreen() || inPicture()) playbackObserver.unobserve(video)
        else playbackObserver.observe(video)
    }

    function syncPlayButton() {
        const playing = !center.disabled && !video.paused && !video.ended
        const label = center.disabled ? text.playError : video.ended ? text.replay : video.paused ? text.play : text.pause
        if (center.title === label && center.getAttribute('aria-pressed') === String(playing)) return playing
        labelControl(center, label, playing)
        center.firstElementChild.innerHTML = center.disabled ? icons.playDisabled : playing ? icons.pause : icons.play
        return playing
    }

    function updatePlay() {
        const playing = syncPlayButton()
        syncPlaybackObserver()
        if (playing) showControls()
        else syncControls()
    }

    function setUnavailable(disabled) {
        const wasDisabled = center.disabled
        for (const el of [center, full, picture, sound, volume, airPlay, more, loop, ...speeds]) {
            el.disabled = disabled
        }
        setAttrs(video, { tabindex: disabled ? null : 0 })
        if (disabled) {
            clearSliderDrag()
            video.blur()
            preview.hidden = true
            toggleMenu(false)
            notify(text.playError)
        } else if (wasDisabled) hideNotice()
        updateTime()
        updatePlay()
    }

    async function togglePlay() {
        if (center.disabled) return
        if (!video.paused) return video.pause()
        loadMedia(video)
        try {
            await video.play()
        } catch (error) {
            if (center.disabled || error.name === 'AbortError') return
            if (video.error || error.name === 'NotSupportedError') setUnavailable(true)
            else notify(text.playError)
        }
    }

    function updateTime() {
        const ready = !center.disabled && Number.isFinite(video.duration) && video.duration > 0
        elapsed.textContent = formatTime(center.disabled ? 0 : video.currentTime)
        total.textContent = ready ? formatTime(video.duration) : '--:--'
        seek.disabled = !ready
        back.disabled = forward.disabled = !ready
        seek.max = ready ? video.duration : 1
        updateSlider(seek, ready ? video.currentTime : 0, elapsed.textContent + ' / ' + total.textContent)
    }

    function skip(seconds) {
        if (seek.disabled) return
        video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds))
        updateTime()
    }

    function volumePercent() {
        return Math.round(video.volume * 100)
    }

    function updateVolume() {
        const percent = volumePercent()
        const muted = video.muted || percent === 0
        const value = muted ? 0 : percent
        if (percent) lastVolume = percent
        updateSlider(volume, value, value + '%')
        if (sound.getAttribute('aria-pressed') === String(muted)) return
        labelControl(sound, muted ? text.unmute : text.mute, muted)
        sound.firstElementChild.innerHTML = muted ? icons.mute : icons.sound
    }

    function setVolume(percent) {
        // 连续按键可能早于上一档的 volumechange。
        if (percent <= 0) lastVolume = volumePercent() || lastVolume
        video.volume = clamp(percent, 0, 100) / 100
        video.muted = video.volume === 0
    }

    function toggleMute() {
        if (volumePercent() === 0) setVolume(lastVolume)
        else video.muted = !video.muted
    }

    function isFullscreen() {
        return document.fullscreenElement === player || document.webkitFullscreenElement === player || video.webkitDisplayingFullscreen === true
    }

    function updateFullscreen(event) {
        const active = isFullscreen()
        labelControl(full, active ? text.exitFullscreen : text.fullscreen, active)
        full.firstElementChild.innerHTML = active ? icons.contract : icons.expand
        syncPlaybackObserver()
        if (event) showControls()
    }

    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement === player) await document.exitFullscreen()
            else if (document.webkitFullscreenElement === player) document.webkitExitFullscreen()
            else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen()
            else if (player.requestFullscreen) await player.requestFullscreen()
            else if (player.webkitRequestFullscreen) player.webkitRequestFullscreen()
            else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
            else notify(text.fullscreenError)
        } catch {
            notify(text.fullscreenError)
        }
    }

    function inPicture() {
        return document.pictureInPictureElement === video || video.webkitPresentationMode === 'picture-in-picture'
    }

    function updatePicture() {
        const active = inPicture()
        const changed = picture.getAttribute('aria-pressed') !== String(active)
        labelControl(picture, active ? text.exitPicture : text.picture, active)
        syncPlaybackObserver()
        if (!changed || center.disabled) return
        if (active) notify(text.pictureActive)
        else if (notice.textContent === text.pictureActive) hideNotice()
    }

    async function togglePicture() {
        try {
            if (document.pictureInPictureElement === video) await document.exitPictureInPicture()
            else if (document.pictureInPictureEnabled && video.requestPictureInPicture) await video.requestPictureInPicture()
            else if (video.webkitSupportsPresentationMode?.('picture-in-picture')) {
                video.webkitSetPresentationMode(inPicture() ? 'inline' : 'picture-in-picture')
            } else notify(text.pictureError)
        } catch {
            notify(text.pictureError)
        }
    }

    function setMenuOpen(open) {
        menu.inert = !open
        more.setAttribute('aria-expanded', String(open))
        if (open) more.focus({ preventScroll: true })
    }

    function toggleMenu(open) {
        setMenuOpen(open)
        showControls()
    }

    function updateRate() {
        for (const el of speeds) {
            const current = Number(el.value) === video.playbackRate
            setAttrs(el, { 'aria-pressed': current, 'aria-disabled': current || null })
        }
    }

    onListen(video, 'click', function () {
        if (player.classList.contains('is-idle')) return showControls()
        if (!menu.inert) return toggleMenu(false)
        togglePlay()
    })
    onListen(center, 'click', togglePlay)
    onListen(back, 'click', () => skip(-15))
    onListen(forward, 'click', () => skip(15))
    onListen(seek, 'input', function () {
        video.currentTime = seek.valueAsNumber
        updateTime()
    })
    onListen(seek, 'pointermove', function (event) {
        if (seek.disabled) return
        const bounds = seek.getBoundingClientRect()
        const track = bounds.width - bounds.height
        const fraction = Math.min(1, Math.max(0, (event.clientX - bounds.left - bounds.height / 2) / track))
        setCssVar('--video-preview-position', bounds.height / 2 + fraction * track + 'px', preview)
        preview.textContent = formatTime(video.duration * fraction)
        preview.hidden = false
    })
    onListen(seek, 'pointerleave', () => { preview.hidden = true })
    onListen(volume, 'input', function () {
        setVolume(volume.valueAsNumber)
        updateVolume()
    })
    onListen(sound, 'click', toggleMute)
    onListen(full, 'click', toggleFullscreen)
    onListen(picture, 'click', togglePicture)
    onListen(airPlay, 'click', function () {
        if (!video.webkitShowPlaybackTargetPicker) return notify(text.airPlayError)
        try {
            video.webkitShowPlaybackTargetPicker()
        } catch {
            notify(text.airPlayError)
        }
    })

    onListen(more, 'click', () => toggleMenu(menu.inert))
    onListen(menu, 'click', function (event) {
        if (menu.inert || document.activeElement !== document.body) return
        const target = repeat.contains(event.target) ? loop : more
        target.focus({ preventScroll: true })
    })
    onListen(loop, 'change', () => { video.loop = loop.checked })
    for (const el of speeds) {
        onListen(el, 'click', function () {
            el.focus({ preventScroll: true })
            const rate = Number(el.value)
            if (rate === video.playbackRate) return
            video.defaultPlaybackRate = video.playbackRate = rate
            updateRate()
        })
    }

    function closeOutside(event) {
        // 点击画面时由 video 的 click 收起菜单，避免同一次点击切换播放。
        if (event.type === 'focusin' && event.target === video && !video.matches(':focus-visible')) return
        if (!menu.inert && !menu.contains(event.target) && !more.contains(event.target)) toggleMenu(false)
    }
    const stopOutside = onListen(document, 'click', closeOutside)
    const stopFocus = onListen(document, 'focusin', closeOutside)
    onListen(player, 'keydown', function (event) {
        if (center.disabled || video.controls || !isSingleKey(event)) return
        if (event.key === 'Escape' && !menu.inert) {
            event.preventDefault()
            toggleMenu(false)
            more.focus({ preventScroll: true })
            return
        }
        if (isEditable(event.target)) return
        const key = event.code
        const activate = key === 'Space' || key === 'Enter' || key === 'NumpadEnter'
        if (event.repeat && (activate || key === 'KeyM' || key === 'KeyF')) return event.preventDefault()
        if (activate && event.target !== video) return
        switch (key) {
            case 'Space':
            case 'NumpadEnter':
            case 'Enter': togglePlay(); break
            case 'ArrowLeft': skip(-15); break
            case 'ArrowRight': skip(15); break
            case 'ArrowUp': setVolume(volumePercent() + 5); break
            case 'ArrowDown': setVolume(volumePercent() - 5); break
            case 'KeyM': toggleMute(); break
            case 'KeyF': toggleFullscreen(); break
            default: return
        }
        event.preventDefault()
        showControls()
    })
    for (const name of ['pointerenter', 'pointerleave']) onListen(player, name, function (event) {
        if (event.pointerType !== 'touch') syncControls()
    })
    onListen(player, 'pointerdown', () => loadMedia(video), { once: true })
    onListen(player, 'focusin', function (event) {
        loadMedia(video)
        if (canHover.matches || event.target.matches(':focus-visible')) syncControls()
    })
    onListen(player, 'focusout', function (event) {
        if (player.contains(event.relatedTarget)) return
        // WebKit 触屏点按按钮时，视频会先失焦，等点击完成后由计时器收起控件。
        if (canHover.matches || event.relatedTarget) syncControls()
    })
    for (const input of [seek, volume]) {
        onListen(input, 'pointerdown', startSliderDrag)
        onListen(input, 'change', showControls)
    }
    for (const name of ['play', 'pause', 'ended']) onListen(video, name, updatePlay)
    onListen(video, 'seeked', syncPlayButton)
    onListen(video, 'loadedmetadata', function () {
        // WebKit 可能只读取元数据，停在第 0 秒时请求首帧。
        if (video.readyState === video.HAVE_METADATA && video.paused && !video.poster && video.currentTime === 0) {
            video.currentTime = 0
        }
    }, { once: true })
    for (const name of ['loadedmetadata', 'durationchange', 'timeupdate']) onListen(video, name, updateTime)
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) onListen(player, name, updateFullscreen)
    for (const name of ['webkitbeginfullscreen', 'webkitendfullscreen']) onListen(video, name, updateFullscreen)
    for (const name of ['enterpictureinpicture', 'leavepictureinpicture', 'webkitpresentationmodechanged']) onListen(video, name, updatePicture)
    onListen(video, 'volumechange', updateVolume)
    onListen(video, 'ratechange', updateRate)
    onListen(video, 'loadstart', () => setUnavailable(Boolean(video.error)))
    onListen(video, 'error', () => setUnavailable(true))

    setUnavailable(Boolean(video.error))
    updateVolume()
    updateRate()
    updateFullscreen()
    updatePicture()

    video.before(player)
    screen.prepend(video)
    video.controls = false
    return function () {
        playbackObserver.unobserve(video)
        stopOutside()
        stopFocus()
        clearSliderDrag()
        clearTimeout(idleTimer)
        clearTimeout(noticeTimer)
        video.pause()
        video.removeAttribute('src')
        video.load()
    }
}

function plugin(hook, vm) {
    if (!videoPlayerOptions.enable) return

    const players = new Map()
    hook.doneEach(function () {
        for (const [video, dispose] of players) {
            if (video.isConnected) continue
            dispose()
            players.delete(video)
        }

        const section = getElByClass(docsifyClasses.markdownSection)
        const text = calLocalized(videoPlayerOptions.localization, vm.route.path)
        for (const video of getAllEls('video[controls]', section)) {
            players.set(video, setupPlayer(video, text))
        }
    })
}

window.$docsify['videoPlayer'] = Object.assign(
    videoPlayerOptions,
    window.$docsify['videoPlayer']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
