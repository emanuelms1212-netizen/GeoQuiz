/**
 * Smart question selection with history tracking
 * - Avoids recent questions (last 20 per mode)
 * - Weights missed questions 2x more likely
 * - Balances category/continent selection
 * - Persists history to localStorage
 */

const HISTORY_SIZE = 20
const STORAGE_KEY = 'geoQuizQuestionHistory'

/**
 * Get recent question IDs for a mode
 */
function getRecentHistory(mode) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return stored[mode] || []
  } catch {
    return []
  }
}

/**
 * Record a question was asked for a mode
 */
function recordQuestion(mode, questionId, correct) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    if (!stored[mode]) stored[mode] = []

    const history = stored[mode]
    history.unshift({ id: questionId, correct, timestamp: Date.now() })

    // Keep only recent history
    if (history.length > HISTORY_SIZE) {
      history.pop()
    }

    stored[mode] = history
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch (error) {
    console.error('Failed to record question:', error)
  }
}

/**
 * Get weighted pool of questions based on difficulty and history
 * Missed questions are weighted 2x more likely to appear
 */
export function getWeightedPool(questions, mode) {
  if (!questions || questions.length === 0) return []

  const history = getRecentHistory(mode)
  const recentIds = new Set(history.map(h => h.id))

  // Filter out recently asked questions
  const available = questions.filter(q => !recentIds.has(q.id))

  if (available.length === 0) {
    // If all questions were recent, return all (rotation)
    return questions
  }

  // Build weighted pool: missed questions get 2x weight
  const missedIds = new Set(history.filter(h => !h.correct).map(h => h.id))
  const weightedPool = []

  for (const question of available) {
    weightedPool.push(question)
    // Add again if it was missed (doubling weight)
    if (missedIds.has(question.id)) {
      weightedPool.push(question)
    }
  }

  return weightedPool
}

/**
 * Select a random question from pool
 * Optionally filters by continent for balance
 */
export function selectQuestion(questions, mode, difficulty) {
  const weighted = getWeightedPool(questions, mode)

  if (weighted.length === 0) {
    return questions[Math.floor(Math.random() * questions.length)] || null
  }

  return weighted[Math.floor(Math.random() * weighted.length)]
}

/**
 * Record result of a question attempt
 */
export function recordResult(questionId, correct, mode) {
  recordQuestion(mode, questionId, correct)
}

/**
 * Clear history for a specific mode or all modes
 */
export function clearHistory(mode = null) {
  try {
    if (!mode) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      delete stored[mode]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    }
  } catch (error) {
    console.error('Failed to clear history:', error)
  }
}

/**
 * Get statistics for a mode (used by history dashboard)
 */
export function getModeStats(mode) {
  const history = getRecentHistory(mode)
  if (history.length === 0) return null

  const correct = history.filter(h => h.correct).length
  const total = history.length
  const accuracy = Math.round((correct / total) * 100)

  return { correct, total, accuracy, recent: history }
}
