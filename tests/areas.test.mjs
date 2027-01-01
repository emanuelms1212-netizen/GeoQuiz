// One continent at a time, and what Find It can ask for: capitals, US states and state capitals.
import test from 'node:test'
import assert from 'node:assert/strict'
import { countries, data, fakeStorage, J, landmarks, model, seeded, trivia } from './helpers.mjs'
import { CONTINENTS } from '../src/game/areas.js'
import { FIND_KINDS, MODES, roundName } from '../src/game/modes.js'
import { FINDS, isRight, make, pick, playable, poolFor, settle } from '../src/game/questions.js'
import { answer, next, start } from '../src/game/round.js'
import { acceptChallenge, decode, linkFor, startMatch } from '../src/game/match.js'
import { summary } from '../src/game/share.js'
import { STATES } from '../src/game/states.js'
import { territoryById } from '../src/game/territories.js'
import { buildModel, CONTINENT_BOX, distanceTo, maxScale, minScale, resolveTap, shapeAt } from '../src/map/model.js'
import { bestKey } from '../src/lib/progress.js'
fakeStorage()
const LEVELS = ['easy', 'medium', 'hard', 'extreme'], usa = buildModel(J('public/data/states.json')), good = r => (r.q.options ? r.q.options.find(o => isRight(r.q, o, data)) : r.q.answer)
/** The continents a question is about. */
const where = q => {
  if (q.mode === 'trivia') return data.triviaById.get(q.id).in || []
  if (q.mode === 'landmark') return [data.byName.get(landmarks.find(l => l.id === q.id).country).continent]
  if (q.mode === 'territory') return [territoryById.get(q.place).continent]
  return [...new Set(q.id.split('|').filter(i => i !== 'capital').map(i => data.placeById.get(i).continent))]
}
const SHUT = ['borders Oceania', 'territory Asia', 'territory South America']

