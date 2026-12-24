/**
 * Turns data into questions. Pure: the same data and random numbers give the same question.
 * A question is plain JSON, so an interrupted round can be saved and picked up again:
 *   { mode, id, country, answer, options, accept, typed, fact, q, c, … what the mode shows }
 * q and c are the question and its right answer in words, for Review and the results list.
 */
import { formatPop, sample, shuffle, shuffleOptions } from '../utils/quiz.js'
import { smartPick } from '../utils/questionSelector.js'
import { fuzzyMatch, normalize } from '../utils/fuzzy.js'

export function makeData(countries, landmarks, trivia) {
  const byId = new Map(countries.map(c => [c.id, c])), byName = new Map(countries.map(c => [c.name, c]))
  return { countries, landmarks, trivia, byId, byName, landmarkById: new Map(landmarks.map(l => [l.id, l])), triviaById: new Map(trivia.map(t => [t.id, t])) }
}

// Flags no one could tell apart at this size: never offered side by side, and both accepted when typed.
export const TWINS = { RO: 'TD', TD: 'RO', ID: 'MC', MC: 'ID' }
const LEVEL = { easy: 1, medium: 2, hard: 3, extreme: 3 }
const GAP = { easy: [2.5, 40], medium: [1.35, 6], hard: [1.08, 2.2], extreme: [1.04, 1.45] }   // how far apart two populations may be

const names = (list, not) => list.filter(c => !not.includes(c.id))
/** Three wrong answers. `close` (0–1) is how often they come from the same part of the world. */
function wrongs(country, pool, field, { close, random, not = [] }) {
  const out = [], used = new Set([normalize(country[field])])
  const all = names(pool, [country.id, ...not]), near = all.filter(c => c.continent === country.continent)
  for (let guard = 0; out.length < 3 && guard < 200; guard++) {
    const from = near.length && random() < close ? near : all, c = from[Math.floor(random() * from.length)]
    if (used.has(normalize(c[field]))) continue
    used.add(normalize(c[field])); out.push(c[field])
  }
  return out
}

export function poolFor(mode, data, difficulty) {
  if (mode === 'landmark') return difficulty === 'easy' ? data.landmarks.filter(l => l.difficulty === 1) : data.landmarks
  if (mode === 'trivia') return data.trivia.filter(q => LEVEL[q.difficulty] <= LEVEL[difficulty])
  const all = difficulty === 'easy' ? data.countries.filter(c => c.tier === 1) : data.countries
  // "Which country's capital is Singapore?" is not a question
  return mode === 'identify' ? all.filter(c => c.capital !== c.name) : all
}

/** Later questions, and long streaks, lean toward the lesser-known. heat: 0 (start) to 1. */
const weightFor = (difficulty, heat) => item => {
  const lvl = item.tier || (LEVEL[item.difficulty] ?? item.difficulty) || 1
  if (difficulty === 'easy') return 1
  if (difficulty === 'medium') return lvl === 1 ? 1.6 - 1.1 * heat : 0.5 + 1.1 * heat
  if (difficulty === 'hard') return lvl === 1 ? 0.6 - 0.35 * heat : 0.9 + 0.6 * heat
  // extreme is about typing, so trivia that can fairly be typed comes up most
  return (lvl === 1 ? 0.4 - 0.2 * heat : 1 + 0.6 * heat) * (item.prompt && typeable(item) ? 9 : 1)
}
const closeness = (difficulty, heat) => ({ easy: 0.15, medium: 0.5, hard: 1, extreme: 1 }[difficulty] + 0.2 * heat)

export function pick(mode, data, { difficulty = 'easy', heat = 0, exclude = new Set(), random = Math.random } = {}) {
  const pool = poolFor(mode, data, difficulty)
  if (mode !== 'population') return make(mode, smartPick(pool, mode, { exclude, weight: weightFor(difficulty, heat), random }).id, data, { difficulty, heat, random })
  // two countries far enough apart to be fair, close enough to be interesting
  const [lo, hi] = GAP[difficulty], cap = hi - (hi - lo) * 0.5 * heat
  const used = new Set([...exclude].flatMap(k => k.split('|')))
  for (let guard = 0; ; guard++) {
    const a = smartPick(pool, mode, { exclude: guard < 40 ? used : new Set(), random })
    const fits = pool.filter(b => { const r = Math.max(a.population, b.population) / Math.min(a.population, b.population); return b.id !== a.id && r >= lo && r <= (guard < 60 ? cap : Infinity) && !exclude.has(`${a.id}|${b.id}`) && !exclude.has(`${b.id}|${a.id}`) })
    const [b] = sample(fits, 1, random)
    if (b) return make(mode, `${a.id}|${b.id}`, data, { difficulty, heat, random })
  }
}

