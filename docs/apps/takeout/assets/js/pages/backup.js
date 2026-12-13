import { renderBackup } from '../ui/backup.js'

export async function renderBackupPage({ isCurrent = () => true } = {}) {
    await renderBackup({ isCurrent })
}
