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

/** A length of time, to a tenth of a second: 34.2 s, 1:05.3. Cut off, never rounded up to a time you did not reach. */
export function clockTime(ms, unit = ' s') {
  const t = Math.max(0, Math.floor(ms / 100)), m = Math.floor(t / 600), s = ((t % 600) / 10).toFixed(1)
  return m ? `${m}:${s.padStart(4, '0')}` : s + unit
}
/** A long stretch of time, in words: 45 sec, 12 min, 3 h 20 min. */
export function spell(ms) {
  const s = Math.round(ms / 1000), m = Math.floor(s / 60)
  return s < 60 ? `${s} sec` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

export function formatPop(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + ' billion'
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + ' million'
  return Math.round(n).toLocaleString('en-US')
}
