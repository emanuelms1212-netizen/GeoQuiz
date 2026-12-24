/**
 * GeoQuiz service worker. The build fills in VERSION and SHELL (see vite.config.js).
 *   page        network first, saved copy when offline, so a new release shows up at once
 *   app & data  saved at install, one cache per version
 *   flags       saved as they are seen, the rest quietly after the first visit
 *   photos      saved as they are seen, latest 150
 */
const VERSION = '__VERSION__', SHELL = __SHELL__, FLAGS = __FLAGS__
const APP = `geoquiz-${VERSION}`, FLAG_CACHE = 'geoquiz-flags-1', PHOTOS = 'geoquiz-photos-1'

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![APP, FLAG_CACHE, PHOTOS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('message', e => {
  if (e.data !== 'warm') return
  e.waitUntil(caches.open(FLAG_CACHE).then(async c => { for (const u of FLAGS) if (!await c.match(u)) await c.add(u).catch(() => {}) }))
})

const SAME = { ignoreVary: true }     // servers add Vary headers that would make saved copies look different
const keep = async (name, req, res, max) => {
  if (!res.ok && res.type !== 'opaque') return
  const c = await caches.open(name); await c.put(req, res)
  if (max) { const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - max))) await c.delete(k) }
}
const cacheFirst = (e, name, max) => e.respondWith(caches.match(e.request, SAME).then(hit => hit || fetch(e.request).then(res => { const copy = res.clone(); e.waitUntil(keep(name, e.request, copy, max).catch(() => {})); return res })))

self.addEventListener('fetch', e => {
  const { request } = e; if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).then(res => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(APP).then(c => c.put('/', copy)).catch(() => {})) } return res }).catch(() => caches.match('/', SAME)))
  } else if (url.origin === location.origin) {
    if (url.pathname.startsWith('/flags/')) cacheFirst(e, FLAG_CACHE)
    else if (/^\/(assets|data|icons)\//.test(url.pathname) || url.pathname === '/manifest.json') cacheFirst(e, APP)
  } else if (request.destination === 'image' && url.hostname.endsWith('.wikimedia.org')) cacheFirst(e, PHOTOS, 150)
})
