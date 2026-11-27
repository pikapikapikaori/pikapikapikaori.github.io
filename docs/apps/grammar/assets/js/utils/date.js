const reviewIntervalsDays = [0, 1, 3, 7, 14, 30]
const masteryMin = 0
const masteryMax = 5

export function nowIso() {
    return new Date().toISOString()
}

function parseIso(iso) {
    if (!iso) return null
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? null : d
}

function addDaysIso(iso, days) {
    const d = parseIso(iso) || new Date()
    d.setDate(d.getDate() + days)
    return d.toISOString()
}

export function clampMastery(n) {
    const v = Math.round(Number(n) || 0)
    if (v < masteryMin) return masteryMin
    if (v > masteryMax) return masteryMax
    return v
}

export function nextReviewFrom(mastery, fromIso = nowIso()) {
    const idx = clampMastery(mastery)
    const days = reviewIntervalsDays[idx] ?? 0
    return addDaysIso(fromIso, days)
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit'
})

export function formatDate(iso) {
    const d = parseIso(iso)
    if (!d) return ''
    return dateFormat.format(d)
}

export function formatRelative(iso) {
    const d = parseIso(iso)
    if (!d) return ''
    const diff = Date.now() - d.getTime()
    const abs = Math.abs(diff)
    const min = 60 * 1000, hour = 60 * min, day = 24 * hour
    const past = diff >= 0
    if (abs < min) return past ? '刚刚' : '马上'
    if (abs < hour) return past ? `${Math.floor(abs / min)} 分钟前` : `${Math.floor(abs / min)} 分钟后`
    if (abs < day) return past ? `${Math.floor(abs / hour)} 小时前` : `${Math.floor(abs / hour)} 小时后`
    if (abs < 30 * day) return past ? `${Math.floor(abs / day)} 天前` : `${Math.floor(abs / day)} 天后`
    return formatDate(iso)
}

