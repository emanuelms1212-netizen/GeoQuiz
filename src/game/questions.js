/**
 * Turns data into questions. Pure: the same data and random numbers give the same question.
 * A question is plain JSON, so an interrupted round can be saved and picked up again:
 *   { mode, id, country, answer, options, accept, typed, fact, q, c, … what the mode shows }
 * q and c are the question and its right answer in words, for Review and the results list.
 */
import { formatPop, sample, shuffle, shuffleOptions } from '../utils/quiz.js'
import { smartPick } from '../utils/questionSelector.js'
import { fuzzyMatch, normalize } from '../utils/fuzzy.js'
import { isState, stateById, STATES } from './states.js'
import { fitsMode, PLACE_MODES, POWERS, TERRITORIES, territoriesIn, territoryById, TERRITORY_QUESTIONS } from './territories.js'

export function makeData(countries, landmarks, trivia) {
  const byId = new Map(countries.map(c => [c.id, c])), byName = new Map(countries.map(c => [c.name, c]))
  // one entry per side of a border; a country's neighbors share its weight, so Russia is not asked more than Portugal
  const borders = countries.flatMap(c => (c.near || []).map(n => ({ id: `${c.id}|${n}`, continent: c.continent, tier: SURPRISE.has(`${c.id}|${n}`) ? 2 : Math.max(c.tier, byId.get(n).tier), share: 1 / c.near.length })))
  const places = [...countries, ...TERRITORIES]
  return { countries, landmarks, trivia, borders, byId, byName, placeById: new Map([...places, ...STATES].map(p => [p.id, p])), placeByName: new Map(places.map(p => [p.name, p])), landmarkById: new Map(landmarks.map(l => [l.id, l])), triviaById: new Map(trivia.map(t => [t.id, t])) }
}

// Flags no one could tell apart at this size: never offered side by side, and both accepted when typed.
export const TWINS = { RO: 'TD', TD: 'RO', ID: 'MC', MC: 'ID' }
// Neither a right nor a wrong answer: these touch only through a territory, a base or a claim, or nearly touch.
const UNCLEAR = ['MA|MR', 'ES|GB', 'CY|GB', 'CU|US', 'FR|NL', 'CA|DK', 'AF|IN', 'NA|ZW', 'BH|SA', 'MY|SG']
// True, but only through French Guiana or Ceuta and Melilla: not for Easy.
const SURPRISE = new Set(['FR|BR', 'BR|FR', 'FR|SR', 'SR|FR', 'ES|MA', 'MA|ES'])
const BORDER_NOTE = { FR: ' French Guiana, in South America, is part of France.', ES: ' It meets Morocco at Ceuta and Melilla.' }
const unclear = id => UNCLEAR.filter(p => p.split('|').includes(id)).map(p => p.split('|').find(x => x !== id))
const LEVEL = { easy: 1, medium: 2, hard: 3, extreme: 3 }
const GAP = { easy: [2.5, 40], medium: [1.35, 6], hard: [1.08, 2.2], extreme: [1.04, 1.45] }   // how far apart two populations may be

const names = (list, not) => list.filter(c => !not.includes(c.id))
/** Three wrong answers. `close` (0–1) is how often they come from the same part of the world, or from `nearby`. */
function wrongs(country, pool, field, { close, random, not = [], nearby = c => c.continent === country.continent }) {
  const out = [], used = new Set([normalize(country[field])])
  const all = names(pool, [country.id, ...not]), near = all.filter(nearby)
  for (let guard = 0; out.length < 3 && guard < 200; guard++) {
    const from = near.length && guard < 60 && random() < close ? near : all     // too few close by: fill up from anywhere
    const c = from[Math.floor(random() * from.length)]
    if (used.has(normalize(c[field]))) continue
    used.add(normalize(c[field])); out.push(c[field])
  }
  return out
}

const levelOf = x => x.tier || (LEVEL[x.difficulty] ?? x.difficulty) || 1
const ROUND = 10, FEW = 12
/** Easy: only the well-known ones. A continent with few of those is topped up with its next best known. */
function wellKnown(list, area) {
  const easy = list.filter(x => levelOf(x) === 1)
  return !area || easy.length >= FEW ? easy : [...list].sort((a, b) => levelOf(a) - levelOf(b) || (b.population || 0) - (a.population || 0)).slice(0, FEW)
}
/** What Map Quiz and Find It can ask about. The last two are about the USA and have a map of their own. */
export const FINDS = ['countries', 'capitals', 'states', 'statecaps']
const ASKED = ['map', 'find']
export const inUSA = finds => finds === 'states' || finds === 'statecaps'

