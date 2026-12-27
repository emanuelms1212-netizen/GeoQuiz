export function shuffle(arr, random = Math.random) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Random numbers that come out the same for the same seed, on every device. */
export const seeded = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export function sample(arr, n = 1, random) {
  return shuffle(arr, random).slice(0, n)
}

/** Shuffles answers but leaves "All of the above" and "None" at the end, where they make sense. */
export function shuffleOptions(options, random) {
  const last = o => /^(all|none) of the above$|^none$/i.test(o)
  return [...shuffle(options.filter(o => !last(o)), random), ...options.filter(last)]
}

export function formatPop(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + ' billion'
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + ' million'
  return Math.round(n).toLocaleString('en-US')
}
