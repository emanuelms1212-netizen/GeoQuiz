/**
 * Review: the ones that got away.
 *
 * Ported from Road to Ruin (project/src/extras.js, `Review`). The rules are the same:
 *   - a wrong answer in any mode puts the question on the list; missing it again resets its progress
 *   - two right answers in Review and it leaves the list ("Learned")
 *   - a session is least-known and most-missed first, then shuffled, no timer. Ten questions, or as many as you choose
 *   - the list keeps the latest 400 and can be narrowed to some topics or to the round just played
 * Different here: questions are looked up by mode and id instead of by their text, because many
 * of them are a map, a flag or a photo. `topics` are game modes; none means all of them.
 *
 * There are two ways to work through the list (`style`):
 *   classic  the rules above
 *   spaced   nothing leaves. Each question has its own schedule (`s`), and comes back after a longer gap every time
 *            you know it: a day, three days, then further and further apart. How much further adapts to you, see `plan`.
 * Every answer in Review counts for both, so switching loses nothing.
 */
import { shuffle } from '../utils/quiz.js'
import { read, write } from './store.js'

export const KEY = 'geoQuizReview'
export const GOAL = 2
export const SESSION = 10
export const SIZES = [10, 20, 50, 'all']
const LIMIT = 400

export const keyOf = (mode, id) => `${mode}:${id}`
export const list = () => { const l = read(KEY, []); return Array.isArray(l) ? l.filter(m => m && typeof m.k === 'string' && m.k.includes(':')) : [] }
export const due = (l = list()) => l.filter(m => (m.ok || 0) < GOAL)
export const learned = (l = list()) => l.length - due(l).length

// ── spaced repetition ───────────────────────────────────────
export const KNOWN_DAYS = 21      // a gap this long counts as known well
const EASE = 2.5, EASE_MIN = 1.3, EASE_MAX = 3.2, GAP_MAX = 365
const round2 = x => Math.round(x * 100) / 100
const limit = x => round2(Math.min(EASE_MAX, Math.max(EASE_MIN, x)))
/** Midnight, `days` from today: "tomorrow" starts in the morning, not at the minute you last played. */
const dayAfter = (now, days) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime() }
export const daysUntil = (at, now = Date.now()) => Math.max(0, Math.round((dayAfter(at, 0) - dayAfter(now, 0)) / 864e5))

/** Where a new question starts, from how well you do in that game ({ correct, total }): 50% right → shorter gaps, 90% → longer. */
export const startEase = h => (h?.total >= 10 ? limit(EASE + (h.correct / h.total - 0.7)) : EASE)
/**
 * The next schedule { gap: days, ease, due } after one answer.
 * Right: the gap grows by `ease`. Quick answers raise the ease, slow ones lower it, so easy questions soon stay away
 * for months and hard ones keep coming back. Wrong: due again right away, and the gap starts over with a lower ease.
 */
export function plan(s, { right, pace = 'normal', ease = EASE }, now = Date.now()) {
  const old = s && Number.isFinite(s.ease) && Number.isFinite(s.due) ? s : { gap: 0, ease, due: now }
  if (!right) return { gap: 0, ease: limit(old.ease - 0.2), due: now }
  if (old.due > now) return old      // practised early: it shows nothing about the whole gap yet
  const e = limit(old.ease + (pace === 'quick' ? 0.1 : pace === 'slow' ? -0.15 : 0))
  const gap = !old.gap ? (pace === 'quick' && e > EASE ? 2 : 1) : old.gap < 3 ? 3 : Math.min(GAP_MAX, Math.max(old.gap + 1, Math.round(old.gap * e)))
  return { gap, ease: e, due: dayAfter(now, gap) }
}
const planned = m => Number.isFinite(m.s?.due)
export const isDue = (m, now = Date.now()) => !planned(m) || m.s.due <= now
export const isKnown = m => planned(m) && m.s.gap >= KNOWN_DAYS
const fits = ({ only = null, topics = null }) => m => (!only || only.includes(m.k)) && (!topics?.length || topics.includes(m.mode))

/** item: { mode, id, q, c } where q and c are the question and right answer in words. */
export function add({ mode, id, q, c }, at = Date.now()) {
  const l = list(), k = keyOf(mode, id), m = l.find(x => x.k === k)
  if (m) { m.n++; m.ok = 0; m.at = at; m.q = q; m.c = c; if (planned(m)) m.s = plan(m.s, { right: false }, at) } else l.push({ k, mode, id, q, c, n: 1, ok: 0, at })
  if (l.length > LIMIT) l.splice(0, l.length - LIMIT)
  write(KEY, l)
}
/** What can be reviewed now. filter: { only, topics, style, ahead }; ahead = what is not due yet, soonest first. */
export function pool(filter = {}, l = list(), now = Date.now()) {
  const { style = 'classic', ahead = false } = filter || {}, mine = (style === 'spaced' ? l : due(l)).filter(fits(filter || {}))
  if (style !== 'spaced') return mine
  return ahead ? mine.filter(m => !isDue(m, now)).sort((a, b) => a.s.due - b.s.due) : mine.filter(m => isDue(m, now))
}
export function session(filter, random = Math.random, now = Date.now()) {
  const size = filter?.size === 'all' ? undefined : filter?.size || SESSION, p = pool(filter, list(), now)
  // spaced: longest overdue first, then the ones that give you most trouble; what Classic calls learned waits until last
  const since = m => (planned(m) ? m.s.due : (m.ok || 0) >= GOAL ? now : m.at || 0)
  if (filter?.style !== 'spaced') p.sort((a, b) => (a.ok || 0) - (b.ok || 0) || b.n - a.n)
  else if (!filter.ahead) p.sort((a, b) => since(a) - since(b) || (a.s?.ease || EASE) - (b.s?.ease || EASE) || b.n - a.n)
  return shuffle(p.slice(0, size), random)
}

/** Records an answer given in Review. how: { pace, ease }, see `plan`. Returns { ok, learned, days } where days is the time until it is due again. */
export function answer(k, right, at = Date.now(), how = {}) {
  const l = list(), m = l.find(x => x.k === k); if (!m) return { ok: 0, learned: false, days: 0 }
  if (right) m.ok = (m.ok || 0) + 1; else { m.ok = 0; m.n++; m.at = at }
  m.s = plan(m.s, { ...how, right }, at)
  write(KEY, l)
  return { ok: m.ok, learned: m.ok >= GOAL, days: daysUntil(m.s.due, at) }
}
/** Brings over misses recorded by earlier versions, once. `describe(mode, id)` → { q, c } or null. */
export function importOld(misses, describe) {
  if (read(KEY, null) !== null) return 0
  const l = []
  for (const [mode, ids] of Object.entries(misses || {})) for (const id of Array.isArray(ids) ? ids : []) { const d = describe(mode, id); if (d) l.push({ k: keyOf(mode, id), mode, id, ...d, n: 1, ok: 0, at: Date.now() }) }
  write(KEY, l)
  return l.length
}