test('every game can be played on every continent, except where there is nothing to ask', () => {
  assert.deepEqual(MODES.flatMap(m => CONTINENTS.filter(a => !playable(m.id, a, data)).map(a => `${m.id} ${a}`)).sort(), SHUT)
})
for (const area of CONTINENTS) test(`${area}: ten different questions, all from there, in every game at every level`, () => {
  for (const { id: mode } of MODES) for (const difficulty of [...LEVELS, 'rising']) {
    if (!playable(mode, area, data)) { assert.equal(start({ mode, difficulty, format: 'ten', area }, data).area, null, 'falls back to the world'); continue }
    let r = start({ mode, difficulty, format: 'ten', area }, data, seeded(11)); const seen = new Set(), at = `${mode} ${difficulty}`
    assert.equal(r.area, area)
    while (r.phase !== 'over') {
      const w = where(r.q); assert.ok(mode === 'trivia' ? w.includes(area) : w.length === 1 && w[0] === area, `${at}: ${r.q.id} is in ${w}`)
      assert.ok(!seen.has(r.q.id), `${at}: ${r.q.id} twice`); seen.add(r.q.id)
      if (r.q.options) { assert.equal(new Set(r.q.options).size, mode === 'population' ? 2 : 4, at); assert.ok(r.q.options.includes(r.q.answer), at) }
      r = next(answer(r, good(r), data), data, seeded(seen.size))
    }
    assert.equal(seen.size, 10, at); assert.equal(r.correct, 10, at)
  }
})
test('on one continent the wrong answers come from there too', () => {
  const r = seeded(4)
  for (const area of CONTINENTS) for (const mode of ['map', 'flag', 'capital', 'identify']) for (const difficulty of ['easy', 'medium', 'hard']) for (let i = 0; i < 30; i++) {
    const q = pick(mode, data, { difficulty, area, random: r }); for (const o of q.options) assert.equal(countries.find(c => (mode === 'capital' ? c.capital : c.name) === o).continent, area, `${area} ${mode}: ${o}`)
  }
})
test('Easy on a continent has enough well-known places, topped up with its next largest countries', () => {
  for (const area of CONTINENTS) assert.ok(poolFor('map', data, 'easy', { area }).length >= 12, area)
  const na = poolFor('map', data, 'easy', { area: 'North America' }).map(c => c.id); for (const id of ['US', 'CA', 'MX', 'GT', 'HT']) assert.ok(na.includes(id), id); assert.ok(!na.includes('KN'))
  assert.equal(poolFor('map', data, 'easy').length, countries.filter(c => c.tier === 1).length)
})
test('a long round on a small continent begins again instead of getting stuck', () => {
  for (const mode of ['population', 'map', 'trivia', 'landmark', 'find']) for (const difficulty of ['easy', 'extreme']) {
    let r = start({ mode, difficulty, format: 'endless', area: 'South America' }, data, seeded(2)), last = null
    for (let i = 0; i < 130; i++) { assert.notEqual(r.q.id, last, `${mode}: the same question twice in a row`); last = r.q.id; r = next(answer(r, good(r), data), data) }
    assert.equal(r.marks.length, 130)
  }
})
test('territories on a continent: only its own, mixed with countries when there are too few, left out when there are none', () => {
  const s = (mode, area, places, terr = 'all') => settle(mode, data, { area, places, terr }).places
  assert.equal(s('map', 'North America', 'only'), 'only'); assert.equal(s('map', 'South America', 'only'), 'both'); assert.equal(s('map', 'Asia', 'both'), 'countries'); assert.equal(s('trivia', 'Asia', 'both'), 'countries'); assert.equal(s('map', null, 'only'), 'only')
  assert.ok(poolFor('find', data, 'medium', { area: 'Oceania', places: 'both' }).every(c => c.continent === 'Oceania')); assert.equal(playable('territory', 'Africa', data, { terr: 'un' }), false)
})
test('trivia: every tag is a continent, and questions about a capital carry the right one', () => {
  for (const t of trivia) { for (const a of t.in || []) assert.ok(CONTINENTS.includes(a), t.id); const m = /^What is the capital of (?:the )?(.+)\?$/.exec(t.prompt), c = m && data.byName.get(m[1]); if (c) assert.deepEqual(t.in, [c.continent], t.prompt); assert.ok(t.options.includes(t.answer), t.id) }
  for (const a of CONTINENTS) assert.ok(trivia.filter(t => t.in?.includes(a)).length >= 30, a)
})
test('every country can be tapped on the picture of its continent, and the others cannot', () => {
  for (const area of CONTINENTS) {
    const only = id => data.placeById.get(id)?.continent === area, b = CONTINENT_BOX[area]
    for (const c of countries) {
      const s = model.byId.get(c.id), [x, y] = s.pins ? s.pins[0] : s.at, r = resolveTap(model, x, y, 40, { only })
      if (c.continent !== area) { assert.notEqual(r.id, c.id, c.name); continue }
      assert.equal(r.id, c.id, c.name); if (c.id !== 'RU') assert.ok(x > b[0] && x < b[2] && y > b[1] && y < b[3], `${c.name} is outside the picture`)
    }
  }
  assert.equal(resolveTap(model, ...model.byId.get('GF').at, 20, { only: id => data.placeById.get(id)?.continent === 'South America' }).shape.name, 'French Guiana')
})
test('the friend who opens a link gets the same choices, also on one continent, and old links still open', () => {
  for (const [mode, area, finds] of [['mixed', 'Oceania', 'countries'], ['capital', 'South America', 'countries'], ['find', 'Africa', 'capitals'], ['find', null, 'statecaps'], ['map', null, 'states'], ['map', 'Europe', 'capitals'], ['population', 'Europe', 'countries']]) {
    let a = startMatch({ kind: 'link', names: ['A', ''], mode, difficulty: 'easy', count: 20, area, finds }, data, seeded(7)); const first = a; while (a.phase !== 'over') a = next(answer(a, good(a), data), data)
    const c = decode(linkFor(a, 'https://x.test/').split('/duel/')[1], data); assert.equal(c.area, area); assert.equal(c.finds, finds)
    let b = acceptChallenge(c, 'B', data); a = first; while (a.phase !== 'over') { assert.deepEqual(b.q, a.q); if (area && a.q.mode !== 'trivia' && finds === 'countries') assert.ok(where(a.q).includes(area), a.q.id); a = next(answer(a, good(a), data), data); b = next(answer(b, good(b), data), data) }
  }
  const five = Array(5).fill(['flag', 'FR', 0]); assert.equal(decode(btoa(JSON.stringify([1, 'flag', 'easy', 5, five, [['A', '11111']]])), data).area, null)
})
test('two people on a small continent: forty questions, none twice in a row', () => {
  const r = startMatch({ kind: 'pass', names: ['', ''], mode: 'map', difficulty: 'easy', count: 20, area: 'South America' }, data, seeded(3)); assert.equal(r.queue.length, 40); r.queue.forEach((q, i) => i && assert.notEqual(q.id, r.queue[i - 1].id))
})

