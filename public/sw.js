/**
 * GeoQuiz Service Worker — v3
 *
 * Caching strategy:
 *   App shell & local data  → cache-first (install-time precache)
 *   Vite hashed assets      → cache-first, populate on miss
 *   CDN map (TopoJSON)      → network-first, cache on success
 *   Wikipedia API + images  → cache-first, populate on miss (for landmark photos)
 *   Everything else         → network with cache fallback
 */

const CACHE = 'geoquiz-v3'

const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/data/countries.json',
  '/data/landmarks.json',
  '/data/trivia/geography.json',
  '/data/trivia/history.json',
  '/data/trivia/culture.json',
  '/data/trivia/flags.json',
  '/data/trivia/science.json',
  '/data/trivia/modern.json',
  '/data/trivia/capitals.json',
]

const MAP_CDN = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'

// ─── Install ──────────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(PRECACHE.map(url =>
        cache.add(url).catch(e => console.warn('[SW] Precache miss:', url, e))
      )))
      .then(() => self.skipWaiting())
  )
})

// ─── Activate ─────────────────────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => {
          console.log('[SW] Deleting old cache:', k)
          return caches.delete(k)
        })
      ))
      .then(() => self.clients.claim())
  )
})

// ─── Fetch ────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const isLocal     = url.origin === self.location.origin
  const isCdnMap    = request.url === MAP_CDN
  const isDataFile  = isLocal && url.pathname.startsWith('/data/')
  const isAsset     = isLocal && url.pathname.startsWith('/assets/')
  const isAppShell  = isLocal && (url.pathname === '/' || url.pathname.endsWith('.html'))
  // Wikipedia REST API (landmark thumbnail metadata)
  const isWikiApi   = url.hostname === 'en.wikipedia.org' && url.pathname.startsWith('/api/')
  // Wikimedia image CDN (actual landmark photos)
  const isWikiImg   = url.hostname === 'upload.wikimedia.org'

  // App shell — cache-first, SPA fallback
  if (isAppShell) {
    event.respondWith(
      caches.match(request)
        .then(cached => cached || fetch(request).then(res => {
          if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()))
          return res
        }))
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Local data files & hashed assets — cache-first, populate on miss
  if (isDataFile || isAsset) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(res => {
          if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()))
          return res
        })
      })
    )
    return
  }

  // CDN map — network-first so it stays fresh; cache for offline fallback
  if (isCdnMap) {
    event.respondWith(
      fetch(request).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()))
        return res
      }).catch(() => caches.match(request))
    )
    return
  }

  // Wikipedia API & images — cache-first, populate on miss (enables offline landmarks)
  if (isWikiApi || isWikiImg) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(res => {
          if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()))
          return res
        }).catch(() => cached || new Response('', { status: 503 }))
      })
    )
    return
  }

  // Default — network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  )
})
