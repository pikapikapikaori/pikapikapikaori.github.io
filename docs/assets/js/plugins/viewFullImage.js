import { calLocalized } from '../utils/localization.js'
import { docsifyClasses } from '../utils/constants.js'
import { arrow } from '../utils/icons.js'
import { bindPaginationKeys, isComposing, isSingleKey, pageActions, paginationTarget } from '../utils/keyboard.js'
import { multiImagesContainerSectionClass } from './replaceHtmlAnnotation.js'
import { tocPageDisplayAClass } from './tocPage.js'
import {
    onListen,
    offListen,
    addClass,
    removeClass,
    hasClass,
    createEl,
    getAllEls,
    getEl,
    getElById,
    getElByClass,
    setAttrs,
    setStyleProperty
} from '../utils/dom.js'

let viewFullImageOptions = {
    enable: false,
    localization: {
        imageGroup: 'Image gallery',
        viewImage: 'Enlarge image: {name}',
        prevImage: 'Previous image',
        nextImage: 'Next image',
        closeViewer: 'Close image viewer'
    }
}

const imageIds = {
    viewer: 'view-full-image-span',
    left: 'view-full-image-span-inner-left-div',
    right: 'view-full-image-span-inner-right-div',
    image: 'view-full-image-span-inner-img-div',
    counter: 'view-full-image-span-inner-text-div',
}

export const imageButtonClass = 'view-image-button'
export const imageCaptionClass = 'img-caption'
export const ignoreViewFullImageClass = 'ignore-view-full-image-img'

export const viewImageEvent = 'view-image'
export const imageViewerOpenClass = 'image-viewer-open'

let isIgnoredExternalImage

export function setExternalImageFilter(filter) {
    isIgnoredExternalImage = filter
}

function setupImageCaption(img, media) {
    if (img.matches('.emoji, [data-no-caption]')) return

    const title = img.getAttribute('title')
    const single = media.parentNode.childNodes.length === 1
    if (!single && title === null) return

    const wrapper = single ? createEl('center') : createEl('div', { className: 'view-image-inline' })
    media.replaceWith(wrapper)
    wrapper.append(media)
    if (title !== null) {
        wrapper.append(createEl('br'), createEl('div', { className: imageCaptionClass, text: title }))
    }
}

function isInteractiveImage(img) {
    return img.closest('a, button, summary, [role="button"], [role="link"]')
}

function isIgnoredImage(img) {
    return hasClass(img, ignoreViewFullImageClass) ||
        img.className.includes('emoji') ||
        isInteractiveImage(img)
}

