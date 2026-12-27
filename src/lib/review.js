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

/** item: { mode, id, q, c } where q and c are the question and right answer in words. */
export function add({ mode, id, q, c }, at = Date.now()) {
  const l = list(), k = keyOf(mode, id), m = l.find(x => x.k === k)
  if (m) { m.n++; m.ok = 0; m.at = at; m.q = q; m.c = c } else l.push({ k, mode, id, q, c, n: 1, ok: 0, at })
  if (l.length > LIMIT) l.splice(0, l.length - LIMIT)
  write(KEY, l)
}
export const pool = ({ only = null, topics = null } = {}, l = list()) => due(l).filter(m => (!only || only.includes(m.k)) && (!topics?.length || topics.includes(m.mode)))
export const session = (filter, random = Math.random) => shuffle(pool(filter).sort((a, b) => (a.ok || 0) - (b.ok || 0) || b.n - a.n).slice(0, filter?.size === 'all' ? undefined : filter?.size || SESSION), random)

/** Records an answer given in Review. Returns { ok, learned }. */
export function answer(k, right, at = Date.now()) {
  const l = list(), m = l.find(x => x.k === k); if (!m) return { ok: 0, learned: false }
  if (right) m.ok = (m.ok || 0) + 1; else { m.ok = 0; m.n++; m.at = at }
  write(KEY, l)
  return { ok: m.ok, learned: m.ok >= GOAL }
}
/** Brings over misses recorded by earlier versions, once. `describe(mode, id)` → { q, c } or null. */
export function importOld(misses, describe) {
  if (read(KEY, null) !== null) return 0
  const l = []
  for (const [mode, ids] of Object.entries(misses || {})) for (const id of Array.isArray(ids) ? ids : []) { const d = describe(mode, id); if (d) l.push({ k: keyOf(mode, id), mode, id, ...d, n: 1, ok: 0, at: Date.now() }) }
  write(KEY, l)
  return l.length
}
