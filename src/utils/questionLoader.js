/**
 * questionLoader.js
 * All async data loading with memory caching.
 * Supports offline play once service worker has cached assets.
 * A failed load is not cached, so trying again really tries again.
 */
import { makeData } from '../game/questions.js'
import { buildModel } from '../map/model.js'

/** The address of a data file, with the version this game was built with (see vite.config.js). */
const at = file => `/data/${file}.json?v=${__DATA_VERSION__}`
/** Fetches a data file, or takes over the download index.html already began. Each of those is used once, so trying again really tries again. */
const get = file => { const u = at(file), early = window.early?.[u]; if (early) delete window.early[u]; return early || fetch(u) }

const _cache = {
  countries: null,
  trivia: {},      // keyed by filename (e.g. 'geography')
  allTrivia: null, // merged pool
  landmarks: null,
}

const TRIVIA_FILES = ['geography','history','culture','flags','science','modern','capitals']

// ─── Countries ────────────────────────────────────────────────────────────────

export async function loadCountries() {
  if (_cache.countries) return _cache.countries
  try {
    const res = await get('countries')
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
    const res = await get(`trivia/${name}`)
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
  const all = results.flat()
  if (results.every(r => r.length)) _cache.allTrivia = all
  return all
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
    const res = await get('landmarks')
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

/** The world map, ready to draw and to tap. Built by scripts/build-map.mjs. */
let mapJob = null
export function loadMap() {
  mapJob ||= get('map')
    .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json() })
    .then(buildModel)
    .catch(err => { mapJob = null; console.error('[Loader] map.json failed:', err); throw err })
  return mapJob
}

/** The map of the USA, for the rounds of Find It about states. Built by scripts/build-states.mjs. */
let statesJob = null
export function loadStates() {
  statesJob ||= get('states')
    .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json() })
    .then(buildModel)
    .catch(err => { statesJob = null; console.error('[Loader] states.json failed:', err); throw err })
  return statesJob
}

// ─── Everything a game needs, in one object ───────────────────────────────────

let dataJob = null
export function loadGame() {
  dataJob ||= Promise.all([loadCountries(), loadAllLandmarks(), loadAllTrivia()]).then(([countries, landmarks, trivia]) => {
    if (!countries.length || !landmarks.length || trivia.length < 400) throw new Error('Some questions could not be loaded.')
    return makeData(countries, landmarks, trivia)
  }).catch(err => { dataJob = null; throw err })
  return dataJob
}
