import { imageRelayUrl, imageHeaders } from './config.js'

export function isImageUrl(value) {
    if (typeof value !== 'string' || !/^https:\/\/img[1239]\.doubanio\.com\//.test(value)) return false
    try {
        const url = new URL(value)
        return !url.username && !url.password && !url.port && !url.search && !url.hash
            && /^\/(?:view\/photo\/s_ratio_poster\/public\/p[1-9]\d*\.jpg|view\/subject\/[sml]\/public\/s[1-9]\d*\.jpg|icon\/(?:user_normal|u[1-9]\d*-\d+)\.jpg)$/.test(url.pathname)
            && value === url.href
    } catch { return false }
}
export function displayAvatarUrl(value) { return isImageUrl(value) ? value : '' }
export function displayImageUrl(value, category = 'movie') {
    const headers = imageHeaders[category]
    if (!isImageUrl(value) || !headers) return ''
    const query = new URLSearchParams({ image: value, referer: headers.Referer, accept: headers.Accept })
    return imageRelayUrl + '&' + query
}
export function normalizeUser(value, username) {
    if (value && ((value.username !== undefined && value.username !== username)
        || (value.id !== undefined && String(value.id) !== username))) value = null
    const nickname = typeof value?.nickname === 'string' ? value.nickname.trim() : ''
    const avatar = value?.avatar?.small
    return { id: username, username, nickname: nickname.length <= 100 && !/[\x00-\x1f\x7f]/.test(nickname) ? nickname : '',
        avatar: isImageUrl(avatar) ? { small: avatar } : null }
}
export function parseProfile(document, username) {
    const candidates = [...document.querySelectorAll('a.people-header[href]')].filter(link => {
        try {
            const url = new URL(link.getAttribute('href'), 'https://m.douban.com')
            return url.origin === 'https://m.douban.com' && !url.username && !url.password && !url.search && !url.hash
                && url.pathname === '/people/' + username + '/'
        } catch { return false }
    })
    if (candidates.length !== 1) return normalizeUser(null, username)
    const header = candidates[0]
    return normalizeUser({ nickname: header.querySelector('.name')?.textContent || '',
        avatar: { small: header.querySelector('img.avatar')?.getAttribute('src') || '' } }, username)
}
