/** Everything the player has achieved. Existing keys keep their shape so old saves still count. */
import { isObject, read, remove, write } from './store.js'
import { CONTINENTS } from '../game/areas.js'
export { CONTINENTS }

const HISTORY = 'geoQuizHistory'      // { mode: { correct, total } }, since the first version
const STREAK = 'geoQuizStreak'        // { current, best, lastDate }, days in a row
const DAYS = 'geoQuizDays'            // { '2026-12-24': { n, ok } }
const BESTS = 'geoQuizBests'          // { 'capital|easy|ten': { score, streak, at } }; Timed rounds have a time as well, and the lowest wins
const ATLAS = 'geoQuizAtlas'          // { FR: ['capital', 'flag'] }, modes it was right in
const STAMPS = 'geoQuizStamps'        // { id: timestamp }
const SPLIT = 'geoQuizSplit'          // Hard has been split into Hard and Extreme
const RUN = 'geoQuizRun'              // best answer streak
const STATS = 'geoQuizStats', PLACES = 'geoQuizPlaces', LOG = 'geoQuizLog'      // see getStats, getPlaces and getLog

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
export function recordAnswer({ mode, right, country, run = 0, ms = 0, level = null }, today = dayKey()) {
  countAnswer({ mode, right, country, ms, level })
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

/** Rounds with territories in them, on one continent, or where Map Quiz or Find It ask about something else are different games, so they keep their own bests. */
export const bestKey = (mode, difficulty, format, { places = 'countries', area = null, finds = 'countries' } = {}) => [mode, difficulty, format, ...(places === 'countries' ? [] : [places]), ...(finds === 'countries' ? [] : [`~${finds}`]), ...(area ? [`@${area}`] : [])].join('|')
export const getBests = () => obj(BESTS)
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

/** The same for a Timed round, where less is better. A round without a single right answer sets no time. */
export function recordTime(key, time, score, streak) {
  const all = obj(BESTS), old = isObject(all[key]) && num(all[key].time) ? all[key] : null
  const better = score > 0 && (!old || time < old.time)
  if (better) { all[key] = { time, score, streak: Math.max(streak, num(old?.streak)), at: Date.now() }; write(BESTS, all) }
  return { old: old?.time ?? null, better: better && !!old, first: better && !old }
}

/** set: the page of the album it is on. need: how many it takes, for the ones that can be counted. */
export const STAMP_SETS = [{ id: 'rounds', name: 'Rounds' }, { id: 'voyages', name: 'Long voyages' }, { id: 'world', name: 'The world' }]
export const STAMPS_LIST = [
  { id: 'first', set: 'rounds', name: 'Departure', text: 'Finish your first round' },
  { id: 'perfect', set: 'rounds', name: 'Flawless', text: 'Get 10 out of 10', need: 10 },
  { id: 'swift', set: 'rounds', name: 'Express', text: 'Finish a Timed round in under 30 seconds' },
  { id: 'rush20', set: 'rounds', name: 'Lightning', text: 'Get 20 right in 60 seconds', need: 20 },
  { id: 'one15', set: 'rounds', name: 'Tightrope', text: 'Get 15 right with 1 life', need: 15 },
  { id: 'summit', set: 'rounds', name: 'Summit', text: 'Get 8 of 10 right on Extreme', need: 8 },
  { id: 'modes', set: 'rounds', name: 'All-rounder', text: 'Play all ten games', need: 10 },
  { id: 'run10', set: 'voyages', name: 'Fair winds', text: 'Answer 10 in a row', need: 10 },
  { id: 'run25', set: 'voyages', name: 'Trade winds', text: 'Answer 25 in a row', need: 25 },
  { id: 'run50', set: 'voyages', name: 'Jet stream', text: 'Answer 50 in a row', need: 50 },
  { id: 'days3', set: 'voyages', name: 'Regular', text: 'Play 3 days in a row', need: 3 },
  { id: 'days7', set: 'voyages', name: 'Week at sea', text: 'Play 7 days in a row', need: 7 },
  { id: 'days30', set: 'voyages', name: 'Lighthouse keeper', text: 'Play 30 days in a row', need: 30 },
  { id: 'learn10', set: 'voyages', name: 'Second look', text: 'Learn 10 questions in Review', need: 10 },
  { id: 'long', set: 'voyages', name: 'Long haul', text: 'Answer 1,000 questions', need: 1000 },
  { id: 'half', set: 'world', name: 'Half the world', text: 'Get 99 different countries right', need: 99 },
  ...CONTINENTS.map(c => ({ id: 'c-' + c, set: 'world', name: c, text: `Get every country in ${c} right`, continent: c })),
  { id: 'world', set: 'world', name: 'Whole world', text: 'Get all 197 countries right' },
]
/** The best score in one kind of round, over every game. */
const bestOf = (format, level) => Math.max(0, ...Object.entries(obj(BESTS)).filter(([k, v]) => { const [, l, f] = k.split('|'); return f === format && (!level || l === level) && isObject(v) }).map(([, v]) => num(v.score)))
const fastest = () => Math.min(Infinity, ...Object.values(obj(BESTS)).map(v => (isObject(v) && num(v.time)) || Infinity))

/** How far along every stamp is: { id: { have, need } }. The ones that are simply done or not have no need. */
export function stampProgress({ countries = [], learned = 0, modes = 10 } = {}) {
  const atlas = getAtlas(), known = countries.filter(c => knowledge(atlas[c.id])), run = getBestRun(), days = getStreak().best, h = getHistory(), time = fastest()
  const of = c => ({ have: known.filter(x => !c || x.continent === c).length, need: countries.filter(x => !c || x.continent === c).length })
  const have = { perfect: bestOf('ten'), rush20: bestOf('rush'), one15: bestOf('one'), summit: bestOf('ten', 'extreme'), modes: Object.keys(h).length, run10: run, run25: run, run50: run, days3: days, days7: days, days30: days, learn10: learned, long: Object.values(h).reduce((n, v) => n + v.total, 0), half: known.length }
  return {
    ...Object.fromEntries(STAMPS_LIST.filter(s => s.need).map(s => { const need = s.id === 'modes' ? modes : s.need; return [s.id, { have: Math.min(need, have[s.id]), need }] })),
    ...Object.fromEntries(CONTINENTS.map(c => ['c-' + c, of(c)])), world: of(),
    swift: { done: time < 30000, best: Number.isFinite(time) ? time : null }, first: { done: false },
  }
}
/** Awards anything newly earned and returns it. */
export function checkStamps({ countries = [], learned = 0, modes = 10, round = null } = {}) {
  const have = getStamps(), now = stampProgress({ countries, learned, modes })
  const earned = id => now[id].done || (now[id].need > 0 && now[id].have >= now[id].need) || (!!round && (id === 'first' || (id === 'perfect' && round.format === 'ten' && round.right === 10)))
  const fresh = STAMPS_LIST.filter(s => !have[s.id] && earned(s.id))
  if (fresh.length) { for (const s of fresh) have[s.id] = Date.now(); write(STAMPS, have) }
  return fresh
}

// ── how you play: counted since the version that brought Timed ──
const pair = v => ({ correct: Math.min(num(v?.correct), num(v?.total)), total: num(v?.total) })
const pace = v => ({ ms: num(v?.ms), n: num(v?.n) })
const each = (o, f) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).map(([k, v]) => [k, f(v)]))
/** { since, rounds, ms, n, levels: { easy: { correct, total } }, modes: { flag: { ms, n } } } */
export function getStats() { const s = obj(STATS); return { since: num(s.since), rounds: num(s.rounds), ...pace(s), levels: each(s.levels, pair), modes: each(s.modes, pace) } }
/** { FR: { ok, no } }: how often each place was answered right and wrong. */
export const getPlaces = () => each(obj(PLACES), v => ({ ok: num(v?.[0]), no: num(v?.[1]) }))
/** The latest rounds, newest first: { mode, difficulty, format, area, finds, right, n, time, best, at }. */
export const getLog = () => { const l = read(LOG, []); return Array.isArray(l) ? l.filter(x => isObject(x) && typeof x.mode === 'string' && num(x.n)) : [] }
function countAnswer({ mode, right, country, ms, level }) {
  const s = getStats(), t = Math.min(60000, num(ms))      // a page left open is not thinking
  s.since ||= Date.now(); s.ms += t; s.n++
  const m = pace(s.modes[mode]); s.modes[mode] = { ms: m.ms + t, n: m.n + 1 }
  if (level) { const l = pair(s.levels[level]); s.levels[level] = { correct: l.correct + (right ? 1 : 0), total: l.total + 1 } }
  write(STATS, s)
  if (country) { const p = obj(PLACES), v = Array.isArray(p[country]) ? p[country] : []; p[country] = [num(v[0]) + (right ? 1 : 0), num(v[1]) + (right ? 0 : 1)]; write(PLACES, p) }
}
export function logRound(entry) {
  const s = getStats(); s.since ||= Date.now(); s.rounds++; write(STATS, s)
  write(LOG, [{ ...entry, at: Date.now() }, ...getLog()].slice(0, 40))
}
/** The places that go wrong most, and the ones you never miss. A place needs three answers to be judged. */
export function placeRanks(places, size = 5) {
  const all = Object.entries(places).map(([id, { ok, no }]) => ({ id, ok, n: ok + no, share: ok / (ok + no || 1) }))
  return { hard: all.filter(p => p.n >= 3 && p.share < 0.75).sort((a, b) => a.share - b.share || b.n - a.n).slice(0, size), sure: all.filter(p => p.n >= 3 && p.share === 1).sort((a, b) => b.n - a.n).slice(0, size) }
}
/** Accuracy week by week, the current one last: { from, n, ok }. A week is seven days ending today. */
export function weeks(days, count = 12, today = dayKey()) {
  return Array.from({ length: count }, (_, i) => { const back = (count - 1 - i) * 7, sum = { from: before(today, back + 6), to: before(today, back), n: 0, ok: 0 }; for (let d = 0; d < 7; d++) { const v = days[before(today, back + d)]; sum.n += num(v?.n); sum.ok += num(v?.ok) } return sum })
}

export function resetProgress() {
  remove(HISTORY, STREAK, DAYS, BESTS, ATLAS, STAMPS, RUN, STATS, PLACES, LOG, 'geoQuizReview', 'geoQuizMistakes', 'geoQuizSeen', 'geoQuizMisses', 'geoQuizLandmarkImgs', 'geoQuizRound', 'geoQuizMatch', 'geoQuizVersus')
}