function plugin(hook, vm) {
    if (!viewFullImageOptions.enable) return

    let curImg = undefined
    let opener = null

    const tarImageLeft = '10%'

    const keyframeDuration = 150
    const keyframeEasing = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
    const zoomTiming = { easing: keyframeEasing }
    const tarImageLeftStart = '-90%'
    const tarImageRightStart = '110%'

    let scrollLocked = false
    let lockWindowY = 0
    let lockContentY = 0

    let switchImage = null
    let stopImageKeys
    let closeFullImage = null

    let wheelSwitchTimer = null
    let wheelSwitchAccumulated = 0
    const wheelSwitchCooldownMs = 900
    const wheelSwitchThreshold = 20

    function preventWheel(e) {
        e.preventDefault()

        if (wheelSwitchTimer !== null) return

        const absX = Math.abs(e.deltaX)
        const absY = Math.abs(e.deltaY)
        if (absX === 0 && absY === 0) return

        const dominant = absX > absY ? absX : absY
        wheelSwitchAccumulated += dominant

        if (wheelSwitchAccumulated < wheelSwitchThreshold) return

        wheelSwitchAccumulated = 0

        const delta = absX > absY ? e.deltaX : e.deltaY
        switchImage(delta < 0 ? pageActions.prev : pageActions.next)

        wheelSwitchTimer = setTimeout(() => {
            wheelSwitchTimer = null
            wheelSwitchAccumulated = 0
        }, wheelSwitchCooldownMs)
    }

    function preventTouchMove(e) {
        e.preventDefault()
    }

    function closeOnEscape(e) {
        if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
        const close = isSingleKey(e) && !e.repeat
        // Prevent the dialog's native cancel from bypassing the shortcut check.
        e.preventDefault()
        if (!close) return
        e.stopPropagation()
        closeFullImage()
    }

    function lockScroll() {
        if (scrollLocked) return

        const content = getElByClass(docsifyClasses.content)
        lockWindowY = window.scrollY || document.documentElement.scrollTop || 0
        lockContentY = content ? content.scrollTop : 0
        scrollLocked = true

        onListen(window, 'wheel', preventWheel, { passive: false })
        onListen(window, 'touchmove', preventTouchMove, { passive: false })
        stopImageKeys = bindPaginationKeys(window, switchImage)
        onListen(window, 'keydown', closeOnEscape, true)

        addClass(document.body, imageViewerOpenClass)
    }

    function unlockScroll(restoreScroll) {
        if (!scrollLocked) return
        scrollLocked = false

        offListen(window, 'wheel', preventWheel)
        offListen(window, 'touchmove', preventTouchMove)
        stopImageKeys()
        offListen(window, 'keydown', closeOnEscape, true)

        clearTimeout(wheelSwitchTimer)
        wheelSwitchTimer = null
        wheelSwitchAccumulated = 0

        if (restoreScroll) {
            const content = getElByClass(docsifyClasses.content)
            if (window.scrollY !== lockWindowY) window.scrollTo(0, lockWindowY)
            if (content && content.scrollTop !== lockContentY) content.scrollTop = lockContentY
        }

        removeClass(document.body, imageViewerOpenClass)
    }

    function animateBackdrop(viewer) {
        const filter = 'backdropFilter' in viewer.style ? 'backdropFilter' : 'webkitBackdropFilter'
        // 结束帧留空，让背景色和模糊程度沿用当前主题的样式。
        return viewer.animate([
            { backgroundColor: 'transparent', [filter]: 'none' },
            {},
        ], { ...zoomTiming, fill: 'backwards' })
    }

    function animateImageZoom(img, button, opening) {
        const source = img.getBoundingClientRect()
        if (!img.naturalWidth || !img.naturalHeight || !source.width || !source.height) return

        // cover 和 contain 不能直接插值。把两端的图片尺寸换算成像素，保留原图比例。
        function frame(rect, fit, position) {
            const scale = fit === 'cover' ? Math.max : Math.min
            const ratio = scale(rect.width / img.naturalWidth, rect.height / img.naturalHeight)
            return {
                top: rect.top + 'px',
                left: rect.left + 'px',
                width: rect.width + 'px',
                height: rect.height + 'px',
                backgroundSize: img.naturalWidth * ratio + 'px auto',
                backgroundPosition: position,
            }
        }

        const style = getComputedStyle(img)
        const thumbnail = frame(source, style.objectFit, style.objectPosition)
        const full = frame(button.getBoundingClientRect(), 'contain', 'center')
        if (opening && style.filter !== 'none') {
            thumbnail.filter = style.filter
            full.filter = 'none'
        }

        // 封面入场缩放尚未结束时，按钮会裁掉图片超出边界的部分。
        const parent = img.parentElement
        if (getComputedStyle(parent).overflow === 'hidden') {
            const bounds = parent.getBoundingClientRect()
            const inset = [bounds.top - source.top, source.right - bounds.right,
                source.bottom - bounds.bottom, bounds.left - source.left]
            thumbnail.clipPath = 'inset(' + inset.map(value => Math.max(0, value) + 'px').join(' ') + ')'
            full.clipPath = 'inset(0px)'
        }

        return button.animate(opening ? [thumbnail, full] : [full, thumbnail], {
            ...zoomTiming,
            fill: opening ? 'none' : 'forwards',
        })
    }

    function createImageSwitchKeyframe(tarEl, direction, oldBackground, newBackground) {
        if (direction) {
            tarEl.animate(
                [
                    {
                        left: tarImageLeft,
                        opacity: 1,
                        backgroundImage: oldBackground,
                    },
                    {
                        left: tarImageRightStart,
                        opacity: 1,
                        backgroundImage: oldBackground,
                        offset: 0.45,
                    },
                    {
                        left: tarImageRightStart,
                        opacity: 0,
                        backgroundImage: oldBackground,
                        offset: 0.47,
                    },
                    {
                        left: tarImageLeftStart,
                        opacity: 0,
                        backgroundImage: oldBackground,
                        offset: 0.48,
                    },
                    {
                        left: tarImageLeftStart,
                        opacity: 0,
                        backgroundImage: newBackground,
                        offset: 0.53,
                    },
                    {
                        left: tarImageLeftStart,
                        opacity: 1,
                        backgroundImage: newBackground,
                        offset: 0.55,
                    },
                    {
                        left: tarImageLeft,
                        opacity: 1,
                        backgroundImage: newBackground,
                    },
                ],
                {
                    duration: keyframeDuration * 3,
                    easing: keyframeEasing,
                },
            )
        }
        else {
            tarEl.animate(
                [
                    {
                        left: tarImageLeft,
                        opacity: 1,
                        backgroundImage: oldBackground,
                    },
                    {
                        left: tarImageLeftStart,
                        opacity: 1,
                        backgroundImage: oldBackground,
                        offset: 0.45,
                    },
                    {
                        left: tarImageLeftStart,
                        opacity: 0,
                        backgroundImage: oldBackground,
                        offset: 0.47,
                    },
                    {
                        left: tarImageRightStart,
                        opacity: 0,
                        backgroundImage: oldBackground,
                        offset: 0.48,
                    },
                    {
                        left: tarImageRightStart,
                        opacity: 0,
                        backgroundImage: newBackground,
                        offset: 0.53,
                    },
                    {
                        left: tarImageRightStart,
                        opacity: 1,
                        backgroundImage: newBackground,
                        offset: 0.55,
                    },
                    {
                        left: tarImageLeft,
                        opacity: 1,
                        backgroundImage: newBackground,
                    },
                ],
                {
                    duration: keyframeDuration * 3,
                    easing: keyframeEasing,
                },
            )
        }
    }

    hook.mounted(function () {
        // Docsify 单独请求封面，可能在正文的 doneEach 之后才插入图片。
        const cover = getElByClass('cover-main')
        if (cover) new MutationObserver(() => updateImageLabels(cover)).observe(cover, { childList: true })

        const viewer = createEl('dialog', { attrs: { id: imageIds.viewer } })

        const previousButton = createEl('button', { attrs: { id: imageIds.left, type: 'button' }, html: arrow.prev })
        const nextButton = createEl('button', { attrs: { id: imageIds.right, type: 'button' }, html: arrow.next })
        const imageButton = createEl('button', { attrs: { id: imageIds.image, type: 'button', autofocus: '' } })
        const counter = createEl('div', { attrs: { id: imageIds.counter, role: 'status' } })

        viewer.append(previousButton, nextButton, imageButton, counter)
        document.body.appendChild(viewer)

        function collectImages() {
            return getAllEls(`.${imageButtonClass} img`)
        }

        function updateNavigation(imgArray, index) {
            const focused = document.activeElement
            const keyboardFocus = (focused === previousButton || focused === nextButton) && focused.matches(':focus-visible')
            previousButton.disabled = index <= 0
            nextButton.disabled = index < 0 || index >= imgArray.length - 1
            if (keyboardFocus && focused.disabled) {
                imageButton.focus({ preventScroll: true })
            }
        }
        updateNavigation([], -1)

        function updateCounter(index, count) {
            const description = createEl('span', { className: 'image-description', text: curImg.alt + ' ' })
            counter.replaceChildren(description, (index + 1) + ' / ' + count)
        }

        let zoom
        let backdrop
        let closing = false

        function showImage(images, index, direction) {
            zoom?.cancel()
            zoom = null
            const img = images[index]
            curImg = img
            img.dispatchEvent(new CustomEvent(viewImageEvent, { bubbles: true, detail: { images, index } }))

            function displayImage() {
                if (img !== curImg || closing) return
                const previous = imageButton.style.backgroundImage
                const next = 'url("' + (img.currentSrc || img.src) + '")'
                setStyleProperty(imageButton, 'background-image', next)
                if (direction !== undefined) createImageSwitchKeyframe(imageButton, direction, previous, next)
            }

            if (!img.currentSrc && (img.srcset || img.closest('picture'))) {
                onListen(img, 'load', displayImage, { once: true })
            } else displayImage()
            updateCounter(index, images.length)
            updateNavigation(images, index)
        }

        switchImage = function (action) {
            if (closing) return

            const imgArray = collectImages()
            if (imgArray.length <= 1) return

            const index = imgArray.indexOf(curImg)
            if (index < 0) return

            const next = paginationTarget(action, index + 1, imgArray.length) - 1
            if (next !== index) showImage(imgArray, next, next < index)
        }

        function resetViewer(restoreScroll, restoreFocus) {
            closing = false
            if (zoom) zoom.onfinish = null
            zoom = null
            backdrop.cancel()
            backdrop = null
            curImg = undefined
            updateNavigation([], -1)
            viewer.close()
            imageButton.getAnimations().forEach(animation => animation.cancel())
            setStyleProperty(imageButton, 'background-image', '')
            counter.textContent = ''
            unlockScroll(restoreScroll)
            if (restoreScroll && opener?.isConnected) {
                if (restoreFocus) opener.focus({ preventScroll: true })
                else opener.blur()
            }
            opener = null
        }

        function closeViewer(restoreFocus = true) {
            if (!curImg || closing) return

            const hash = window.location.hash
            const finish = () => resetViewer(window.location.hash === hash, restoreFocus)
            closing = true
            if (zoom?.playState === 'running') {
                if (!zoom.currentTime) return finish()
                zoom.effect.updateTiming({ fill: 'both' })
                zoom.reverse()
            } else {
                imageButton.getAnimations().forEach(animation => animation.cancel())
                zoom = animateImageZoom(curImg, imageButton, false)
                if (!zoom) return finish()
            }
            backdrop.reverse()
            zoom.onfinish = finish
        }

        onListen(window, 'hashchange', () => {
            if (curImg) resetViewer(false)
        })

        onListen(viewer, 'cancel', event => {
            if (event.defaultPrevented) return
            event.preventDefault()
            closeViewer()
        })
        onListen(window, 'keydown', event => {
            if (!viewer.open || event.defaultPrevented || isComposing(event)) return
            if (event.altKey || event.ctrlKey || event.metaKey) return

            const scrollBySpace = event.key === ' ' && !event.target.matches?.('button:enabled')
            if (scrollBySpace || ['PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
                event.preventDefault()
                return
            }
            if (event.key !== 'Tab') return

            const buttons = getAllEls('button:enabled', viewer)
            const index = buttons.indexOf(document.activeElement)
            const next = event.shiftKey ? Math.max(0, index) - 1 : index + 1
            event.preventDefault()
            buttons[(next + buttons.length) % buttons.length].focus()
        })

        onListen(document, 'click', event => {
            const button = event.target.closest(`.${imageButtonClass}`)
            if (!button || viewer.open) return

            opener = button
            const images = collectImages()
            showImage(images, images.indexOf(getEl('img', button)))
            lockScroll()
            viewer.showModal()
            if (event.detail > 0) imageButton.blur()

            const fast = getComputedStyle(viewer).getPropertyValue('--global-transition-duration-fast').trim()
            const duration = parseFloat(fast) || 0
            zoomTiming.duration = fast.endsWith('ms') ? duration : duration * 1000
            zoom = animateImageZoom(curImg, imageButton, true)
            backdrop = animateBackdrop(viewer)
        })

        closeFullImage = closeViewer

        onListen(viewer, 'click', function (e) {
            if (e.target === viewer || e.target === imageButton) closeViewer(e.detail === 0)
        })

        let touchStartX, touchEndX

        onListen(viewer, 'touchstart', function (e) {
            touchStartX = e.targetTouches[0].pageX
        })

        onListen(viewer, 'touchend', function (e) {
            touchEndX = e.changedTouches[0].pageX

            if (touchEndX - touchStartX > 40) {
                switchImage(pageActions.prev)
            }
            else if (touchEndX - touchStartX < -40) {
                switchImage(pageActions.next)
            }
        })

        onListen(previousButton, 'click', function () {
            switchImage(pageActions.prev)
        })
        onListen(nextButton, 'click', function () {
            switchImage(pageActions.next)
        })
    })

    function setupImages(text) {
        const root = getElByClass(docsifyClasses.markdownSection)
        if (!root) return

        for (const img of getAllEls('img', root)) {
            const media = img.closest('picture') || img
            setupImageCaption(img, media)
            if (isIgnoredExternalImage?.(img)) addClass(img, ignoreViewFullImageClass)
            if (isIgnoredImage(img)) continue

            const label = window.$i18n.replace(text.viewImage, { name: img.alt })
            const button = createEl('button', {
                className: imageButtonClass,
                attrs: { type: 'button', title: label, 'aria-label': label }
            })
            const width = img.getAttribute('width')
            if (width?.endsWith('%')) setStyleProperty(button, 'width', width)

            media.replaceWith(button)
            button.appendChild(media)
        }

        for (const group of getAllEls(`.${multiImagesContainerSectionClass}`, root)) {
            const buttons = getAllEls(`.${imageButtonClass}`, group)
            if (buttons.length < 2) continue

            setAttrs(group, { role: 'toolbar', 'aria-label': text.imageGroup })
            buttons.forEach((button, index) => { button.tabIndex = index ? -1 : 0 })
            bindPaginationKeys(group, (action, event) => {
                const index = buttons.indexOf(event.target)
                const next = paginationTarget(action, index + 1, buttons.length, true) - 1
                event.target.tabIndex = -1
                const button = buttons[next]
                button.tabIndex = 0
                button.focus()
            }, event => buttons.includes(event.target))
        }
    }

    function updateImageLabels(root) {
        for (const image of getAllEls('img[alt]', root)) {
            if (image.matches(`a.${tocPageDisplayAClass} img[aria-hidden="true"]`)) continue
            const parent = isInteractiveImage(image)
            const label = parent?.title && parent.getAttribute('aria-label') ? null : image.alt
            setAttrs(image, { title: label, 'aria-label': label })
        }
    }

    hook.doneEach(function () {
        const text = calLocalized(viewFullImageOptions.localization, vm.route.path)
        setAttrs(getElById(imageIds.left), { title: text.prevImage, 'aria-label': text.prevImage })
        setAttrs(getElById(imageIds.right), { title: text.nextImage, 'aria-label': text.nextImage })
        setAttrs(getElById(imageIds.image), { title: text.closeViewer, 'aria-label': text.closeViewer })

        setupImages(text)
        updateImageLabels()
    })
}

window.$docsify['viewFullImage'] = Object.assign(
    viewFullImageOptions,
    window.$docsify['viewFullImage']
)
window.$docsify.plugins = [].concat(plugin, window.$docsify.plugins || [])
