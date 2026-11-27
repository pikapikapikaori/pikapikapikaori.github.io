const domainMatches = (host, domain) => host === domain || host.endsWith(`.${domain}`)
const legalDomain = domain => domain === 'douban.com' || domain.endsWith('.douban.com')

export class CookieJar {
    constructor(cookies = []) {
        this.cookies = Array.isArray(cookies) ? cookies.filter(cookie => cookie
            && typeof cookie.name === 'string' && /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(cookie.name)
            && typeof cookie.value === 'string' && !/[;\r\n\0]/.test(cookie.value)
            && typeof cookie.domain === 'string' && legalDomain(cookie.domain)
            && typeof cookie.path === 'string' && cookie.path.startsWith('/')
            && typeof cookie.hostOnly === 'boolean' && typeof cookie.secure === 'boolean'
            && (cookie.expires === null || Number.isFinite(cookie.expires))) : []
    }

    setCookie(line, source, now = Date.now()) {
        if (typeof line !== 'string' || /[\r\n\0]/.test(line)) return
        const url = new URL(source)
        if (!legalDomain(url.hostname)) return
        const [pair, ...attributes] = line.split(';')
        const separator = pair.indexOf('=')
        if (separator < 1) return
        const name = pair.slice(0, separator).trim()
        const value = pair.slice(separator + 1).trim()
        if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) return
        let domain = url.hostname
        let hostOnly = true
        let path = url.pathname.slice(0, url.pathname.lastIndexOf('/')) || '/'
        let secure = false
        let expires = null
        let maxAge
        for (const attribute of attributes) {
            const index = attribute.indexOf('=')
            const key = (index < 0 ? attribute : attribute.slice(0, index)).trim().toLowerCase()
            const val = index < 0 ? '' : attribute.slice(index + 1).trim()
            if (key === 'domain') {
                domain = val.toLowerCase().replace(/^\./, '')
                hostOnly = false
            } else if (key === 'path' && val.startsWith('/')) path = val
            else if (key === 'secure') secure = true
            else if (key === 'expires' && Number.isFinite(Date.parse(val))) expires = Date.parse(val)
            else if (key === 'max-age' && /^-?\d+$/.test(val)) maxAge = Number(val)
        }
        if (!legalDomain(domain) || !domainMatches(url.hostname, domain)) return
        if (maxAge !== undefined) expires = maxAge <= 0 ? 0 : Math.min(now + maxAge * 1000, 8640000000000000)
        this.cookies = this.cookies.filter(cookie => !(cookie.name === name && cookie.domain === domain && cookie.path === path))
        if (expires !== null && expires <= now) return
        this.cookies.push({ name, value, domain, hostOnly, path, secure, expires })
    }

    matching(target, now = Date.now()) {
        const url = new URL(target)
        this.cookies = this.cookies.filter(cookie => cookie.expires === null || cookie.expires > now)
        return this.cookies.filter(cookie => (cookie.hostOnly ? cookie.domain === url.hostname : domainMatches(url.hostname, cookie.domain))
            && (!cookie.secure || url.protocol === 'https:')
            && (url.pathname === cookie.path || (url.pathname.startsWith(cookie.path)
                && (cookie.path.endsWith('/') || url.pathname[cookie.path.length] === '/'))))
            .sort((a, b) => b.path.length - a.path.length)
    }

    toHeader(target, now = Date.now()) {
        return this.matching(target, now).map(cookie => `${cookie.name}=${cookie.value}`).join('; ')
    }

    get(name, target, now = Date.now()) {
        return this.matching(target, now).find(cookie => cookie.name === name)?.value || ''
    }
}

