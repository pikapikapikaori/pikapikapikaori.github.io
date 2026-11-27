export * as config from './config.js'
export * as model from './model.js'
export * as records from './records.js'
export * as detail from './detail.js'
export * as pages from './pages.js'
export { collectionVersionField } from './config.js'
export { buildBlob } from './export.js'
export const styles = [
    new URL('../css/auth.css', import.meta.url).href,
    new URL('../css/backup.css', import.meta.url).href,
]

export * as authUi from './auth-ui.js'
export { listCredentials, logout as removeCredential } from './auth.js'
export { createRun } from './backup.js'