/**
 * places: 'countries', 'both' or 'only' (territories only), for the games in PLACE_MODES
 * terr:   'un' or 'all', which territories those and the Territories game use
 * area:   one continent, or null for the world
 * finds:  what Map Quiz and Find It ask about, see FINDS
 */
export function poolFor(mode, data, difficulty, { places = 'countries', terr = 'all', area = null, finds = 'countries' } = {}) {
  const easily = difficulty === 'easy' ? list => wellKnown(list, area) : list => list, here = id => !area || data.placeById.get(id).continent === area
  if (mode === 'landmark') return easily(data.landmarks.filter(l => here(data.byName.get(l.country).id)))
  if (mode === 'trivia') { const all = data.trivia.filter(q => !area || q.in?.includes(area)); return difficulty === 'medium' ? all.filter(q => levelOf(q) <= 2) : easily(all) }
  if (mode === 'territory') return easily(TERRITORY_QUESTIONS.filter(x => (terr !== 'un' || x.un) && here(about(x.id))))
  if (mode === 'borders') {      // both sides on the continent: Egypt and Libya, not Egypt and Israel
    const all = data.borders.filter(x => x.id.split('|').every(here)), easy = all.filter(x => x.tier === 1)
    return difficulty === 'easy' && (!area || easy.length >= FEW) ? easy : all
  }
  if (ASKED.includes(mode) && inUSA(finds)) return finds === 'states' ? easily(STATES) : easily(STATES.map(s => ({ id: `${s.id}|capital`, tier: s.capTier })))
  const capitals = ASKED.includes(mode) && finds === 'capitals', ask = list => (capitals ? list.map(c => ({ ...c, id: `${c.id}|capital` })) : list)
  // "Which country's capital is Singapore?" is not a question
  const list = ask(easily(data.countries.filter(c => here(c.id) && ((mode !== 'identify' && !capitals) || c.capital !== c.name))))
  if (places === 'countries' || !PLACE_MODES.includes(mode)) return list
  const some = ask(territoriesIn(terr).filter(t => here(t.id) && fitsMode(t, capitals ? 'capital' : mode))), easy = some.filter(t => t.tier === 1), use = difficulty === 'easy' && easy.length >= 12 ? easy : some
  // few among many countries, so they count double
  return places === 'only' ? use : [...list, ...use.map(t => ({ ...t, share: 2 }))]
}

/** Is there enough on a continent for a round of this game? Asia has no territories here, and in Oceania no two countries share a border. */
export const playable = (mode, area, data, { terr = 'all' } = {}) => !area || poolFor(mode, data, 'medium', { area, terr }).length >= ROUND
/** What a round of one game really uses out of what was asked for: settings that do not apply to it, or leave too little to ask, fall away. */
export function settle(mode, data, { places = 'countries', terr = 'all', area = null, finds = 'countries' } = {}) {
  finds = ASKED.includes(mode) && FINDS.includes(finds) ? finds : 'countries'
  const usa = inUSA(finds)
  area = !usa && playable(mode, area, data, { terr }) ? area : null
  places = usa || !PLACE_MODES.includes(mode) ? 'countries' : places
  if (area && places !== 'countries') { const n = poolFor(mode, data, 'medium', { places: 'only', terr, area, finds }).length; places = !n ? 'countries' : n < ROUND ? 'both' : places }
  return { places, terr, area, finds }
}

/** Later questions, and long streaks, lean toward the lesser-known. heat: 0 (start) to 1. */
const weightFor = (difficulty, heat) => item => {
  const lvl = levelOf(item)
  if (difficulty === 'easy') return 1
  if (difficulty === 'medium') return lvl === 1 ? 1.6 - 1.1 * heat : 0.5 + 1.1 * heat
  if (difficulty === 'hard') return lvl === 1 ? 0.6 - 0.35 * heat : 0.9 + 0.6 * heat
  // extreme is about typing, so trivia that can fairly be typed comes up most
  return (lvl === 1 ? 0.4 - 0.2 * heat : 1 + 0.6 * heat) * (item.prompt && typeable(item) ? 9 : 1)
}
const closeness = (difficulty, heat) => ({ easy: 0.15, medium: 0.5, hard: 1, extreme: 1 }[difficulty] + 0.2 * heat)

