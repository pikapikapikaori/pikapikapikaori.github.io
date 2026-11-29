import { posList } from '../config/config.js'

export function posOptions(posValues) {
    const values = Array.isArray(posValues) && posValues.length
        ? posValues
        : posList.map((p) => p.value)
    const set = new Set(values)
    return posList.filter((p) => set.has(p.value))
}
