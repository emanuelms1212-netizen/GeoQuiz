/** Optimised single-row Levenshtein distance */
function levenshtein(a, b) {
  const m = a.length, n = b.length
  if (m === 0) return n
  if (n === 0) return m
  const row = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= n; j++) {
      const temp = row[j]
      row[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, row[j], row[j - 1])
      prev = temp
    }
  }
  return row[n]
}

/** Strip diacritics, lowercase, remove non-alphanum (keeps spaces & hyphens) */
function normalize(s) {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')   // strip combining diacritics
    .replace(/[''ʻ]/g, "'")
    .replace(/[^a-z0-9 '-]/g, '')
    .replace(/\s+/g, ' ')
}

/**
 * Returns true if `input` is a close-enough match for `target` or any alias.
 * Threshold: 1 error per 6 chars (min 1, max 3 to avoid false positives).
 */
export function fuzzyMatch(input, target, aliases = []) {
  if (!input || !input.trim()) return false
  const inp = normalize(input)
  const candidates = [target, ...aliases].map(normalize)

  for (const t of candidates) {
    if (inp === t) return true
    // Substring match for "United States" → "usa" type shortcuts won't pass, but
    // "united states of america" → "united states" will:
    if (inp.length >= 4 && t.length >= 4) {
      if (t.startsWith(inp) || inp.startsWith(t)) return true
    }
    const dist = levenshtein(inp, t)
    const base = Math.min(inp.length, t.length)
    const threshold = Math.min(3, Math.max(1, Math.floor(base / 6)))
    if (dist <= threshold) return true
  }
  return false
}