// ── Find It ──
test('the 50 states: each with its own capital and fact, on the map once', () => {
  assert.equal(STATES.length, 50); for (const f of ['id', 'name', 'capital', 'fact']) assert.equal(new Set(STATES.map(s => s[f])).size, 50, f)
  assert.deepEqual(usa.shapes.filter(s => s.playable).map(s => s.id).sort(), STATES.map(s => s.id).sort()); assert.deepEqual(usa.shapes.filter(s => !s.playable).map(s => s.name), ['Washington, D.C.'])
  for (const s of STATES) assert.equal(shapeAt(usa, ...usa.byId.get(s.id).at)?.id, s.id, s.name)
  for (const t of ['tier', 'capTier']) assert.ok(STATES.filter(s => s[t] === 1).length >= 15)
})
test('states are where they should be: neighbors touch, and west is west', () => {
  const at = id => usa.byId.get('US-' + id).at, near = (a, b) => { const A = usa.byId.get('US-' + a), B = usa.byId.get('US-' + b); return Math.min(...A.polys.flatMap(p => { const out = []; for (let i = 0; i < p.rings[0].length; i += 2) out.push(distanceTo(B, p.rings[0][i], p.rings[0][i + 1], 50)); return out })) < 0.5 }
  for (const [a, b] of [['CA', 'NV'], ['TX', 'OK'], ['ME', 'NH'], ['GA', 'FL'], ['ND', 'SD'], ['VA', 'WV'], ['WA', 'OR'], ['DE', 'MD'], ['RI', 'CT']]) assert.ok(near(a, b), `${a} ${b}`); assert.ok(!near('CA', 'TX')); assert.ok(at('CA')[0] < at('KS')[0] && at('KS')[0] < at('NY')[0]); assert.ok(at('MN')[1] < at('LA')[1])
})
for (const [name, w, h, touch] of [['desktop mouse', 1000, 560, false], ['iPhone touch', 390, 420, true], ['small phone touch', 320, 300, true], ['landscape phone touch', 780, 250, true]]) test(`${name}: every state can be chosen, starting from the whole country`, () => {
  for (const { id } of STATES) { const [x, y] = usa.byId.get(id).at; let s = minScale(usa, w, h), taps = 0, r; do { r = resolveTap(usa, x, y, s, { touch, canZoom: s < maxScale() * 0.98 }); taps++; s = Math.max(s * 3, 1.6) } while (r.type === 'closer' && taps < 9); assert.equal(r.id, id, `${id} gave ${r.type} ${r.id}`); assert.ok(taps <= 4, `${id}: ${taps} taps`) }
})
for (const finds of FINDS) test(`Find It, ${finds}: ten different questions at every level, right and wrong answers told apart`, () => {
  for (const difficulty of [...LEVELS, 'rising']) { let r = start({ mode: 'find', difficulty, format: 'ten', finds }, data, seeded(8)); const seen = new Set(); while (r.phase !== 'over') { const { q } = r; assert.ok(!seen.has(q.id)); seen.add(q.id); assert.ok(q.name && q.c && q.fact && data.placeById.has(q.answer), q.id); assert.ok(!isRight(q, q.answer === 'US-TX' ? 'US-CA' : 'US-TX', data)); r = next(answer(r, q.answer, data), data) } assert.equal(r.correct, 10) }
})
test('Find It: what a question is about', () => {
  const q = id => make('find', id, data); assert.deepEqual([q('KE|capital').name, q('KE|capital').answer, q('KE|capital').country, q('KE|capital').fact], ['Nairobi', 'KE', 'KE', 'Nairobi is in Kenya.']); assert.deepEqual([q('US-CO|capital').name, q('US-CO|capital').answer, q('US-CO|capital').country], ['Denver', 'US-CO', undefined]); assert.equal(q('US-GA').name, 'Georgia'); assert.notEqual(q('US-GA').answer, q('GE').answer)
  for (const bad of ['US-ZZ', 'US-ZZ|capital', 'QQ|capital', 'GI|capital']) assert.equal(q(bad), null, bad); assert.equal(make('flag', 'US-GA', data), null)
  for (const finds of ['capitals']) for (const c of poolFor('find', data, 'hard', { finds })) { const x = q(c.id); assert.notEqual(x.name, x.c) }
  assert.deepEqual(FIND_KINDS.map(k => k.id), FINDS); assert.equal(data.byName.get('Georgia').id, 'GE', 'the state must not take the country’s name')
})
test('states do not follow the continent, capitals do; every kind of round keeps its own best', () => {
  assert.deepEqual(settle('find', data, { area: 'Africa', finds: 'states', places: 'only' }), { area: null, finds: 'states', places: 'countries', terr: 'all' }); assert.equal(settle('map', data, { area: 'Africa', finds: 'states' }).area, null); assert.equal(settle('flag', data, { finds: 'states' }).finds, 'countries')
  assert.ok(poolFor('find', data, 'medium', { finds: 'capitals', area: 'Africa' }).every(c => c.continent === 'Africa'))
  const keys = [{}, { area: 'Africa' }, { finds: 'states' }, { finds: 'capitals', area: 'Africa' }, { places: 'both', area: 'Africa' }, { places: 'both' }].map(o => bestKey('find', 'easy', 'ten', o)); assert.equal(new Set(keys).size, 6); assert.equal(keys[0], 'find|easy|ten'); assert.equal(keys[5], 'find|easy|ten|both')
})
test('names and shared words say which continent and what was asked for', () => {
  let r = start({ mode: 'find', difficulty: 'easy', format: 'ten', finds: 'capitals', area: 'Africa' }, data, seeded(1)); assert.equal(roundName(r), 'Find It: capitals'); while (r.phase !== 'over') r = next(answer(r, r.q.answer, data), data); const s = summary(r, 'https://x.test/'); assert.equal(s.text.split('\n')[0], 'GeoQuiz: Find It: capitals, Africa, Easy, 10 questions')
})

