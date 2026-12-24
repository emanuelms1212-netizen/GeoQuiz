import test from 'node:test'
import assert from 'node:assert/strict'
import { data, fakeStorage, seeded } from './helpers.mjs'
import { MODES } from '../src/game/modes.js'
import { answer, finish, next, revive, start, tick } from '../src/game/round.js'
const store = fakeStorage()
const good = r => (r.q.typed ? r.q.answer.toLowerCase() : r.q.answer), bad = r => (r.q.typed ? 'zzzz' : r.q.options ? r.q.options.find(o => o !== r.q.answer) : r.q.answer === 'FR' ? 'DE' : 'FR')
for (const m of MODES) for (const difficulty of ['easy', 'medium', 'hard', 'extreme']) test(`${m.name} ${difficulty}: ten questions, no repeats, right score, then over`, () => {
  store.clear(); const rnd = seeded(m.id.length + difficulty.length); let r = start({ mode: m.id, difficulty, format: 'ten' }, data, rnd); const seen = new Set()
  for (let i = 0; i < 10; i++) { assert.equal(r.phase, 'ask'); assert.ok(!seen.has(r.q.id)); seen.add(r.q.id); r = answer(r, i % 3 ? good(r) : bad(r), data); assert.equal(r.right, !!(i % 3)); r = next(r, data, rnd) }
  assert.equal(r.phase, 'over'); assert.equal(r.correct, 6); assert.equal(r.missed.length, 4); assert.equal(r.bestStreak, 2)
})
test('lives: exactly three misses end it', () => { let r = start({ mode: 'flag', difficulty: 'easy', format: 'lives' }, data); for (let i = 0; i < 25; i++) r = next(answer(r, good(r), data), data); for (let i = 0; i < 3; i++) { assert.equal(r.phase, 'ask'); r = next(answer(r, bad(r), data), data) } assert.equal(r.phase, 'over'); assert.equal(r.correct, 25); assert.equal(r.lives, 0) })
test('60 seconds: only thinking time counts, and it ends once', () => {
  let r = start({ mode: 'capital', difficulty: 'easy', format: 'rush' }, data); r = tick(r, 59000); r = answer(r, good(r), data); assert.equal(tick(r, 9000).left, 1000)
  r = next(r, data); r = tick(r, 5000); assert.equal(r.phase, 'over'); assert.equal(r.left, 0); assert.equal(answer(r, good(r), data), r); assert.equal(next(r, data), r); assert.equal(tick(r, 100), r)
})
test('endless: goes on past every question in the pool without freezing', () => { let r = start({ mode: 'landmark', difficulty: 'easy', format: 'endless' }, data); for (let i = 0; i < 400; i++) { const last = r.q.id; r = next(answer(r, good(r), data), data); assert.notEqual(r.q.id, last) } assert.equal(finish(r).phase, 'over'); assert.equal(r.correct, 400) })
test('double taps and early Next do nothing', () => { const r = start({ mode: 'map', difficulty: 'easy', format: 'ten' }, data), a = answer(r, good(r), data); assert.equal(answer(a, bad(r), data), a); assert.equal(next(r, data), r); assert.equal(a.marks.length, 1) })
test('a typed round saved while typing was still called Hard goes on as Extreme', () => { const r = start({ mode: 'flag', difficulty: 'extreme', format: 'ten' }, data); assert.equal(revive({ ...r, difficulty: 'hard' }, data).difficulty, 'extreme'); const h = start({ mode: 'flag', difficulty: 'hard', format: 'ten' }, data); assert.equal(revive(h, data).difficulty, 'hard') })
test('a refresh brings the same question back; damaged, old and finished rounds are dropped', () => {
  let r = start({ mode: 'trivia', difficulty: 'extreme', format: 'lives' }, data); r = next(answer(r, bad(r), data), data)
  assert.deepEqual(revive(JSON.parse(JSON.stringify(r)), data), r)
  for (const x of [null, 5, 'x', {}, { v: 1 }, { ...r, phase: 'over' }, { ...r, at: 0 }, { ...r, q: { mode: 'trivia', id: 'gone', answer: 'x' } }, { ...r, marks: 7 }]) assert.equal(revive(x, data), null)
})