const TYPEABLE = /^what is the (capital|largest|longest|tallest|highest|deepest|smallest)\b|^(which|who) .*\b(called|first)\b/i

const typeable = t => TYPEABLE.test(t.prompt) && !/\d|of the above/i.test(t.answer) && t.answer.split(' ').length <= 3

/** The question for one id. Returns null if that id no longer exists. */
export function make(mode, id, data, { difficulty = 'easy', heat = 0, random = Math.random, choices = false } = {}) {
  const type = difficulty === 'extreme' && !choices, close = Math.min(1, closeness(difficulty, heat))
  if (mode === 'trivia') {
    const t = data.triviaById.get(id); if (!t) return null
    const typed = type && typeable(t)
    return { mode, id, category: t.category, prompt: t.prompt, answer: t.answer, options: shuffleOptions(t.options, random), accept: capitalNames(t, data), typed, fact: t.explanation || '', q: t.prompt, c: t.answer }
  }
  if (mode === 'landmark') {
    const l = data.landmarkById.get(id), c = l && data.byName.get(l.country); if (!c) return null
    const also = l.also || [], not = also.map(n => data.byName.get(n)?.id)
    const pool = data.countries.filter(x => x.tier === 1 || difficulty !== 'easy')
    return { mode, id, country: c.id, name: l.name, img: l.img, wiki: l.wikiTitle, answer: c.name, options: shuffle([c.name, ...wrongs(c, pool, 'name', { close, random, not })], random), accept: [...c.aliases, ...also], typed: type, fact: c.fact, q: l.name, c: c.name }
  }
  if (mode === 'population') {
    const [a, b] = String(id).split('|').map(i => data.byId.get(i)); if (!a || !b) return null
    const [big, small] = a.population >= b.population ? [a, b] : [b, a], times = big.population / small.population
    const side = c => ({ id: c.id, name: c.name, continent: c.continent, population: c.population })
    return { mode, id, sides: [side(a), side(b)], answer: big.name, options: [a.name, b.name], accept: [], typed: false,
      fact: times >= 1.95 ? `${big.name} has about ${times >= 10 ? Math.round(times).toLocaleString('en-US') : +times.toFixed(1)} times as many people as ${small.name}.` : `${big.name} has about ${Math.max(1, Math.round((times - 1) * 100))}% more people than ${small.name}.`,
      q: `${a.name} or ${b.name}: more people?`, c: `${big.name} (${formatPop(big.population)})` }
  }
  const c = data.byId.get(id); if (!c) return null
  const pool = data.countries.filter(x => x.tier === 1 || difficulty !== 'easy')
  const shared = { mode, id, country: c.id, continent: c.continent, fact: c.fact }
  const nameIt = not => ({ answer: c.name, options: shuffle([c.name, ...wrongs(c, pool, 'name', { close, random, not })], random), accept: c.aliases, typed: type })
  switch (mode) {
    case 'map': return { ...shared, ...nameIt(), q: 'The highlighted country', c: c.name }
    case 'find': return { ...shared, answer: c.id, name: c.name, options: null, accept: [], typed: false, q: `Find ${c.name}`, c: c.name }
    case 'flag': { const twin = data.byId.get(TWINS[c.id]), n = nameIt(twin ? [twin.id] : []); return { ...shared, ...n, accept: twin ? [...n.accept, twin.name, ...twin.aliases] : n.accept, q: 'Whose flag is this?', c: c.name } }
    case 'identify': return { ...shared, ...nameIt(), capital: c.capital, q: `Whose capital is ${c.capital}?`, c: c.name }
    case 'capital': return { ...shared, name: c.name, answer: c.capital, options: shuffle([c.capital, ...wrongs(c, pool, 'capital', { close, random })], random), accept: c.capitalAliases || [], typed: type, q: `Capital of ${c.name}`, c: c.capital }
    default: return null
  }
}
function capitalNames(t, data) {
  const m = /^What is the capital of (?:the )?(.+)\?$/.exec(t.prompt), c = m && data.byName.get(m[1])
  return c ? [c.capital, ...(c.capitalAliases || [])] : []
}

/** Is `given` (an option, a country id on the map, or typed text) right? */
export function isRight(q, given, data) {
  if (!q.typed) return given === q.answer
  const isCapital = q.mode === 'capital' || (q.mode === 'trivia' && /capital/i.test(q.q))
  const others = data.countries.filter(c => (isCapital ? c.capital : c.name) !== q.answer && !q.accept.includes(c.name)).map(c => (isCapital ? c.capital : c.name))
  return fuzzyMatch(given, q.answer, q.accept, q.mode === 'trivia' ? [...others, ...q.options.filter(o => o !== q.answer)] : others)
}
/** For Review: what a saved mode and id is about, in words. */
export const describe = data => (mode, id) => { const q = make(mode, id, data, { choices: true }); return q && { q: q.q, c: q.c } }
