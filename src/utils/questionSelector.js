/**
 * Smart question selection
 * - Tracks recently seen item IDs per mode (last 12)
 * - Weights missed items 3x more likely
 * - Rotates continents to avoid streaks from one region
 * - Persists to localStorage
 */

import { isObject, read, remove, write } from '../lib/store.js'

const RECENT_SIZE   = 12
const STORAGE_KEY   = 'geoQuizSeen'
const SCORE_KEY     = 'geoQuizMisses'

// ── LocalStorage helpers ────────────────────────────────────────────────────

const obj = v => (isObject(v) ? v : {})
const asList = v => (Array.isArray(v) ? v : [])
const readSeen = () => obj(read(STORAGE_KEY, {}))
export const readMisses = () => obj(read(SCORE_KEY, {}))
const saveSeen = data => write(STORAGE_KEY, data)
const saveMisses = data => write(SCORE_KEY, data)

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Pick one item from `pool` smartly:
 *   - never one in `exclude` (already asked this round), unless nothing else is left
 *   - skips the last RECENT_SIZE seen in this mode while there is enough choice
 *   - weights missed items 3x, on top of the caller's `weight(item)`
 *   - now and then prefers the continent seen least lately
 *
 * @param {Array}  pool    - Items that must each have an `.id` field
 * @param {string} mode    - e.g. 'capital', 'flag', 'trivia'
 * @returns one item from pool
 */
export function smartPick(pool, mode, { exclude = new Set(), weight = () => 1, random = Math.random } = {}) {
  if (!pool || pool.length === 0) return null

  const recentIds = new Set(asList(readSeen()[mode]))
  const missedIds = new Set(asList(readMisses()[mode]))

  const unasked = pool.filter(item => !exclude.has(item.id))
  let available = unasked.length ? unasked : pool
  const fresh = available.filter(item => !recentIds.has(item.id))
  if (fresh.length >= Math.min(4, available.length)) available = fresh

  if (available[0]?.continent && random() < 0.3) {
    const counts = {}
    for (const i of pool) counts[i.continent] ??= 0
    for (const i of pool) if (recentIds.has(i.id) || exclude.has(i.id)) counts[i.continent]++
    const min = Math.min(...Object.values(counts))
    const balanced = available.filter(i => counts[i.continent] === min)
    if (balanced.length >= 4) available = balanced
  }

  const weights = available.map(i => Math.max(0.01, weight(i)) * (missedIds.has(i.id) ? 3 : 1))
  let roll = random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < available.length; i++) { roll -= weights[i]; if (roll <= 0) return available[i] }
  return available[available.length - 1]
}

/**
 * Record whether the user got an item right or wrong.
 * Call this after every question, before generating the next one.
 *
 * @param {string}  id       - item.id
 * @param {boolean} correct
 * @param {string}  mode
 */
export function recordResult(id, correct, mode) {
  if (!id) return

  // Update seen list
  const seen = readSeen()
  seen[mode] = asList(seen[mode])
  seen[mode] = [id, ...seen[mode].filter(x => x !== id)].slice(0, RECENT_SIZE)
  saveSeen(seen)

  // Update misses list
  const misses = readMisses()
  misses[mode] = asList(misses[mode])
  if (correct) {
    // Remove from misses on correct answer
    misses[mode] = misses[mode].filter(x => x !== id)
  } else {
    // Add to misses if not already there
    if (!misses[mode].includes(id)) {
      misses[mode] = [id, ...misses[mode]].slice(0, 40) // track last 40 misses
    }
  }
  saveMisses(misses)
}

/**
 * Clear all smart-selection state (call from History reset)
 */
export function clearSelectionHistory() {
  remove(STORAGE_KEY, SCORE_KEY)
}
