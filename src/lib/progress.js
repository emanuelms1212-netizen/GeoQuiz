/** Everything the player has achieved. Existing keys keep their shape so old saves still count. */
import { isObject, read, remove, write } from './store.js'

const HISTORY = 'geoQuizHistory'      // { mode: { correct, total } }, since the first version
const STREAK = 'geoQuizStreak'        // { current, best, lastDate }, days in a row
const DAYS = 'geoQuizDays'            // { '2026-12-24': { n, ok } }
const BESTS = 'geoQuizBests'          // { 'capital|easy|ten': { score, streak, at } }
const ATLAS = 'geoQuizAtlas'          // { FR: ['capital', 'flag'] }, modes it was right in
const STAMPS = 'geoQuizStamps'        // { id: timestamp }
const SPLIT = 'geoQuizSplit'          // Hard has been split into Hard and Extreme
const RUN = 'geoQuizRun'              // best answer streak

const obj = k => { const v = read(k, {}); return isObject(v) ? v : {} }
const num = v => (Number.isFinite(v) && v > 0 ? v : 0)
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const before = (key, n = 1) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - n)) }

export const getHistory = () => Object.fromEntries(Object.entries(obj(HISTORY)).filter(([, v]) => isObject(v)).map(([k, v]) => [k, { correct: Math.min(num(v.correct), num(v.total)), total: num(v.total) }]).filter(([, v]) => v.total))
export const getDays = () => obj(DAYS)
export const getAtlas = () => obj(ATLAS)
export const getStamps = () => obj(STAMPS)
export const getBestRun = () => num(read(RUN, 0))
export function getStreak(today = dayKey()) {
  const s = obj(STREAK), alive = s.lastDate === today || s.lastDate === before(today)
  return { current: alive ? num(s.current) : 0, best: num(s.best), today: s.lastDate === today }
}
/** 0 not yet, 1 right once, 2 right in two modes, 3 right in three or more. */
export const knowledge = modes => Math.min(3, Array.isArray(modes) ? modes.length : 0)

/** One answered question. `country` is a country id when the question was about one country. */
export function recordAnswer({ mode, right, country, run = 0 }, today = dayKey()) {
  const h = obj(HISTORY), p = isObject(h[mode]) ? h[mode] : {}
  h[mode] = { correct: num(p.correct) + (right ? 1 : 0), total: num(p.total) + 1 }; write(HISTORY, h)
  const d = obj(DAYS), t = d[today] || { n: 0, ok: 0 }
  d[today] = { n: t.n + 1, ok: t.ok + (right ? 1 : 0) }
  const keep = Object.keys(d).sort().slice(-370); write(DAYS, Object.fromEntries(keep.map(k => [k, d[k]])))
  const s = obj(STREAK)
  if (s.lastDate !== today) { const current = s.lastDate === before(today) ? num(s.current) + 1 : 1; write(STREAK, { current, best: Math.max(num(s.best), current), lastDate: today }) }
  if (run > getBestRun()) write(RUN, run)
  if (right && country) { const a = obj(ATLAS), m = Array.isArray(a[country]) ? a[country] : []; if (!m.includes(mode)) { a[country] = [...m, mode]; write(ATLAS, a); return { first: m.length === 0 } } }
  return { first: false }
}

/** Rounds with territories in them are a different game, so they keep their own bests. */
export const bestKey = (mode, difficulty, format, places = 'countries') => `${mode}|${difficulty}|${format}${places === 'countries' ? '' : `|${places}`}`
export const getBest = key => { const b = obj(BESTS)[key]; return isObject(b) ? b : null }
/** Once: Hard used to mean typing. Bests earned that way now belong to Extreme. */
export function splitHard() {
  if (read(SPLIT, null)) return
  const all = obj(BESTS)
  for (const k of Object.keys(all)) {
    const [mode, level, format] = k.split('|')
    if (level !== 'hard' || mode === 'find' || mode === 'population') continue
    all[bestKey(mode, 'extreme', format)] ??= all[k]; delete all[k]
  }
  write(BESTS, all); write(SPLIT, 1)
}
/** Saves a finished round. Returns the previous best and whether this one beat it. */
export function recordRound(key, score, streak) {
  const all = obj(BESTS), old = isObject(all[key]) ? all[key] : null
  const better = score > 0 && (!old || score > old.score)
  if (better || !old || streak > old.streak) { all[key] = { score: Math.max(score, old?.score || 0), streak: Math.max(streak, old?.streak || 0), at: better ? Date.now() : old?.at }; write(BESTS, all) }
  return { old: old?.score ?? null, better: better && !!old, first: !old && score > 0 }
}

const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania']
export const STAMPS_LIST = [
  { id: 'first', name: 'Departure', text: 'Finish your first round', mark: 'GO' },
  { id: 'perfect', name: 'Flawless', text: 'Get 10 out of 10', mark: '10' },
  { id: 'run10', name: 'Fair winds', text: 'Answer 10 in a row', mark: '×10' },
  { id: 'run25', name: 'Trade winds', text: 'Answer 25 in a row', mark: '×25' },
  { id: 'days3', name: 'Regular', text: 'Play 3 days in a row', mark: '3 D' },
  { id: 'days7', name: 'Week at sea', text: 'Play 7 days in a row', mark: '7 D' },
  { id: 'learn10', name: 'Second look', text: 'Learn 10 questions in Review', mark: 'R10' },
  { id: 'modes', name: 'All-rounder', text: 'Play all ten games', mark: 'ALL' },
  { id: 'half', name: 'Half the world', text: 'Get 99 different countries right', mark: '99' },
  ...CONTINENTS.map(c => ({ id: 'c-' + c, name: c, text: `Get every country in ${c} right`, mark: { Africa: 'AF', Asia: 'AS', Europe: 'EU', 'North America': 'NA', 'South America': 'SA', Oceania: 'OC' }[c], continent: c })),
  { id: 'world', name: 'Whole world', text: 'Get all 197 countries right', mark: '197' },
]
/** Awards anything newly earned and returns it. */
export function checkStamps({ countries = [], learned = 0, modes = 10, round = null } = {}) {
  const have = getStamps(), atlas = getAtlas(), real = new Set(countries.map(c => c.id)), known = new Set(Object.keys(atlas).filter(k => knowledge(atlas[k]) && real.has(k)))
  const run = getBestRun(), days = getStreak().best, h = getHistory()
  const full = c => { const all = countries.filter(x => !c || x.continent === c); return all.length > 0 && all.every(x => known.has(x.id)) }
  const earned = {
    first: !!round, perfect: !!round && round.format === 'ten' && round.right === 10, run10: run >= 10, run25: run >= 25,
    days3: days >= 3, days7: days >= 7, learn10: learned >= 10, modes: Object.keys(h).length >= modes, half: known.size >= 99, world: full(),
    ...Object.fromEntries(CONTINENTS.map(c => ['c-' + c, full(c)])),
  }
  const fresh = STAMPS_LIST.filter(s => earned[s.id] && !have[s.id])
  if (fresh.length) { for (const s of fresh) have[s.id] = Date.now(); write(STAMPS, have) }
  return fresh
}

export function resetProgress() {
  remove(HISTORY, STREAK, DAYS, BESTS, ATLAS, STAMPS, RUN, 'geoQuizReview', 'geoQuizMistakes', 'geoQuizSeen', 'geoQuizMisses', 'geoQuizLandmarkImgs', 'geoQuizRound', 'geoQuizMatch', 'geoQuizVersus')
}
