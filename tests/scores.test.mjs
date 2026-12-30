// Timed and 1-life rounds, times, records, statistics, stamps and what gets shared.
import test from 'node:test'
import assert from 'node:assert/strict'
import { countries, data, fakeStorage, seeded } from './helpers.mjs'
import * as P from '../src/lib/progress.js'
import { answer, MISS_MS, next, start, tick, timeOf } from '../src/game/round.js'
import { startMatch } from '../src/game/match.js'
import { MODES } from '../src/game/modes.js'
import { summary } from '../src/game/share.js'
import { wikiUrl } from '../src/game/wiki.js'
import { clockTime, spell } from '../src/utils/quiz.js'
const store = fakeStorage(), fresh = () => store.clear(), URL = 'https://x.test/'
const good = r => (r.q.typed ? r.q.answer.toLowerCase() : r.q.answer), bad = r => (r.q.typed ? 'zzzz' : r.q.options ? r.q.options.find(o => o !== r.q.answer) : r.q.answer === 'FR' ? 'DE' : 'FR')
const play = (setup, hit, ms = 2000, max = 60) => { let r = start(setup, data, seeded(7)); for (let i = 0; r.phase !== 'over' && i < max; i++) { r = tick(r, ms + i * 100); r = next(answer(r, hit(i) ? good(r) : bad(r), data), data, seeded(i + 8)) } return r }

