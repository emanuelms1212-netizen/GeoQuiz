import test from 'node:test'
import assert from 'node:assert/strict'
import { data, fakeStorage, seeded } from './helpers.mjs'
import { make } from '../src/game/questions.js'
import { MODES } from '../src/game/modes.js'
import { acceptChallenge, decode, linkFor, sidesOf, startMatch, turnOf } from '../src/game/match.js'
import { answer, finish, levelAt, next, revive, start, tick } from '../src/game/round.js'
const store = fakeStorage()
const good = r => (r.q.typed ? r.q.answer.toLowerCase() : r.q.answer), bad = r => (r.q.typed ? 'zzzz' : r.q.options ? r.q.options.find(o => o !== r.q.answer) : r.q.answer === 'FR' ? 'DE' : 'FR')
for (const m of MODES) for (const difficulty of ['easy', 'medium', 'hard', 'extreme', 'rising']) test(`${m.name} ${difficulty}: ten questions, no repeats, right score, then over`, () => {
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

test('Rising: easy to extreme over ten questions, every five in an open round', () => {
  let r = start({ mode: 'capital', difficulty: 'rising', format: 'ten' }, data); const seen = []; for (let i = 0; i < 10; i++) { seen.push(r.q.level[0]); assert.equal(r.q.typed, r.q.level === 'extreme'); r = next(answer(r, good(r), data), data) } assert.equal(seen.join(''), 'eeemmmhhhe')
  assert.deepEqual([0, 4, 5, 10, 15, 99].map(i => levelAt('rising', i, null)), ['easy', 'easy', 'medium', 'hard', 'extreme', 'extreme']); assert.equal(levelAt('hard', 0, 10), 'hard')
  r = start({ mode: 'flag', difficulty: 'rising', format: 'lives' }, data); for (let i = 0; i < 6; i++) r = next(answer(r, good(r), data), data); assert.equal(r.q.level, 'medium')
})
const finishWith = (r, hit) => { while (r.phase !== 'over') { r = next(answer(r, hit(r.marks.length) ? good(r) : bad(r), data), data) } return r }
for (const mode of ['mixed', ...MODES.map(m => m.id)]) test(`Friend, one device, ${mode}: turns alternate, both get the same kind of question, nothing repeats`, () => {
  store.clear(); const r = startMatch({ kind: 'pass', names: ['Ana', ''], mode, difficulty: 'rising', count: 10 }, data, seeded(3)); assert.equal(r.queue.length, 20); assert.equal(new Set(r.queue.map(q => q.mode + q.id)).size, 20)
  for (let i = 0; i < 20; i += 2) assert.deepEqual([r.queue[i].mode, r.queue[i].level], [r.queue[i + 1].mode, r.queue[i + 1].level])
  assert.equal(turnOf(r), 0); assert.equal(turnOf(next(answer(r, good(r), data), data)), 1); const end = finishWith(r, i => i % 2 === 0); assert.deepEqual(sidesOf(end).map(s => [s.name, s.score]), [['Ana', 10], ['Player 2', 0]])
})
test('Friend, by link: the friend gets the same questions and choices, and the reply holds both results', () => {
  for (const [mode, count] of [['mixed', 20], ['trivia', 10], ['population', 5]]) {
    const mine = startMatch({ kind: 'link', names: ['Zoë 🌍', ''], mode, difficulty: 'rising', count }, data, seeded(count)), over = finishWith(mine, i => i % 2), url = linkFor(over, 'https://x.test/'); assert.ok(url.length < 1500, `${url.length}`); assert.match(url, /^[\x21-\x7e]+$/)
    const c = decode(url.split('/duel/')[1], data); assert.equal(c.players[0].name, 'Zoë 🌍'); assert.deepEqual(c.players[0].marks, over.marks)
    let a = mine, b = acceptChallenge(c, 'Ben', data); while (a.phase !== 'over') { assert.deepEqual(b.q, a.q); a = next(answer(a, good(a), data), data); b = next(answer(b, good(b), data), data) }
    const back = decode(linkFor(b, 'https://x.test/').split('/duel/')[1], data); assert.deepEqual(back.players.map(p => p.name), ['Zoë 🌍', 'Ben']); assert.ok(back.players[1].marks.every(m => m === 'ok'))
  }
})
test('Friend: broken or tampered links are refused', () => {
  const pack = x => btoa(JSON.stringify(x)), five = Array(5).fill(['flag', 'FR', 0]); assert.ok(decode(pack([1, 'flag', 'easy', 5, five, [['A', '11111']]]), data))
  for (const x of ['', '%%%', 'abc', pack(null), pack([2]), pack([1, 'nope', 'easy', 5, five, [['A', '11111']]]), pack([1, 'flag', 'easy', 5, Array(5).fill(['flag', 'QQ', 0]), [['A', '11111']]]), pack([1, 'flag', 'easy', 5, five, [['A', '1']]]), pack([1, 'flag', 'easy', 5, five, []]), pack([1, 'flag', 'easy', 5, five, 7])]) assert.equal(decode(x, data), null, x)
})
for (const mode of ['map', 'find', 'flag', 'capital', 'identify']) for (const places of ['both', 'only']) for (const terr of ['un', 'all']) test(`${mode} with ${places}, ${terr}: ten different questions on Easy and Rising`, () => { for (const difficulty of ['easy', 'rising']) { let r = start({ mode, difficulty, format: 'ten', places, terr }, data, seeded(4)); const seen = new Set(); while (r.phase !== 'over') { seen.add(r.q.id); if (places === 'only') assert.ok(!data.byId.has(r.q.country)); r = next(answer(r, good(r), data), data) } assert.equal(seen.size, 10); assert.equal(r.correct, 10) } })
test('a friend match with only territories never repeats a question, even a long one', () => { for (const mode of ['capital', 'find', 'mixed']) { const r = startMatch({ kind: 'pass', names: ['', ''], mode, difficulty: 'easy', count: 20, places: 'only', terr: 'un' }, data); assert.equal(new Set(r.queue.map(q => q.mode + q.id)).size, 40, mode) } })
test('a round saved before territories got their own codes still opens', () => { const r = start({ mode: 'territory', difficulty: 'easy', format: 'ten' }, data), old = { ...r, q: make('territory', 'GU|map', data) }; delete old.places; old.q.shape = '~Guam'; const back = revive(old, data); assert.equal(back.q.shape, 'GU'); assert.ok(next(answer(back, 'Guam', data), data).q) })
