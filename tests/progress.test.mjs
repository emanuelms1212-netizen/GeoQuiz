import test from 'node:test'
import assert from 'node:assert/strict'
import { countries, data, fakeStorage, seeded } from './helpers.mjs'
import * as Review from '../src/lib/review.js'
import * as P from '../src/lib/progress.js'
import { describe } from '../src/game/questions.js'
import { pick } from '../src/game/questions.js'
import { recordResult } from '../src/utils/questionSelector.js'
const store = fakeStorage(), fresh = () => store.clear()
const add = (n, mode = 'flag') => { for (const c of countries.slice(0, n)) Review.add({ mode, id: c.id, q: c.name, c: c.name }) }
test('Review: a miss joins the list once; two right answers and it is learned; a miss starts over', () => {
  fresh(); add(1); add(1); const [m] = Review.list(); assert.equal(Review.list().length, 1); assert.equal(m.n, 2)
  assert.deepEqual(Review.answer(m.k, true), { ok: 1, learned: false }); Review.answer(m.k, false); assert.equal(Review.list()[0].ok, 0)
  Review.answer(m.k, true); assert.deepEqual(Review.answer(m.k, true), { ok: 2, learned: true }); assert.equal(Review.due().length, 0); assert.equal(Review.learned(), 1)
  add(1); assert.equal(Review.due().length, 1, 'missed again after being learned')
})
test('Review: sessions of ten, least known and most missed first, by topic or by round', () => {
  fresh(); add(30); add(5, 'capital'); const hard = Review.list()[20].k; for (let i = 0; i < 3; i++) Review.answer(hard, false); Review.answer(Review.list()[0].k, true)
  const s = Review.session(); assert.equal(s.length, 10); assert.ok(s.some(m => m.k === hard)); assert.ok(!s.some(m => m.ok)); assert.equal(Review.session({ topics: ['capital'] }).length, 5); assert.equal(Review.session({ only: [hard] }).length, 1); assert.equal(Review.session({ topics: ['trivia'] }).length, 0)
  assert.equal(Review.session({ size: 20 }).length, 20); assert.equal(Review.session({ size: 'all' }).length, 35); assert.equal(Review.session({ topics: ['capital', 'flag'], size: 50 }).length, 35); assert.equal(Review.session({ topics: [] }).length, 10)
  assert.ok(Review.session({ topics: ['flag'], size: 'all' }).every(m => m.mode === 'flag'))
})
test('Review: keeps the latest 400, ignores damaged saves, and imports misses from the old version once', () => {
  fresh(); for (let i = 0; i < 450; i++) Review.add({ mode: 'trivia', id: 'x' + i, q: 'q', c: 'c' }); assert.equal(Review.list().length, 400); assert.equal(Review.list()[0].id, 'x50')
  for (const bad of ['{', '5', '{"a":1}', '[null,3,{"k":1}]']) { store.set(Review.KEY, bad); assert.deepEqual(Review.list(), []) }
  fresh(); const d = describe(data); assert.equal(Review.importOld({ capital: ['FR', 'GONE'], flag: ['JP'], trivia: 'x' }, d), 2); assert.equal(Review.importOld({ capital: ['DE'] }, d), 0); assert.equal(Review.list()[0].c, 'Paris')
})
test('old scores keep counting', () => { fresh(); store.set('geoQuizHistory', '{"capital":{"correct":40,"total":50},"map":{"correct":3,"total":9}}'); P.recordAnswer({ mode: 'capital', right: true, country: 'FR' }); assert.deepEqual(P.getHistory().capital, { correct: 41, total: 51 }); assert.equal(P.getHistory().map.total, 9) })
test('days in a row: grows daily, once a day, and breaks after a gap', () => {
  fresh(); for (const d of ['2026-12-30', '2026-12-31', '2026-12-31', '2027-01-01']) P.recordAnswer({ mode: 'map', right: true }, d)
  assert.equal(P.getStreak('2027-01-01').current, 3); assert.equal(P.getStreak('2027-01-02').current, 3); assert.equal(P.getStreak('2027-01-03').current, 0); P.recordAnswer({ mode: 'map', right: true }, '2027-01-05'); assert.deepEqual(P.getStreak('2027-01-05'), { current: 1, best: 3, today: true })
})
test('bests: only beaten by more, never by zero', () => { fresh(); const k = P.bestKey('map', 'easy', 'ten'); assert.deepEqual(P.recordRound(k, 0, 0), { old: null, better: false, first: false }); P.recordRound(k, 6, 3); assert.equal(P.recordRound(k, 6, 4).better, false); assert.deepEqual(P.recordRound(k, 9, 1), { old: 6, better: true, first: false }); assert.equal(P.getBest(k).streak, 4) })
test('bests typed on the old Hard move to Extreme, once', () => {
  fresh(); store.set('geoQuizBests', '{"flag|hard|ten":{"score":8,"streak":5},"find|hard|ten":{"score":6,"streak":2},"flag|easy|ten":{"score":9,"streak":9}}'); P.splitHard()
  assert.equal(P.getBest('flag|extreme|ten').score, 8); assert.equal(P.getBest('flag|hard|ten'), null); assert.equal(P.getBest('find|hard|ten').score, 6); assert.equal(P.getBest('flag|easy|ten').score, 9)
  P.recordRound('flag|hard|ten', 4, 1); P.splitHard(); assert.equal(P.getBest('flag|hard|ten').score, 4)
})
test('stamps: earned once, continents and the whole world count real countries', () => {
  fresh(); assert.deepEqual(P.checkStamps({ countries, round: null }), []); assert.ok(P.checkStamps({ countries, round: { format: 'ten', right: 10 } }).map(s => s.id).includes('perfect')); assert.equal(P.checkStamps({ countries, round: { format: 'ten', right: 10 } }).length, 0)
  for (const c of countries.filter(c => c.continent === 'Oceania')) P.recordAnswer({ mode: 'flag', right: true, country: c.id }); assert.deepEqual(P.checkStamps({ countries }).map(s => s.id), ['c-Oceania'])
  for (const c of countries) P.recordAnswer({ mode: 'map', right: true, country: c.id }); assert.ok(P.checkStamps({ countries }).some(s => s.id === 'world'))
})
test('damaged saves never break the game', () => { for (const junk of ['', '{', 'null', '[]', '7', '"x"', '{"capital":5}', '{"FR":3}']) { fresh(); for (const k of ['geoQuizHistory', 'geoQuizStreak', 'geoQuizDays', 'geoQuizBests', 'geoQuizAtlas', 'geoQuizStamps', 'geoQuizSeen', 'geoQuizMisses', 'geoQuizReview']) store.set(k, junk); P.recordAnswer({ mode: 'capital', right: true, country: 'FR', run: 2 }); P.recordRound('a|b|c', 3, 1); P.checkStamps({ countries, round: { format: 'ten', right: 3 } }); recordResult('FR', false, 'capital'); assert.ok(pick('capital', data).id); assert.ok(P.getHistory().capital.total >= 1) } })
test('questions missed before come up more often', () => { fresh(); for (const id of ['FR', 'JP', 'BR']) recordResult(id, false, 'capital'); store.delete('geoQuizSeen'); const r = seeded(2); let n = 0; for (let i = 0; i < 3000; i++) n += ['FR', 'JP', 'BR'].includes(pick('capital', data, { difficulty: 'medium', random: r }).id); assert.ok(n / 3000 > 3 / 197 * 1.8, `${n}`) })
