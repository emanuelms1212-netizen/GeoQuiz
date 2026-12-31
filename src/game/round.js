/**
 * One round, as plain data and pure steps: start → answer → next → … → over.
 * A second answer to the same question, or a next before an answer, does nothing.
 */
import { keyOf } from '../lib/review.js'
import { isRight, make, pick, settle } from './questions.js'
import { seeded } from '../utils/quiz.js'

export const LIVES = { lives: 3, one: 1 }, RUSH_MS = 60000, TEN = 10
/** What a miss costs in a Timed round. High enough that guessing never beats knowing. */
export const MISS_MS = 10000

const STEPS = ['easy', 'medium', 'hard', 'extreme'], STEP = 5
/** The level of question `i`. Rising climbs through all of them: over the round if it has an end, otherwise every five questions. */
export const levelAt = (difficulty, i, total) => (difficulty !== 'rising' ? difficulty : STEPS[Math.min(3, Math.floor(total ? i * 10 / (total * 3) : i / STEP))])
const heatOf = r => (r.format === 'ten' || r.format === 'timed' ? r.marks.length / TEN : Math.min(1, r.streak / 12))
function draw(r, data, random) {
  if (r.review) { const t = r.queue[r.marks.length]; return t ? make(t.mode, t.id, data, { difficulty: 'medium', choices: !r.recall, recall: r.recall, random }) : null }
  if (r.match) { const i = r.marks.length, t = r.queue[i], q = t && make(t.mode, t.id, data, { difficulty: t.level, heat: 0.5, random: seeded(r.match.seed + i), area: r.area }); return q ? { ...q, level: t.level } : null }
  const level = levelAt(r.difficulty, r.marks.length, totalOf(r))
  return { ...pick(r.mode, data, { difficulty: level, heat: r.difficulty === 'rising' ? 0.5 : heatOf(r), exclude: new Set(r.asked), random, places: r.places, terr: r.terr, area: r.area, finds: r.finds }), level }
}
export const totalOf = r => (r.review || r.match ? r.queue.length : r.format === 'ten' || r.format === 'timed' ? TEN : null)
/** The result of a Timed round, also while it is still going: thinking time, plus the cost of each miss. */
export const timeOf = r => r.ms + (r.marks.length - r.correct) * MISS_MS

export function start({ mode, difficulty, format, review = false, queue = [], match = null, places = 'countries', terr = 'all', area = null, finds = 'countries', recall = false, style = 'classic' }, data, random = Math.random, now = Date.now()) {
  if (!review && !match) ({ places, area, finds } = settle(mode, data, { places, terr, area, finds }))
  const r = { v: 1, mode, difficulty, format, review, queue, match, places, terr, area, finds, recall, style, n: 0, phase: 'ask', given: null, right: null, marks: [], correct: 0, streak: 0, bestStreak: 0, lives: LIVES[format] ?? null, left: format === 'rush' ? RUSH_MS : null, asked: [], missed: [], found: [], at: now, ms: 0, from: 0, times: [] }
  r.q = draw(r, data, random)
  return r.q ? { ...r, asked: [r.q.id] } : { ...r, phase: 'over' }
}

export function answer(r, given, data) {
  if (r.phase !== 'ask') return r
  const right = given !== null && isRight(r.q, given, data), streak = right ? r.streak + 1 : 0
  return {
    ...r, phase: 'told', given, right, marks: [...r.marks, right ? 'ok' : 'no'], correct: r.correct + (right ? 1 : 0),
    streak, bestStreak: Math.max(r.bestStreak, streak), lives: r.lives === null || right ? r.lives : r.lives - 1,
    times: [...(r.times || []), r.ms - (r.from || 0)],
    missed: right ? r.missed : [...r.missed, { k: keyOf(r.q.mode, r.q.id), id: r.q.id, q: r.q.q, c: r.q.c, mode: r.q.mode, country: r.q.country || null }],
  }
}
const spent = r => (totalOf(r) !== null && r.marks.length >= totalOf(r)) || r.lives === 0 || (r.left !== null && r.left <= 0)

export function next(r, data, random = Math.random) {
  if (r.phase !== 'told') return r
  if (spent(r)) return { ...r, phase: 'over' }
  let q = draw(r, data, random)
  if (!q) return { ...r, phase: 'over' }
  // everything has been asked: begin again, just not with the one that was only now on screen
  if (!r.review && !r.match && r.asked.includes(q.id)) q = draw({ ...r, asked: [r.q.id] }, data, random)
  const asked = r.asked.includes(q.id) ? [q.id] : [...r.asked, q.id]
  return { ...r, phase: 'ask', given: null, right: null, q, n: r.n + 1, asked, from: r.ms }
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
  // the map used to call territories by name
  if (saved.q.shape?.startsWith?.('~')) saved = { ...saved, q: { ...saved.q, shape: saved.q.place } }
  // typing used to be part of Hard; it is Extreme now
  return saved.q.typed && saved.difficulty === 'hard' ? { ...saved, difficulty: 'extreme' } : saved
}
