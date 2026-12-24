/** Forgiving comparison for typed answers: spelling may slip, but another country's name is never close enough. */
export function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[ʻʼ’'`.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bst\b/g, 'saint').trim().replace(/^the /, '')
}

/** Edit distance where swapping two neighboring letters counts as one slip. */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length]
}
const slack = n => (n <= 4 ? 0 : n <= 7 ? 1 : n <= 12 ? 2 : 3)

/**
 * @param {string}   input    what was typed
 * @param {string}   answer   the right answer
 * @param {string[]} aliases  other accepted names
 * @param {string[]} others   wrong answers it must not be mistaken for (e.g. every other country)
 */
export function fuzzyMatch(input, answer, aliases = [], others = []) {
  const typed = normalize(input); if (!typed) return false
  const right = [answer, ...aliases].map(normalize).filter(Boolean)
  if (right.includes(typed)) return true
  const best = Math.min(...right.map(t => { const d = distance(typed, t); return d <= slack(t.length) ? d : Infinity }))
  if (best === Infinity) return false
  return others.map(normalize).every(o => !o || right.includes(o) || distance(typed, o) > best)
}
