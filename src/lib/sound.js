/** Short sounds made on the spot, so there is nothing to download. */
import { getSettings } from './settings.js'
let ctx = null, out = null
export function wakeSound() {
  if (!getSettings().sound) return
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return
  try {
    if (!ctx) { ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.22; out.connect(ctx.destination) }
    if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {})
  } catch { ctx = null }
}
// a wooden bar: one clean tone and a quick high knock
function bar(hz, at = 0, vol = 1, len = 0.32) {
  const t = ctx.currentTime + at
  for (const [k, v, l] of [[1, 1, len], [3.93, 0.22, len * 0.25]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz * k; o.type = 'sine'
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + l)
    o.connect(g).connect(out); o.start(t); o.stop(t + l + 0.02)
  }
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], note = n => 392 * 2 ** (n / 12)
const PLAY = {
  tap: () => bar(520, 0, 0.25, 0.08),
  right: ({ run = 1 } = {}) => { const n = SCALE[Math.min(run - 1, SCALE.length - 1)]; bar(note(n), 0, 0.8); bar(note(n + 7), 0.075, 0.6) },
  wrong: () => { bar(196, 0, 0.7, 0.24); bar(174.6, 0.1, 0.6, 0.34) },
  tick: () => bar(880, 0, 0.18, 0.06),
  finish: () => [0, 4, 7, 12].forEach((n, i) => bar(note(n), i * 0.09, 0.7, 0.55)),
  best: () => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bar(note(n), i * 0.075, 0.7, 0.6)),
  over: () => [7, 4, 0].forEach((n, i) => bar(note(n) / 2, i * 0.13, 0.7, 0.5)),
}
export function play(name, opts) { if (!getSettings().sound) return; wakeSound(); if (ctx?.state === 'running') try { PLAY[name](opts) } catch { /* a missing sound is no reason to stop */ } }
