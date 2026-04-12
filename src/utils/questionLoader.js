/**
 * questionLoader.js
 * All async data loading with memory caching.
 * Supports offline play once service worker has cached assets.
 */

const _cache = {
  countries: null,
  trivia: {},      // keyed by filename (e.g. 'geography')
  allTrivia: null, // merged pool
  landmarks: null,
  map: null,
}

const TRIVIA_FILES = ['geography','history','culture','flags','science','modern','capitals']
const MAP_CDN = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'

// ─── Countries ────────────────────────────────────────────────────────────────

export async function loadCountries() {
  if (_cache.countries) return _cache.countries
  try {
    const res = await fetch('/data/countries.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    _cache.countries = await res.json()
    return _cache.countries
  } catch (err) {
    console.error('[Loader] countries.json failed:', err)
    return []
  }
}

export async function getCountriesByDifficulty(difficulty = 'easy') {
  const all = await loadCountries()
  return difficulty === 'easy' ? all.filter(c => c.tier === 1) : all
}

export async function getLandmarksByDifficulty(difficulty = 'easy') {
  const countries = await getCountriesByDifficulty(difficulty)
  return countries.flatMap(c =>
    (c.landmarks || []).map(l => ({ landmark: l, country: c.name, aliases: c.aliases || [] }))
  )
}

// ─── Trivia (category-based) ──────────────────────────────────────────────────

async function loadTriviaFile(name) {
  if (_cache.trivia[name]) return _cache.trivia[name]
  try {
    const res = await fetch(`/data/trivia/${name}.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    _cache.trivia[name] = await res.json()
    return _cache.trivia[name]
  } catch (err) {
    console.error(`[Loader] trivia/${name}.json failed:`, err)
    return []
  }
}

async function loadAllTrivia() {
  if (_cache.allTrivia) return _cache.allTrivia
  const results = await Promise.all(TRIVIA_FILES.map(f => loadTriviaFile(f)))
  _cache.allTrivia = results.flat()
  return _cache.allTrivia
}

export async function getTriviaByDifficulty(difficulty = 'easy') {
  const all = await loadAllTrivia()
  if (difficulty === 'easy')   return all.filter(q => q.difficulty === 'easy')
  if (difficulty === 'medium') return all.filter(q => q.difficulty === 'easy' || q.difficulty === 'medium')
  return all // hard = all
}

// Keep legacy export for backward compat
export async function loadTrivia() { return loadAllTrivia() }

// ─── Landmarks ────────────────────────────────────────────────────────────────

async function loadAllLandmarks() {
  if (_cache.landmarks) return _cache.landmarks
  try {
    const res = await fetch('/data/landmarks.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    _cache.landmarks = await res.json()
    return _cache.landmarks
  } catch (err) {
    console.error('[Loader] landmarks.json failed:', err)
    return []
  }
}

/**
 * Returns { landmarks, countries } where:
 *  landmarks - filtered by difficulty (tier 1 = easy, all = medium/hard)
 *  countries - unique country names in that pool (for wrong-answer generation)
 */
export async function loadLandmarks(difficulty = 'easy') {
  const all = await loadAllLandmarks()
  const filtered = difficulty === 'easy' ? all.filter(l => l.difficulty === 1) : all
  const countries = [...new Set(filtered.map(l => l.country))]
  return { landmarks: filtered, countries }
}

// ─── Map ──────────────────────────────────────────────────────────────────────

export async function loadMap() {
  if (_cache.map) return _cache.map
  // 1. Try local file
  try {
    const res = await fetch('/data/maps/countries-110m.json')
    if (res.ok) {
      const data = await res.json()
      if (data && data.objects) { _cache.map = data; return _cache.map }
    }
  } catch {}
  // 2. CDN fallback
  try {
    console.info('[Loader] map: fetching from CDN...')
    const res = await fetch(MAP_CDN)
    if (!res.ok) throw new Error(`CDN HTTP ${res.status}`)
    _cache.map = await res.json()
    return _cache.map
  } catch (err) {
    console.error('[Loader] map CDN also failed:', err)
    return null
  }
}

// ─── Preload everything ───────────────────────────────────────────────────────

export async function preloadAll() {
  await Promise.allSettled([
    loadCountries(),
    loadAllTrivia(),
    loadAllLandmarks(),
    loadMap(),
  ])
}
