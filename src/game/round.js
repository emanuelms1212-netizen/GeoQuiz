/**
 * One round, as plain data and pure steps: start → answer → next → … → over.
 * A second answer to the same question, or a next before an answer, does nothing.
 */
import { keyOf } from '../lib/review.js'
import { isRight, make, pick } from './questions.js'

export const LIVES = 3, RUSH_MS = 60000, TEN = 10

const heatOf = r => (r.format === 'ten' ? r.marks.length / TEN : Math.min(1, r.streak / 12))
function draw(r, data, random) {
  if (r.review) { const t = r.queue[r.marks.length]; return t ? make(t.mode, t.id, data, { difficulty: 'medium', choices: true, random }) : null }
  return pick(r.mode, data, { difficulty: r.difficulty, heat: heatOf(r), exclude: new Set(r.asked), random })
}
export const totalOf = r => (r.review ? r.queue.length : r.format === 'ten' ? TEN : null)

export function start({ mode, difficulty, format, review = false, queue = [] }, data, random = Math.random, now = Date.now()) {
  const r = { v: 1, mode, difficulty, format, review, queue, n: 0, phase: 'ask', given: null, right: null, marks: [], correct: 0, streak: 0, bestStreak: 0, lives: format === 'lives' ? LIVES : null, left: format === 'rush' ? RUSH_MS : null, asked: [], missed: [], found: [], at: now, ms: 0 }
  r.q = draw(r, data, random)
  return r.q ? { ...r, asked: [r.q.id] } : { ...r, phase: 'over' }
}

export function answer(r, given, data) {
  if (r.phase !== 'ask') return r
  const right = given !== null && isRight(r.q, given, data), streak = right ? r.streak + 1 : 0
  return {
    ...r, phase: 'told', given, right, marks: [...r.marks, right ? 'ok' : 'no'], correct: r.correct + (right ? 1 : 0),
    streak, bestStreak: Math.max(r.bestStreak, streak), lives: r.lives === null || right ? r.lives : r.lives - 1,
    missed: right ? r.missed : [...r.missed, { k: keyOf(r.q.mode, r.q.id), q: r.q.q, c: r.q.c, mode: r.q.mode, country: r.q.country || null }],
  }
}
const spent = r => (totalOf(r) !== null && r.marks.length >= totalOf(r)) || r.lives === 0 || (r.left !== null && r.left <= 0)

export function next(r, data, random = Math.random) {
  if (r.phase !== 'told') return r
  if (spent(r)) return { ...r, phase: 'over' }
  let q = draw(r, data, random)
  if (!q) return { ...r, phase: 'over' }
  // everything has been asked: begin again, just not with the one that was only now on screen
  if (!r.review && r.asked.includes(q.id)) q = draw({ ...r, asked: [r.q.id] }, data, random)
  const asked = r.asked.includes(q.id) ? [q.id] : [...r.asked, q.id]
  return { ...r, phase: 'ask', given: null, right: null, q, n: r.n + 1, asked }
}
/** Time passing while a question is open. Running out ends the round. */
export function tick(r, ms) {
  if (r.phase !== 'ask') return r
  const left = r.left === null ? null : Math.max(0, r.left - ms)
  return { ...r, ms: r.ms + ms, left, phase: left === 0 ? 'over' : r.phase }
}
export const finish = r => (r.phase === 'over' ? r : { ...r, phase: 'over' })

/** A saved round is only used if it still makes sense. */
export function revive(saved, data, now = Date.now()) {
  if (!saved || saved.v !== 1 || saved.review || saved.phase === 'over' || now - saved.at > 864e5 || !Array.isArray(saved.marks) || !saved.q) return null
  if (!make(saved.q.mode, saved.q.id, data) || !saved.q.answer) return null
  // typing used to be part of Hard; it is Extreme now
  return saved.q.typed && saved.difficulty === 'hard' ? { ...saved, difficulty: 'extreme' } : saved
}
