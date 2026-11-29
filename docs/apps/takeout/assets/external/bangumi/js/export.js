const internalFields = ['owner', 'sourceId', 'category']

function toExportEntry(record) {
    const entry = { ...record }
    for (const field of internalFields) delete entry[field]
    return entry
}

export function buildBlob(user, generatedAt, records) {
    const head = { format_version: 2, sourceId: 'bangumi', generated_at: generatedAt, user }
    const chunks = ['{"meta":', JSON.stringify(head), ',"data":[']
    for (let i = 0; i < records.length; i++) {
        if (i > 0) chunks.push(',')
        chunks.push(JSON.stringify(toExportEntry(records[i])))
    }
    chunks.push(']}')
    return new Blob(chunks, { type: 'application/json' })
}

