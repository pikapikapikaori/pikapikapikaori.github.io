const pauseOwners = new Set()
let pageHidden = false
let workerTarget = () => navigator.serviceWorker?.controller
let resumeStartup = null

export function isServiceWorkerPaused() {
    return pageHidden || pauseOwners.size > 0
}

export function configureServiceWorkerLifecycle(target, resume) {
    workerTarget = target
    resumeStartup = resume
    if (pauseOwners.size) postServiceWorkerMessage('PAUSE')
}

export function postServiceWorkerMessage(type) {
    if (!['PAUSE', 'START'].includes(type)) return
    const worker = workerTarget()
    if (!worker) return
    try { worker.postMessage({ type, reason: 'backup' }) } catch {}
}

export function acquireServiceWorkerPause() {
    const owner = Symbol()
    pauseOwners.add(owner)
    if (pauseOwners.size === 1) postServiceWorkerMessage('PAUSE')
    return () => {
        if (!pauseOwners.delete(owner) || pauseOwners.size || pageHidden) return
        if (resumeStartup) resumeStartup()
        else postServiceWorkerMessage('START')
    }
}

window.addEventListener('pagehide', () => { pageHidden = true })
window.addEventListener('pageshow', () => {
    pageHidden = false
})
