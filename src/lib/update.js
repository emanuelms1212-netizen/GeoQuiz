/** Offline support, and new versions that never interrupt a round. */
let stale = false
export function register() {
  if (!('serviceWorker' in navigator)) return
  const had = !!navigator.serviceWorker.controller
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}) })
      const ready = await navigator.serviceWorker.ready
      // the other flags, quietly, so flags also work offline
      if (!navigator.connection?.saveData) setTimeout(() => ready.active?.postMessage('warm'), 4000)
    } catch (err) { console.warn('[SW] Registration failed:', err) }
  })
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; if (atHome()) settle() } })
}
const atHome = () => location.hash.replace(/^#\/?/, '') === ''
/** Called whenever the menu is showing: the safe moment to switch to a new version. */
export function settle() { if (stale) { stale = false; location.reload() } }
