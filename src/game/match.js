/**
 * Playing a friend, without a server.
 *   pass  two people, one device: they take turns, and each pair of questions is the same game at the same level
 *   link  you play a set of questions, then send a link holding those questions and your answers.
 *         Your friend plays the same set, with the same choices in the same order.
 * A match is a round whose questions were all drawn at the start (round.queue).
 */
import { MODES, modeById } from './modes.js'
import { make, pick, playable, poolFor, settle } from './questions.js'
import { CONTINENTS } from './areas.js'
import { levelAt, start } from './round.js'
import { isState } from './states.js'
import { DIFFICULTIES } from '../lib/settings.js'
import { isObject, read, write } from '../lib/store.js'
import { shuffle } from '../utils/quiz.js'

export const COUNTS = [5, 10, 20], NAME_MAX = 14
const KEY = 'geoQuizVersus'
const tidy = (s, or) => (typeof s === 'string' && s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)) || or
export const nameOr = tidy

export function getSetup() {
  const s = read(KEY, null), o = isObject(s) ? s : {}, names = Array.isArray(o.names) ? o.names : []
  return {
    kind: o.kind === 'link' ? 'link' : 'pass', names: [0, 1].map(i => tidy(names[i], '')),
    mode: modeById[o.mode] ? o.mode : 'mixed', difficulty: DIFFICULTIES.includes(o.difficulty) ? o.difficulty : 'easy', count: COUNTS.includes(o.count) ? o.count : 10,
  }
}
export const saveSetup = s => write(KEY, s)

/** `turns` questions; with `each` = 2 they come in pairs of the same game and level. */
export function drawQueue({ mode, difficulty, count, each = 1, places = 'countries', terr = 'all', area = null, finds = 'countries' }, data, random = Math.random) {
  const asked = {}, queue = [], bag = []
  for (let i = 0; i < count; i++) {
    if (mode === 'mixed' && !bag.length) bag.push(...shuffle(MODES.map(m => m.id).filter(m => playable(m, area, data, { terr })), random))
    const m = mode === 'mixed' ? bag.pop() : mode, level = levelAt(difficulty, i, count), seen = (asked[m] ||= new Set()), use = settle(m, data, { places, terr, area, finds })
    // too few territories for a long match: bring the countries in rather than ask twice
    if (use.places === 'only' && mode !== 'mixed' && poolFor(m, data, level, use).length < count * each) use.places = 'both'
    for (let k = 0; k < each; k++) {
      const draw = () => pick(m, data, { difficulty: level, heat: 0.5, exclude: seen, random, ...use }).id
      let id = draw()
      // a small continent has been asked in full: begin again, just not with the last one
      if (seen.has(id)) { const last = [...seen].at(-1); seen.clear(); seen.add(last); id = draw() }
      seen.add(id); queue.push({ mode: m, id, level })
    }
  }
  return queue
}

export function startMatch(setup, data, random = Math.random) {
  const pass = setup.kind === 'pass', { mode, difficulty } = setup, seed = Math.floor(random() * 2 ** 31)
  const match = pass ? { kind: 'pass', seed, names: [tidy(setup.names[0], 'Player 1'), tidy(setup.names[1], 'Player 2')] } : { kind: 'link', seed, name: tidy(setup.names[0], 'A friend'), rival: null }
  return start({ mode, difficulty, format: 'ten', area: setup.area, finds: setup.finds, queue: drawQueue({ ...setup, each: pass ? 2 : 1 }, data, random), match }, data)
}
/** The same questions someone sent, for the person who opened the link. */
export const acceptChallenge = (c, name, data) => start({ mode: c.mode, difficulty: c.difficulty, format: 'ten', area: c.area, finds: c.finds, queue: c.queue, match: { kind: 'link', seed: c.seed, name: tidy(name, 'You'), rival: c.players[0] } }, data)

/** Who is on: 0 or 1. */
export const turnOf = r => r.marks.length % 2
export const sidesOf = r => [0, 1].map(i => { const marks = r.marks.filter((_, k) => k % 2 === i); return { name: r.match.names[i], marks, score: count(marks) } })
export const count = marks => marks.filter(m => m === 'ok').length
/** 0 or 1 for the winner, null for a draw. */
export const winner = ([a, b]) => (count(a.marks) === count(b.marks) ? null : count(a.marks) > count(b.marks) ? 0 : 1)

// ── the link ────────────────────────────────────────────────
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const un64 = s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))
const bits = marks => marks.map(m => (m === 'ok' ? 1 : 0)).join('')

/** players: [the one who set it, then the friend once they have played]. */
export function encode({ mode, difficulty, seed, queue, players, area = null }) {
  return b64(JSON.stringify([1, mode, difficulty, seed, queue.map(q => [q.mode, q.id, DIFFICULTIES.indexOf(q.level)]), players.map(p => [p.name, bits(p.marks)]), ...(area ? [CONTINENTS.indexOf(area)] : [])]))
}
/** What Map Quiz or Find It asked about, told by a question's id. */
const findsOf = id => (isState(id) ? (id.endsWith('|capital') ? 'statecaps' : 'states') : id.endsWith('|capital') ? 'capitals' : 'countries')
/** Reads a link. Anything that is not a complete, playable challenge gives null. */
export function decode(code, data) {
  try {
    const [v, mode, difficulty, seed, items, people, where] = JSON.parse(un64(code))
    if (v !== 1 || !(mode === 'mixed' || modeById[mode]) || !DIFFICULTIES.includes(difficulty) || !Number.isInteger(seed)) return null
    if (!COUNTS.includes(items.length) || people.length < 1 || people.length > 2) return null
    const queue = items.map(([m, id, l]) => ({ mode: m, id: String(id), level: DIFFICULTIES[l] })), area = CONTINENTS[where] || null
    if (queue.some(q => !modeById[q.mode] || !q.level || q.level === 'rising' || !make(q.mode, q.id, data, { difficulty: q.level, area }))) return null
    const players = people.map(([name, b]) => ({ name: tidy(name, 'A friend'), marks: [...b].map(x => (x === '1' ? 'ok' : 'no')) }))
    if (players.some(p => p.marks.length !== queue.length)) return null
    return { mode, difficulty, seed, queue, players, area, finds: ['map', 'find'].includes(mode) ? findsOf(queue[0].id) : 'countries' }
  } catch { return null }
}
/** The link to send once a link round is over: your result, or both results if you were answering a challenge. */
export function linkFor(r, base = `${location.origin}${location.pathname}`) {
  const me = { name: r.match.name, marks: r.marks }
  return `${base}#/duel/${encode({ mode: r.mode, difficulty: r.difficulty, seed: r.match.seed, queue: r.queue, area: r.area, players: r.match.rival ? [r.match.rival, me] : [me] })}`
}
