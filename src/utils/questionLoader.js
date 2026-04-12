/**
 * questionLoader.js
 * Async loaders for all game data from local public/data/ JSON files.
 * All results are memory-cached after first fetch.
 * Supports offline play once service worker has cached the assets.
 *
 * Map data strategy:
 *   1. Try local /data/maps/countries-110m.json  (exists after first run or manual download)
 *   2. Fall back to jsdelivr CDN                  (works on first run with internet)
 *   3. On CDN success, the service worker caches it for future offline use
 */

// ─── memory cache ────────────────────────────────────────────────────────────
let _countries = null
const _trivia   = {}   // keyed by 'easy' | 'medium' | 'hard'
let _map        = null

// ─── Countries ───────────────────────────────────────────────────────────────

/** Load and cache all countries from /data/countries.json */
export async function loadCountries() {
  if (_countries) return _countries
  try {
    const res = await fetch('/data/countries.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    _countries = await res.json()
    return _countries
  } catch (err) {
    console.error('[Loader] countries.json failed:', err)
    return []
  }
}

/** Return countries filtered by difficulty tier */
export async function getCountriesByDifficulty(difficulty = 'easy') {
  const all = await loadCountries()
  return difficulty === 'easy' ? all.filter(c => c.tier === 1) : all
}

/**
 * Return a flat [{landmark, country, aliases}] list filtered by difficulty.
 * Built from each country's .landmarks array.
 */
export async function getLandmarksByDifficulty(difficulty = 'easy') {
  const countries = await getCountriesByDifficulty(difficulty)
  return countries.flatMap(c =>
    (c.landmarks || []).map(l => ({
      landmark: l,
      country:  c.name,
      aliases:  c.aliases || [],
    }))
  )
}

// ─── Trivia ───────────────────────────────────────────────────────────────────

/** Load and cache trivia for a specific tier */
export async function loadTrivia(tier = 'easy') {
  const key = ['easy', 'medium', 'hard'].includes(tier) ? tier : 'easy'
  if (_trivia[key]) return _trivia[key]
  try {
    const res = await fetch(`/data/trivia/${key}.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    _trivia[key] = await res.json()
    return _trivia[key]
  } catch (err) {
    console.error(`[Loader] trivia/${key}.json failed:`, err)
    return []
  }
}

/**
 * Return pooled trivia appropriate for a difficulty level:
 *   easy   → easy only
 *   medium → easy + medium
 *   hard   → easy + medium + hard
 */
export async function getTriviaByDifficulty(difficulty = 'easy') {
  if (difficulty === 'easy') return loadTrivia('easy')
  const [easy, medium] = await Promise.all([loadTrivia('easy'), loadTrivia('medium')])
  if (difficulty === 'medium') return [...easy, ...medium]
  const hard = await loadTrivia('hard')
  return [...easy, ...medium, ...hard]
}

// ─── Map (TopoJSON) ───────────────────────────────────────────────────────────

const MAP_LOCAL = '/data/maps/countries-110m.json'
const MAP_CDN   = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'

/**
 * Load the world TopoJSON.
 * Tries the local asset first (works offline once cached),
 * then falls back to the CDN (works on first run with internet).
 * The service worker caches whatever URL succeeds so subsequent
 * offline loads are served from cache.
 */
export async function loadMap() {
  if (_map) return _map

  // 1. Try local file
  try {
    const res = await fetch(MAP_LOCAL)
    if (res.ok) {
      const data = await res.json()
      // Sanity-check: real TopoJSON has an objects key
      if (data && data.objects) {
        _map = data
        return _map
      }
    }
  } catch (_) { /* local file missing — fall through */ }

  // 2. Fall back to CDN
  try {
    console.info('[Loader] map: local not found, fetching from CDN…')
    const res = await fetch(MAP_CDN)
    if (!res.ok) throw new Error(`CDN HTTP ${res.status}`)
    _map = await res.json()
    return _map
  } catch (err) {
    console.error('[Loader] map: CDN also failed:', err)
    return null
  }
}

// ─── Bulk preload ─────────────────────────────────────────────────────────────

/** Warm all caches at once (call early in App to reduce per-mode latency) */
export async function preloadAll() {
  await Promise.allSettled([
    loadCountries(),
    loadTrivia('easy'),
    loadTrivia('medium'),
    loadTrivia('hard'),
    loadMap(),
  ])
}
