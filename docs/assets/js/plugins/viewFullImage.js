import { calLocalized } from '../utils/localization.js'
import { docsifyClasses } from '../utils/constants.js'
import { arrow } from '../utils/icons.js'
import { bindPaginationKeys, isComposing, isSingleKey, pageActions, paginationTarget } from '../utils/keyboard.js'
import { multiImagesContainerSectionClass } from './replaceHtmlAnnotation.js'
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

export const imageViewerOpenClass = 'image-viewer-open'

function setupImageCaption(img) {
    if (img.matches('.emoji, [data-no-caption]')) return

    const title = img.getAttribute('title')
    const single = img.parentNode.childNodes.length === 1
    if (!single && title === null) return

    const wrapper = single ? createEl('center') : createEl('div', { className: 'view-image-inline' })
    img.replaceWith(wrapper)
    wrapper.append(img)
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
        img.src.includes('avatars.githubusercontent') ||
        isInteractiveImage(img)
}

function plugin(hook, vm) {
    if (!viewFullImageOptions.enable) return

    let curImg = undefined
    let opener = null

    const tarImageTop = '10%'
    const tarImageLeft = '10%'
    const tarImageWidth = '80%'
    const tarImageHeight = '80%'

    const keyframeDuration = 150
    const keyframeEasing = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
    const openCloseKeyframeDuration = 240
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

    function createImageOpenCloseKeyframe(tarImg, tarEl, isOpen) {
        const fullImageTop = tarImg.getBoundingClientRect().top + 'px'
        const fullImageLeft = tarImg.getBoundingClientRect().left + 'px'
        const fullImageWidth = tarImg.offsetWidth + 'px'
        const fullImageHeight = tarImg.offsetHeight + 'px'

        if (isOpen) {
            tarEl.animate(
                [
                    {
                        top: fullImageTop,
                        left: fullImageLeft,
                        width: fullImageWidth,
                        height: fullImageHeight,
                    },
                    {
                        top: tarImageTop,
                        left: tarImageLeft,
                        width: tarImageWidth,
                        height: tarImageHeight,
                    },
                ],
                {
                    duration: openCloseKeyframeDuration,
                    easing: keyframeEasing,
                },
            )
        }
        else {
            tarEl.animate(
                [
                    {
                        top: tarImageTop,
                        left: tarImageLeft,
                        width: tarImageWidth,
                        height: tarImageHeight,
                    },
                    {
                        top: fullImageTop,
                        left: fullImageLeft,
                        width: fullImageWidth,
                        height: fullImageHeight,
                    },
                ],
                {
                    duration: openCloseKeyframeDuration,
                    easing: keyframeEasing,
                },
            )
        }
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

        function showImage(imgArray, index, direction) {
            const oldBackground = imageButton.style.backgroundImage
            const newBackground = 'url(' + imgArray[index].src + ')'

            setStyleProperty(imageButton, 'background-image', newBackground)
            curImg = imgArray[index]

            createImageSwitchKeyframe(imageButton, direction, oldBackground, newBackground)
            updateCounter(index, imgArray.length)
            updateNavigation(imgArray, index)
        }

        let closeTimer = null

        switchImage = function (action) {
            if (closeTimer !== null) return

            const imgArray = collectImages()
            if (imgArray.length <= 1) return

            const index = imgArray.indexOf(curImg)
            if (index < 0) return

            const next = paginationTarget(action, index + 1, imgArray.length) - 1
            if (next !== index) showImage(imgArray, next, next < index)
        }

        function resetViewer(restoreScroll, restoreFocus) {
            clearTimeout(closeTimer)
            closeTimer = null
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
            if (!curImg || closeTimer !== null) return

            const hash = window.location.hash
            imageButton.getAnimations().forEach(animation => animation.cancel())
            createImageOpenCloseKeyframe(curImg, imageButton, false)
            closeTimer = setTimeout(() => resetViewer(window.location.hash === hash, restoreFocus), openCloseKeyframeDuration)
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
            curImg = getEl('img', button)
            const images = collectImages()
            const index = images.indexOf(curImg)

            setStyleProperty(imageButton, 'background-image', 'url(' + curImg.src + ')')
            updateCounter(index, images.length)
            updateNavigation(images, index)
            lockScroll()
            viewer.showModal()
            if (event.detail > 0) imageButton.blur()
            createImageOpenCloseKeyframe(curImg, imageButton, true)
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
            setupImageCaption(img)
            if (isIgnoredImage(img)) continue

            const label = text.viewImage.replace('{name}', () => img.alt)
            const button = createEl('button', {
                className: imageButtonClass,
                attrs: { type: 'button', title: label, 'aria-label': label }
            })
            const width = img.getAttribute('width')
            if (width?.endsWith('%')) setStyleProperty(button, 'width', width)

            img.replaceWith(button)
            button.appendChild(img)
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
