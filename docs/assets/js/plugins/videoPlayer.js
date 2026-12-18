import { docsifyClasses } from '../utils/constants.js'
import { createEl, getAllEls, getElByClass, onListen, setAttrs, setCssVar, setData, toggleClass } from '../utils/dom.js'
import { video as icons } from '../utils/icons.js'
import { isEditable, isSingleKey } from '../utils/keyboard.js'
import { calLocalized } from '../utils/localization.js'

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
        airPlay: 'Play via AirPlay',
        more: 'More playback options',
        speed: 'Playback speed',
        loop: 'Loop',
        fullscreenError: 'Fullscreen is unavailable',
        pictureError: 'Picture-in-picture is unavailable',
        airPlayError: 'AirPlay is unavailable',
        playError: 'Unable to play the video'
    }
}

export const videoPlayerClass = 'video-player'

const canHover = matchMedia('(hover: hover)')
const supportsProgressAttr = CSS.supports('width', 'attr(data-progress %)')

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60)
    const remainder = Math.floor(seconds % 60)
    return String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0')
}

function labelControl(control, label) {
    setAttrs(control, { title: label, 'aria-label': label })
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
    const play = button('play', text.play, icons.play)
    const forward = button('forward', text.forward, icons.forward)
    const elapsed = createEl('time')
    const total = createEl('time')
    const seek = slider(text.seek, 1, 0.1)
    const preview = group('preview')
    preview.hidden = true
    const timeline = group('timeline', elapsed, group('seek', seek, preview), total)
    const airPlay = button('airplay', text.airPlay, icons.airPlay)
    const more = button('more', text.more, icons.more)
    const controls = group('controls', group('transport', back, play, forward), timeline, group('options', airPlay, more))

    const speeds = [0.5, 0.75, 1, 1.5, 2].map(rate => createEl('button', {
        text: rate + '×',
        attrs: { type: 'button', value: rate }
    }))
    const loop = createEl('input', { attrs: { type: 'checkbox' } })
    labelControl(loop, text.loop)
    loop.checked = video.loop
    const repeat = createEl('label')
    repeat.append(loop, text.loop)
    const menu = group('menu', text.speed, group('speeds', ...speeds), repeat)
    menu.hidden = true
    more.setAttribute('aria-expanded', 'false')
    const notice = createEl('span', { className: 'video-player-notice', attrs: { role: 'status' } })
    const player = createEl('div', { className: videoPlayerClass })
    player.append(screen, controls, menu, notice)

    let lastVolume = video.volume || 1
    let noticeTimer
    let idleTimer

    function notify(message) {
        clearTimeout(noticeTimer)
        notice.textContent = message
        noticeTimer = setTimeout(() => { notice.textContent = '' }, 3200)
    }

    function syncControls() {
        clearTimeout(idleTimer)
        const visible = center.disabled || video.paused || video.ended || !menu.hidden ||
            (canHover.matches && player.matches(':hover')) || player.matches(':has(:focus-visible, input:active)')
        toggleClass(player, 'is-idle', !visible)
    }

    function showControls() {
        if (canHover.matches) return syncControls()
        clearTimeout(idleTimer)
        toggleClass(player, 'is-idle', false)
        if (!video.paused && menu.hidden) idleTimer = setTimeout(syncControls, 2600)
    }

    function updatePlay() {
        const label = center.disabled ? text.playError : video.ended ? text.replay : video.paused ? text.play : text.pause
        const icon = video.paused || center.disabled ? icons.play : icons.pause
        for (const el of [center, play]) {
            labelControl(el, label)
            el.firstElementChild.innerHTML = el === center && el.disabled ? icons.playDisabled : icon
        }
        showControls()
    }

    function updateSource() {
        const disabled = Boolean(video.error)
        for (const el of [center, play, full, picture, sound, volume, airPlay, more, loop, ...speeds]) {
            el.disabled = disabled
        }
        video.tabIndex = disabled ? -1 : 0
        if (disabled) {
            preview.hidden = true
            toggleMenu(false)
            notify(text.playError)
        } else {
            clearTimeout(noticeTimer)
            notice.textContent = ''
        }
        updateTime()
        updatePlay()
    }

    async function togglePlay() {
        if (center.disabled) return
        if (!video.paused) return video.pause()
        try {
            await video.play()
        } catch (error) {
            if (error.name !== 'AbortError') notify(text.playError)
        }
    }

    function updateTime() {
        const ready = !center.disabled && Number.isFinite(video.duration) && video.duration > 0
        elapsed.textContent = formatTime(video.currentTime)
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

    function updateVolume() {
        const muted = video.muted || !video.volume
        const value = muted ? 0 : Math.round(video.volume * 100)
        if (video.volume) lastVolume = video.volume
        updateSlider(volume, value, value + '%')
        labelControl(sound, muted ? text.unmute : text.mute)
        sound.firstElementChild.innerHTML = muted ? icons.mute : icons.sound
    }

    function setVolume(value) {
        video.volume = Math.max(0, Math.min(1, value))
        video.muted = video.volume === 0
    }

    function toggleMute() {
        if (video.volume === 0) setVolume(lastVolume)
        else video.muted = !video.muted
    }

    function isFullscreen() {
        return document.fullscreenElement === player || document.webkitFullscreenElement === player || video.webkitDisplayingFullscreen
    }

    function updateFullscreen() {
        const active = isFullscreen()
        labelControl(full, active ? text.exitFullscreen : text.fullscreen)
        full.firstElementChild.innerHTML = active ? icons.contract : icons.expand
        showControls()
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
        labelControl(picture, inPicture() ? text.exitPicture : text.picture)
        picture.setAttribute('aria-pressed', String(inPicture()))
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

    function toggleMenu(open) {
        menu.hidden = !open
        more.setAttribute('aria-expanded', String(open))
        if (open) more.focus({ preventScroll: true })
        showControls()
    }

    function updateRate() {
        for (const el of speeds) el.setAttribute('aria-pressed', String(Number(el.value) === video.playbackRate))
    }

    onListen(video, 'click', function () {
        if (player.classList.contains('is-idle')) return showControls()
        if (!menu.hidden) return toggleMenu(false)
        togglePlay()
    })
    onListen(center, 'click', togglePlay)
    onListen(play, 'click', togglePlay)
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
        setVolume(volume.valueAsNumber / 100)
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

    onListen(more, 'click', () => toggleMenu(menu.hidden))
    onListen(menu, 'click', function (event) {
        if (menu.hidden || document.activeElement !== document.body) return
        const target = repeat.contains(event.target) ? loop : more
        target.focus({ preventScroll: true })
    })
    onListen(loop, 'change', () => { video.loop = loop.checked })
    for (const el of speeds) {
        onListen(el, 'click', function () {
            video.defaultPlaybackRate = video.playbackRate = Number(el.value)
            toggleMenu(false)
            more.focus({ preventScroll: true })
        })
    }

    function closeOutside(event) {
        if (!menu.hidden && !menu.contains(event.target) && !more.contains(event.target)) toggleMenu(false)
    }
    const stopOutside = onListen(document, 'click', closeOutside)
    const stopFocus = onListen(document, 'focusin', closeOutside)
    onListen(player, 'keydown', function (event) {
        if (center.disabled || video.controls || !isSingleKey(event)) return
        if (event.key === 'Escape' && !menu.hidden) {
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
            case 'ArrowUp': setVolume(video.volume + 0.05); break
            case 'ArrowDown': setVolume(video.volume - 0.05); break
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
    onListen(player, 'focusin', function (event) {
        if (event.target.matches(':focus-visible')) syncControls()
    })
    onListen(player, 'focusout', function (event) {
        if (!player.contains(event.relatedTarget)) syncControls()
    })
    for (const input of [seek, volume]) onListen(input, 'change', showControls)
    for (const name of ['play', 'pause', 'ended']) onListen(video, name, updatePlay)
    for (const name of ['loadedmetadata', 'durationchange', 'timeupdate']) onListen(video, name, updateTime)
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) onListen(player, name, updateFullscreen)
    for (const name of ['webkitbeginfullscreen', 'webkitendfullscreen']) onListen(video, name, updateFullscreen)
    for (const name of ['enterpictureinpicture', 'leavepictureinpicture', 'webkitpresentationmodechanged']) onListen(video, name, updatePicture)
    onListen(video, 'volumechange', updateVolume)
    onListen(video, 'ratechange', updateRate)
    for (const name of ['loadstart', 'error']) onListen(video, name, updateSource)

    updateSource()
    updateVolume()
    updateRate()
    updatePicture()

    video.before(player)
    screen.prepend(video)
    video.controls = false
    return function () {
        stopOutside()
        stopFocus()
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