const about = id => id.split('|')[0]
export function pick(mode, data, { difficulty = 'easy', heat = 0, exclude = new Set(), random = Math.random, places, terr, area = null, finds } = {}) {
  let pool = poolFor(mode, data, difficulty, { places, terr, area, finds })
  const how = { difficulty, heat, random, area }
  if (mode === 'borders' || mode === 'territory') {      // a new place each time, while there are any left
    const been = new Set([...exclude].map(about)), left = pool.filter(x => !been.has(about(x.id))), w = weightFor(difficulty, heat)
    if (left.length) pool = left
    return make(mode, smartPick(pool, mode, { exclude, weight: x => w(x) * (x.share || 1), random }).id, data, how)
  }
  if (mode !== 'population') return make(mode, smartPick(pool, mode, { exclude, weight: x => weightFor(difficulty, heat)(x) * (x.share || 1), random }).id, data, how)
  // two countries far enough apart to be fair, close enough to be interesting
  const [lo, hi] = GAP[difficulty], cap = hi - (hi - lo) * 0.5 * heat
  const used = new Set([...exclude].flatMap(k => k.split('|')))
  for (let guard = 0; ; guard++) {
    const a = smartPick(pool, mode, { exclude: guard < 40 ? used : new Set(), random })
    const fits = pool.filter(b => { const r = Math.max(a.population, b.population) / Math.min(a.population, b.population); return b.id !== a.id && r >= lo && r <= (guard < 60 ? cap : Infinity) && (guard > 90 || (!exclude.has(`${a.id}|${b.id}`) && !exclude.has(`${b.id}|${a.id}`))) })      // a continent can run out of pairs
    const [b] = sample(fits, 1, random)
    if (b) return make(mode, `${a.id}|${b.id}`, data, how)
  }
}

const TYPEABLE = /^what is the (capital|largest|longest|tallest|highest|deepest|smallest)\b|^(which|who) .*\b(called|first)\b/i

const typeable = t => TYPEABLE.test(t.prompt) && !/\d|of the above/i.test(t.answer) && t.answer.split(' ').length <= 3

// Can it be answered without seeing the choices?
const standsAlone = t => !/\bof (these|the following)\b|\bwhich (one|statement)\b|true or false|\bNOT\b/i.test(t.prompt) && !/of the above|^none\b|^(true|false|yes|no)$/i.test(t.answer)

/**
 * The question for one id. Returns null if that id no longer exists.
 * area: the continent being played. The wrong answers come from there too, as far as there are enough.
 * recall: answer from memory. What can fairly be typed is typed; other trivia hides its choices (`reveal`) and you judge yourself.
 */