for (const m of MODES) test(`${m.name}, Timed: ten questions, every one timed, a miss costs ten seconds`, () => {
  const r = play({ mode: m.id, difficulty: 'medium', format: 'timed' }, i => i !== 2 && i !== 5); assert.equal(r.phase, 'over'); assert.equal(r.marks.length, 10); assert.equal(r.correct, 8)
  assert.deepEqual(r.times, Array.from({ length: 10 }, (_, i) => 2000 + i * 100)); assert.equal(r.ms, 24500); assert.equal(timeOf(r), 24500 + 2 * MISS_MS); assert.equal(r.left, null); assert.equal(r.lives, null)
})
for (const m of MODES) test(`${m.name}, 1 life: goes on until the first miss`, () => { const r = play({ mode: m.id, difficulty: 'easy', format: 'one' }, i => i < 13); assert.equal(r.phase, 'over'); assert.equal(r.lives, 0); assert.equal(r.correct, 13); assert.equal(r.marks.length, 14) })
test('Timed: reading the answer is free, and a round saved by an older version still goes on', () => {
  let r = tick(start({ mode: 'flag', difficulty: 'easy', format: 'timed' }, data), 1000); r = answer(r, good(r), data); assert.equal(tick(r, 5000), r)
  const { times, from, ...old } = r; const n = answer(tick(next(old, data), 700), null, data); assert.deepEqual(n.times, [700])
})
test('best times: only faster ones count, and a round without a right answer sets none', () => {
  fresh(); const k = P.bestKey('flag', 'easy', 'timed'); assert.deepEqual(P.recordTime(k, 5000, 0, 0), { old: null, better: false, first: false }); assert.equal(P.getBest(k), null)
  assert.equal(P.recordTime(k, 40000, 9, 5).first, true); assert.deepEqual(P.recordTime(k, 41000, 10, 10), { old: 40000, better: false, first: false }); assert.deepEqual(P.recordTime(k, 31000, 10, 10), { old: 40000, better: true, first: false }); assert.equal(P.getBest(k).time, 31000)
})
test('times read well', () => { assert.deepEqual([0, 940, 34290, 59999, 60000, 65300, 754000].map(t => clockTime(t)), ['0.0 s', '0.9 s', '34.2 s', '59.9 s', '1:00.0', '1:05.3', '12:34.0']); assert.deepEqual([45000, 720000, 3600000, 12000000].map(spell), ['45 sec', '12 min', '1 h', '3 h 20 min']) })
test('statistics: answers, thinking time, levels, places and rounds add up', () => {
  fresh(); for (let i = 0; i < 4; i++) P.recordAnswer({ mode: 'flag', right: i > 0, country: 'TD', ms: 2000, level: 'hard' }); P.recordAnswer({ mode: 'map', right: true, country: 'FR', ms: 9e6 }); P.logRound({ mode: 'flag', difficulty: 'hard', format: 'ten', right: 3, n: 4, time: null, best: true })
  const s = P.getStats(); assert.equal(s.n, 5); assert.equal(s.ms, 68000, 'a page left open counts as a minute at most'); assert.equal(s.rounds, 1); assert.ok(s.since > 0); assert.deepEqual(s.levels, { hard: { correct: 3, total: 4 } }); assert.deepEqual(s.modes.flag, { ms: 8000, n: 4 })
  assert.deepEqual(P.getPlaces(), { TD: { ok: 3, no: 1 }, FR: { ok: 1, no: 0 } }); for (let i = 0; i < 60; i++) P.logRound({ mode: 'map', right: i, n: 60 }); assert.equal(P.getLog().length, 40); assert.equal(P.getLog()[0].right, 59)
  P.resetProgress(); assert.equal(P.getStats().n, 0); assert.deepEqual(P.getLog(), []); assert.deepEqual(P.getPlaces(), {}); assert.equal([...store.keys()].length, 0, 'nothing left behind')
})
test('hardest and never missed: only places with three answers are judged', () => { const { hard, sure } = P.placeRanks({ TD: { ok: 1, no: 4 }, FR: { ok: 5, no: 0 }, BJ: { ok: 0, no: 2 }, KG: { ok: 1, no: 2 }, JP: { ok: 9, no: 1 } }); assert.deepEqual(hard.map(p => p.id), ['TD', 'KG']); assert.deepEqual(sure.map(p => p.id), ['FR']) })
test('weeks: seven days each, today last, across a new year', () => { const w = P.weeks({ '2027-01-02': { n: 4, ok: 3 }, '2026-12-27': { n: 6, ok: 6 }, '2026-12-26': { n: 5, ok: 1 }, '2026-01-01': { n: 9, ok: 9 } }, 3, '2027-01-02'); assert.deepEqual(w.map(x => [x.n, x.ok]), [[0, 0], [5, 1], [10, 9]]); assert.deepEqual([w[2].from, w[2].to], ['2026-12-27', '2027-01-02']) })
test('stamps: progress shows, and each new one is earned exactly when it should be', () => {
  fresh(); const ids = o => P.checkStamps({ countries, ...o }).map(s => s.id); assert.deepEqual(ids(), [])
  const t = P.bestKey('flag', 'easy', 'timed'); P.recordTime(t, 30000, 10, 10); assert.deepEqual(ids(), []); assert.equal(P.stampProgress({ countries }).swift.best, 30000); P.recordTime(t, 29900, 10, 10); assert.deepEqual(ids(), ['swift'])
  P.recordRound(P.bestKey('map', 'easy', 'one'), 14, 14); assert.deepEqual(P.stampProgress({ countries }).one15, { have: 14, need: 15 }); assert.deepEqual(ids(), []); P.recordRound(P.bestKey('map', 'easy', 'one'), 15, 15); assert.deepEqual(ids(), ['one15'])
  P.recordRound(P.bestKey('map', 'easy', 'rush'), 20, 9); assert.deepEqual(ids(), ['rush20']); P.recordRound(P.bestKey('map', 'hard', 'ten'), 9, 9); assert.deepEqual(ids(), []); P.recordRound(P.bestKey('map', 'extreme', 'ten'), 8, 4); assert.deepEqual(ids(), ['summit'])
  assert.equal(P.STAMPS_LIST.length, 23); assert.ok(P.STAMPS_LIST.every(s => P.STAMP_SETS.some(x => x.id === s.set))); assert.deepEqual(ids({ learned: 10 }), ['learn10'])
})
test('damaged statistics never break anything', () => { for (const junk of ['{', 'null', '[]', '7', '"x"', '{"modes":5,"levels":{"easy":3}}', '{"FR":3,"DE":["x"]}', '[null,4,{"mode":2}]']) { fresh(); for (const k of ['Stats', 'Places', 'Log', 'Bests']) store.set('geoQuiz' + k, junk); P.recordAnswer({ mode: 'map', right: true, country: 'FR', ms: 5, level: 'easy' }); P.logRound({ mode: 'map', right: 1, n: 1 }); P.recordTime('map|easy|timed', 5, 1, 1); P.checkStamps({ countries }); P.placeRanks(P.getPlaces()); assert.equal(P.getStats().levels.easy.total, 1); assert.equal(P.getLog()[0].n, 1) } })
test('sharing: every kind of round says what happened, without giving answers away', () => {
  const of = (format, hit, mode = 'flag') => summary(play({ mode, difficulty: 'easy', format }, hit), URL)
  assert.equal(of('ten', i => i).text, 'GeoQuiz: Flags, Easy, 10 questions\n9 of 10 right.\n🟥🟩🟩🟩🟩🟩🟩🟩🟩🟩\nCan you beat it?\nhttps://x.test/')
  const t = of('timed', i => i !== 1); assert.equal(t.big + t.unit, '34.5s'); assert.match(t.text, /34\.5 s, 9 of 10 right, 10 seconds added\./); assert.match(of('timed', () => true).text, /no misses/)
  assert.match(of('one', i => i < 4).text, /4 right with 1 life\./); const long = of('lives', i => i < 30); assert.match(long.text, /30 right with 3 lives\./); assert.ok(!/🟩/.test(long.text)); assert.equal(long.marks.length, 0)
  for (const m of MODES) { const s = of('ten', () => true, m.id); assert.equal(s.big + s.unit, '10/10'); assert.ok(s.text.length < 160) }
  let m = startMatch({ kind: 'pass', names: ['Ana', 'Ben'], mode: 'mixed', difficulty: 'easy', count: 5 }, data, seeded(2)); for (let i = 0; m.phase !== 'over'; i++) m = next(answer(m, i % 2 ? bad(m) : good(m), data), data); const s = summary(m, URL); assert.equal(s.big, '5–0'); assert.match(s.text, /Ana beat Ben, 5 to 0\./)
})
test('Wikipedia: names that mean something else there go to the right page', () => { const u = id => wikiUrl(data.placeById.get(id)); assert.equal(u('GE'), 'https://en.wikipedia.org/wiki/Georgia_(country)'); assert.equal(u('IE'), 'https://en.wikipedia.org/wiki/Republic_of_Ireland'); assert.equal(u('ST'), 'https://en.wikipedia.org/wiki/S%C3%A3o_Tom%C3%A9_and_Pr%C3%ADncipe'); for (const p of data.placeById.values()) assert.ok(new globalThis.URL(wikiUrl(p))) })