// ── Map Quiz ──
for (const finds of FINDS.slice(1)) test(`Map Quiz, ${finds}: every question is well formed at every level, and typed answers are told apart`, () => {
  const r = seeded(6), field = finds === 'states' ? 'name' : 'capital', all = finds === 'capitals' ? countries : STATES, r2 = seeded(9)
  for (const { id } of poolFor('map', data, 'hard', { finds })) for (const difficulty of LEVELS) {
    const q = make('map', id, data, { difficulty, random: r }), p = data.placeById.get(id.split('|')[0]), at = `${id} ${difficulty}`
    assert.equal(q.answer, p[field], at); assert.equal(q.place, p.id); assert.equal(new Set(q.options).size, 4, at); assert.ok(q.options.includes(q.answer), at); for (const o of q.options) assert.ok(all.some(x => x[field] === o), `${at}: ${o}`)
    assert.equal(q.typed, difficulty === 'extreme'); assert.equal(!!q.country, finds === 'capitals'); assert.ok(isRight(q, q.answer, data))
    if (q.typed) { for (const n of [q.answer, ...q.accept]) assert.ok(isRight(q, ` ${n.toLowerCase()}`, data), n); for (const o of all) if (o !== p) assert.ok(!isRight(q, o[field], data), `${o[field]} accepted for ${q.answer}`) }
  }
  for (const difficulty of [...LEVELS, 'rising']) { let x = start({ mode: 'map', difficulty, format: 'ten', finds }, data, r2); const seen = new Set(); while (x.phase !== 'over') { seen.add(x.q.id); x = next(answer(x, x.q.answer, data), data) } assert.equal(seen.size, 10); assert.equal(x.correct, 10) }
})
test('Map Quiz: capitals stay on the continent, territories have theirs, and names say what was asked', () => {
  const r = seeded(3); for (const area of CONTINENTS) for (let i = 0; i < 40; i++) { const q = pick('map', data, { difficulty: 'easy', area, finds: 'capitals', random: r }); for (const o of q.options) assert.equal(countries.find(c => c.capital === o).continent, area) }
  const g = make('map', 'GL|capital', data, { difficulty: 'extreme' }); assert.deepEqual([g.answer, g.country, g.territory], ['Nuuk', 'GL', true]); assert.ok(isRight(g, 'godthab', data)); assert.equal(make('map', 'GI|capital', data), null); assert.equal(make('map', 'US-ZZ', data), null)
  assert.equal(roundName({ mode: 'map', finds: 'statecaps' }), 'Map Quiz: state capitals'); assert.equal(roundName({ mode: 'flag', finds: 'states' }), 'Flags'); assert.ok(isRight(make('map', 'US-MN|capital', data, { difficulty: 'extreme' }), 'st. paul', data))
})