export function make(mode, id, data, { difficulty = 'easy', heat = 0, random = Math.random, choices = false, recall = false, area = null } = {}) {
  const type = (difficulty === 'extreme' || recall) && !choices, close = area ? 1 : Math.min(1, closeness(difficulty, heat))
  const known = area && difficulty === 'easy' ? new Set(poolFor('map', data, 'easy', { area }).map(c => c.id)) : null
  const others = data.countries.filter(x => x.tier === 1 || difficulty !== 'easy' || known?.has(x.id)), alike = t => x => (area ? x.continent === t.continent : x.region === t.region)
  if (mode === 'trivia') {
    const t = data.triviaById.get(id); if (!t) return null
    const typed = type && typeable(t)
    return { mode, id, category: t.category, prompt: t.prompt, answer: t.answer, options: shuffleOptions(t.options, random), accept: capitalNames(t, data), typed, ...(recall && !typed && standsAlone(t) ? { reveal: true } : {}), fact: t.explanation || '', q: t.prompt, c: t.answer }
  }
  if (mode === 'landmark') {
    const l = data.landmarkById.get(id), c = l && data.byName.get(l.country); if (!c) return null
    const also = l.also || [], not = also.map(n => data.byName.get(n)?.id)
    return { mode, id, country: c.id, name: l.name, img: l.img, wiki: l.wikiTitle, answer: c.name, options: shuffle([c.name, ...wrongs(c, others, 'name', { close, random, not })], random), accept: [...c.aliases, ...also], typed: type, fact: c.fact, q: l.name, c: c.name }
  }
  if (mode === 'population') {
    const [a, b] = String(id).split('|').map(i => data.byId.get(i)); if (!a || !b) return null
    const [big, small] = a.population >= b.population ? [a, b] : [b, a], times = big.population / small.population
    const side = c => ({ id: c.id, name: c.name, continent: c.continent, population: c.population })
    return { mode, id, sides: [side(a), side(b)], answer: big.name, options: [a.name, b.name], accept: [], typed: false,
      fact: times >= 1.95 ? `${big.name} has about ${times >= 10 ? Math.round(times).toLocaleString('en-US') : +times.toFixed(1)} times as many people as ${small.name}.` : `${big.name} has about ${Math.max(1, Math.round((times - 1) * 100))}% more people than ${small.name}.`,
      q: `${a.name} or ${b.name}: more people?`, c: `${big.name} (${formatPop(big.population)})` }
  }
  if (mode === 'borders') {
    const [c, n] = String(id).split('|').map(i => data.byId.get(i)); if (!n || !c?.near.includes(n.id)) return null
    const near = c.near.map(i => data.byId.get(i)), not = [c.id, ...c.near, ...unclear(c.id)]
    // the tricky ones are one border further on
    const ring = new Set(near.flatMap(x => x.near).filter(i => !not.includes(i)))
    const home = others.filter(x => ring.has(x.id) && [c.continent, n.continent].includes(x.continent))
    const nearby = home.length >= 4 ? x => home.includes(x) : x => (ring.has(x.id) && !area) || x.continent === n.continent
    const list = near.map(x => x.name).sort(), all = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `only ${list[0]}`
    return { mode, id, country: c.id, name: c.name, answer: n.name, options: shuffle([n.name, ...wrongs(n, others, 'name', { close, random, not, nearby })], random), accept: near.flatMap(x => [x.name, ...x.aliases]), any: c.near, typed: type,
      fact: `${c.name} borders ${all}.${BORDER_NOTE[c.id] || ''}`, q: `Which country borders ${c.name}?`, c: type && near.length > 1 ? `${n.name}, among others` : n.name }
  }
  if (mode === 'territory') {
    const [tid, kind] = String(id).split('|'), t = TERRITORY_QUESTIONS.some(x => x.id === id) && territoryById.get(tid); if (!t) return null
    const power = data.byId.get(t.by), nearby = alike(t)
    const shared = { mode, id, kind, un: t.un, place: t.id, shape: t.id, name: t.name, typed: type, fact: kind === 'who' ? t.fact : factOf(t, data) }
    if (kind === 'who') return { ...shared, answer: power.name, options: shuffle([power.name, ...sample(POWERS.filter(p => p !== t.by), 3, random).map(p => data.byId.get(p).name)], random), accept: power.aliases, q: t.un ? `Who administers ${t.name}?` : `Which country does ${t.name} belong to?`, c: power.name }
    if (kind === 'capital') return { ...shared, answer: t.capital, options: shuffle([t.capital, ...wrongs(t, TERRITORIES.filter(x => x.capital), 'capital', { close, random, nearby })], random), accept: t.capitalAliases, q: `Capital of ${t.name}`, c: t.capital }
    return { ...shared, answer: t.name, options: shuffle([t.name, ...wrongs(t, TERRITORIES, 'name', { close, random, nearby })], random), accept: t.aliases, q: kind === 'flag' ? 'Whose flag is this?' : 'The highlighted territory', c: t.name }
  }
  if (mode === 'find' && id?.endsWith?.('|capital')) {      // a capital: choose the country, territory or state it is in
    const at = about(id), p = data.placeById.get(at); if (!p?.capital) return null
    return { mode, id, kind: 'capital', ...(isState(at) ? { region: p.region } : { country: at, continent: p.continent }), ...(territoryById.has(at) ? { territory: true } : {}), answer: at, name: p.capital, options: null, accept: [], typed: false, fact: `${p.capital} is in ${p.name}.`, q: `Find ${p.capital}`, c: p.name }
  }
  if (mode === 'map' && (isState(id) || id?.endsWith?.('|capital'))) {      // a place lights up: name its capital, or the state
    const at = about(id), p = data.placeById.get(at), usa = isState(at), capital = id !== at; if (!p || (capital && !p.capital)) return null
    const field = capital ? 'capital' : 'name', terr = territoryById.has(at), pool = usa ? STATES : terr ? TERRITORIES.filter(x => x.capital) : others
    return { mode, id, ...(capital ? { kind: 'capital' } : {}), place: at, ...(usa ? {} : { country: at, continent: p.continent }), ...(terr ? { territory: true } : {}), answer: p[field],
      options: shuffle([p[field], ...wrongs(p, pool, field, { close, random, ...(usa ? { nearby: x => x.region === p.region } : terr ? { nearby: alike(p) } : {}) })], random), accept: (capital && p.capitalAliases) || [], typed: type,
      fact: capital ? `${p.capital} is in ${p.name}.` : p.fact, q: capital ? `Capital of ${p.name}` : 'The highlighted state', c: p[field] }
  }
  if (isState(id)) { const s = mode === 'find' && stateById.get(id); return s ? { mode, id, region: s.region, answer: id, name: s.name, options: null, accept: [], typed: false, fact: s.fact, q: `Find ${s.name}`, c: s.name } : null }
  const t = territoryById.get(id)
  if (t && fitsMode(t, mode)) {      // a territory in one of the games about countries
    const shared = { mode, id, country: t.id, territory: true, continent: t.continent, fact: factOf(t, data) }, nearby = alike(t)
    if (mode === 'find') return { ...shared, answer: t.id, name: t.name, options: null, accept: [], typed: false, q: `Find ${t.name}`, c: t.name }
    if (mode === 'capital') return { ...shared, name: t.name, answer: t.capital, options: shuffle([t.capital, ...wrongs(t, TERRITORIES.filter(x => x.capital), 'capital', { close, random, nearby })], random), accept: t.capitalAliases, typed: type, q: `Capital of ${t.name}`, c: t.capital }
    const named = { ...shared, answer: t.name, options: shuffle([t.name, ...wrongs(t, TERRITORIES, 'name', { close, random, nearby })], random), accept: t.aliases, typed: type, c: t.name }
    return mode === 'identify' ? { ...named, capital: t.capital, q: `Whose capital is ${t.capital}?` } : { ...named, q: mode === 'flag' ? 'Whose flag is this?' : 'The highlighted territory' }
  }
  const c = data.byId.get(id); if (!c) return null
  const shared = { mode, id, country: c.id, continent: c.continent, fact: c.fact }
  const nameIt = not => ({ answer: c.name, options: shuffle([c.name, ...wrongs(c, others, 'name', { close, random, not })], random), accept: c.aliases, typed: type })
  switch (mode) {
    case 'map': return { ...shared, ...nameIt(), q: 'The highlighted country', c: c.name }
    case 'find': return { ...shared, answer: c.id, name: c.name, options: null, accept: [], typed: false, q: `Find ${c.name}`, c: c.name }
    case 'flag': { const twin = data.byId.get(TWINS[c.id]), n = nameIt(twin ? [twin.id] : []); return { ...shared, ...n, accept: twin ? [...n.accept, twin.name, ...twin.aliases] : n.accept, q: 'Whose flag is this?', c: c.name } }
    case 'identify': return { ...shared, ...nameIt(), capital: c.capital, q: `Whose capital is ${c.capital}?`, c: c.name }
    case 'capital': return { ...shared, name: c.name, answer: c.capital, options: shuffle([c.capital, ...wrongs(c, others, 'capital', { close, random })], random), accept: c.capitalAliases || [], typed: type, q: `Capital of ${c.name}`, c: c.capital }
    default: return null
  }
}
function factOf(t, data) { const p = t.un && data.byId.get(t.by); return p ? `${t.fact} Administered by ${/^United/.test(p.name) ? 'the ' : ''}${p.name}.` : t.fact }
function capitalNames(t, data) {
  const m = /^What is the capital of (?:the )?(.+)\?$/.exec(t.prompt), c = m && data.byName.get(m[1])
  return c ? [c.capital, ...(c.capitalAliases || [])] : []
}

