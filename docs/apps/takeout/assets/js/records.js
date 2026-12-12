export function fillMissingFields(record, previous) {
    if (record == null || record === 0 || typeof record === 'string' && !record.trim()
        || Array.isArray(record) && !record.length) return structuredClone(previous ?? record)
    if (typeof record !== 'object' || Array.isArray(record) || !previous || typeof previous !== 'object') return structuredClone(record)
    const result = structuredClone(record)
    for (const [key, value] of Object.entries(previous)) result[key] = fillMissingFields(record[key], value)
    return result
}
