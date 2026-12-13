export * from './api.js'
export * from './auth.js'
export { createBgmSource, createStaticStats } from './static.js'
export { collectionVersionField } from './config.js'
export * as pages from './pages.js'
export * as config from './config.js'
export * as model from './model.js'
export * as records from './records.js'
export * as detail from './detail.js'
export * as authUi from './auth-ui.js'
export { createRun } from './backup.js'
export { buildBlob } from './export.js'
export const styles = [
    new URL('../css/detail.css', import.meta.url).href,
    new URL('../css/auth.css', import.meta.url).href,
]

export * as backupUi from './backup-ui.js'
export * as credentialUi from './credential-ui.js'
