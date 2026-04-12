/**
 * GeoQuiz Service Worker — v2
 *
 * Strategy:
 *   - Static app shell  → cache-first (install time)
 *   - Local data files  → cache-first, populate on first fetch
 *   - CDN map fallback  → network-first, cache on success
 *   - Everything else   → network-first, stale-while-revalidate
 */

const CACHE = 'geoquiz-v2'

const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/data/countries.json',
  '/data/trivia/easy.json',
  '/data/trivia/medium.json',
  '/data/trivia/hard.json',
]

// The CDN URL the app falls back to for the map
const MAP_CDN = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'

// ─── Install ──────────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(PRECACHE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  )
})

// ─── Activate ─────────────────────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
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
  const isAppShell  = isLocal && (url.pathname === '/' || url.pathname.endsWith('.html'))

  // App shell — cache first, fallback to index.html for SPA routing
  if (isAppShell) {
    event.respondWith(
      caches.match(request)
        .then(cached => cached || fetch(request))
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Local data files — cache first, populate on miss
  if (isDataFile) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(res => {
          if (res.ok) {
            caches.open(CACHE).then(c => c.put(request, res.clone()))
          }
          return res
        })
      })
    )
    return
  }

  // CDN map fallback — network first, cache on success so next load is offline
  if (isCdnMap) {
    event.respondWith(
      fetch(request).then(res => {
        if (res.ok) {
          caches.open(CACHE).then(c => c.put(request, res.clone()))
        }
        return res
      }).catch(() => caches.match(request))
    )
    return
  }

  // JS/CSS bundles (Vite hashed assets) — cache first
  if (isLocal && (url.pathname.includes('/assets/'))) {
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

  // Default — network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  )
})
