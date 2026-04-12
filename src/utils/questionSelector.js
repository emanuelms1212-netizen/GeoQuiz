/**
 * Smart question selection
 * - Tracks recently seen item IDs per mode (last 12)
 * - Weights missed items 3x more likely
 * - Rotates continents to avoid streaks from one region
 * - Persists to localStorage
 */

const RECENT_SIZE   = 12
const STORAGE_KEY   = 'geoQuizSeen'
const SCORE_KEY     = 'geoQuizMisses'

// ── LocalStorage helpers ────────────────────────────────────────────────────

function readSeen() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } catch { return {} }
}
function readMisses() {
  try { return JSON.parse(localStorage.getItem(SCORE_KEY) || '{}') } catch { return {} }
}

function saveSeen(data)   { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data))  } catch {} }
function saveMisses(data) { try { localStorage.setItem(SCORE_KEY, JSON.stringify(data))    } catch {} }

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Pick one item from `pool` smartly:
 *   - Excludes recently seen IDs (last RECENT_SIZE per mode)
 *   - Weights missed items 3x
 *   - Balances by continent when items have a .continent field
 *
 * @param {Array}  pool    - Items that must each have an `.id` field
 * @param {string} mode    - e.g. 'capital', 'flag', 'trivia'
 * @returns one item from pool
 */
export function smartPick(pool, mode) {
  if (!pool || pool.length === 0) return null

  const seen    = readSeen()
  const misses  = readMisses()
  const recentIds  = new Set((seen[mode]  || []))
  const missedIds  = new Set((misses[mode] || []))

  // Step 1: exclude recently seen (fall back to full pool if everything was recent)
  let available = pool.filter(item => !recentIds.has(item.id))
  if (available.length < 4) available = pool   // always have enough for answer options

  // Step 2: continent balance — find underrepresented continents
  if (available[0]?.continent) {
    const recentItems = pool.filter(item => recentIds.has(item.id))
    const recentContinents = recentItems.map(i => i.continent)
    const allContinents    = [...new Set(pool.map(i => i.continent))]

    // Count how many recent questions came from each continent
    const counts = {}
    allContinents.forEach(c => { counts[c] = recentContinents.filter(r => r === c).length })
    const minCount = Math.min(...Object.values(counts))
    const underrep = allContinents.filter(c => counts[c] === minCount)

    // Prefer items from underrepresented continents if possible (30% chance)
    if (Math.random() < 0.3) {
      const balanced = available.filter(i => underrep.includes(i.continent))
      if (balanced.length >= 4) available = balanced
    }
  }

  // Step 3: weighted sampling — missed items appear 3x as often
  const weighted = []
  for (const item of available) {
    weighted.push(item)
    if (missedIds.has(item.id)) {
      weighted.push(item)
      weighted.push(item) // ×3 total weight
    }
  }

  return weighted[Math.floor(Math.random() * weighted.length)]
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
  if (!seen[mode]) seen[mode] = []
  seen[mode] = [id, ...seen[mode].filter(x => x !== id)].slice(0, RECENT_SIZE)
  saveSeen(seen)

  // Update misses list
  const misses = readMisses()
  if (!misses[mode]) misses[mode] = []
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
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(SCORE_KEY)
  } catch {}
}