/** Is `given` (an option, a country id on the map, or typed text) right? */
export function isRight(q, given, data) {
  // French Guiana is France, so tapping it finds France even while it can also be asked about by itself
  if (!q.typed) return given === q.answer || (q.mode === 'find' && !!given && territoryById.get(given)?.part === q.answer)
  const isCapital = q.mode === 'capital' || q.kind === 'capital' || (q.mode === 'trivia' && /capital/i.test(q.q))
  const from = isState(q.id) ? STATES : q.mode === 'territory' || q.territory ? [...data.countries, ...TERRITORIES.filter(t => t.id !== (q.place || q.country))] : data.countries, word = c => (isCapital ? c.capital : c.name)
  const others = from.filter(c => word(c) && word(c) !== q.answer && !q.accept.includes(word(c))).map(word)
  return fuzzyMatch(given, q.answer, q.accept, q.mode === 'trivia' ? [...others, ...q.options.filter(o => o !== q.answer)] : others)
}
/** The neighbor someone meant, when any neighbor counts; otherwise the country they chose or typed. */
export function countryMeant(q, given, data) {
  if (given === null) return null
  const exact = data.byName.get(given) || data.countries.find(c => [c.name, ...c.aliases].some(n => normalize(n) === normalize(given)))
  return exact || (q.any || []).map(i => data.byId.get(i)).find(c => fuzzyMatch(given, c.name, c.aliases)) || null
}
/** The flag a question is about, if it is about a flag. */
export const flagIn = ({ mode, id }) => (mode === 'flag' ? id : mode === 'territory' && id.endsWith('|flag') ? about(id) : null)
/** For Review: what a saved mode and id is about, in words. */
export const describe = data => (mode, id) => { const q = make(mode, id, data, { choices: true }); return q && { q: q.q, c: q.c } }
