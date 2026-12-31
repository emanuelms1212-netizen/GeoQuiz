import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { countries, data, model, fakeStorage, landmarks, seeded, trivia } from './helpers.mjs'
import { countryMeant, isRight, make, pick, poolFor, TWINS } from '../src/game/questions.js'
import { TERRITORIES, TERRITORY_QUESTIONS } from '../src/game/territories.js'
import { fitsMode, PLACE_MODES } from '../src/game/territories.js'
import { MODES } from '../src/game/modes.js'
import { fuzzyMatch, normalize } from '../src/utils/fuzzy.js'
fakeStorage()
const LEVELS = ['easy', 'medium', 'hard', 'extreme'], ids = { landmark: landmarks, trivia, borders: data.borders, territory: TERRITORY_QUESTIONS }
const check = (q, mode, level) => {
  const at = `${mode} ${q.id} ${level}`
  assert.ok(q.answer && q.q && q.c, at)
  if (!q.options) { assert.equal(mode, 'find'); return }
  if (mode === 'borders') for (const o of q.options) assert.equal(data.byId.get(q.country).near.includes(data.byName.get(o).id), o === q.answer, `${at}: ${o}`)
  assert.equal(new Set(q.options.map(normalize)).size, q.options.length, `${at}: same option twice ${q.options}`)
  assert.equal(q.options.filter(o => o === q.answer).length, 1, `${at}: answer not among options`)
  assert.equal(q.options.length, mode === 'population' ? 2 : 4, at)
}
for (const m of MODES.filter(m => m.id !== 'population')) test(`${m.name}: every possible question is well formed at every level`, () => {
  const r = seeded(5); for (const level of LEVELS) for (const x of ids[m.id] || countries) check(make(m.id, x.id, data, { difficulty: level, random: r }), m.id, level)
})
test('Population: pairs are always different, fair, and the bigger one wins', () => {
  const r = seeded(9), floor = { easy: 2.5, medium: 1.35, hard: 1.08, extreme: 1.04 }
  for (const level of LEVELS) for (let i = 0; i < 700; i++) {
    const q = pick('population', data, { difficulty: level, heat: i % 10 / 10, random: r }), [a, b] = q.sides, ratio = Math.max(a.population, b.population) / Math.min(a.population, b.population)
    check(q, 'population', level); assert.ok(ratio >= floor[level] - 1e-9, `${q.id} ${ratio}`); assert.equal(q.answer, a.population > b.population ? a.name : b.name)
  }
})
test('no option is a second right answer: lookalike flags, shared landmarks, shared capitals', () => {
  const r = seeded(3)
  for (const [a, b] of Object.entries(TWINS)) for (let i = 0; i < 60; i++) assert.ok(!make('flag', a, data, { random: r }).options.includes(data.byId.get(b).name))
  for (const l of landmarks.filter(l => l.also?.length)) for (let i = 0; i < 40; i++) { const q = make('landmark', l.id, data, { random: r }); for (const n of l.also) assert.ok(!q.options.includes(n), `${l.name}: ${n}`) }
  assert.equal(new Set(countries.map(c => normalize(c.capital))).size, 197)
})
test('Identify never asks for a country named like its capital', () => { for (const level of LEVELS) for (const c of poolFor('identify', data, level)) assert.notEqual(c.name, c.capital) })
test('typed: every country, capital and accepted spelling counts, and never counts for another country', () => {
  for (const c of countries) for (const mode of ['map', 'capital']) {
    const q = make(mode, c.id, data, { difficulty: 'extreme' }), names = [q.answer, ...q.accept]
    assert.ok(q.typed)
    for (const n of names) for (const t of [n, n.toLowerCase(), ` ${n.toUpperCase()} `, normalize(n)]) assert.ok(isRight(q, t, data), `${c.name}: "${t}"`)
    for (const o of countries) if (o !== c) assert.ok(!isRight(q, mode === 'map' ? o.name : o.capital, data), `${o.name} accepted for ${c.name}`)
    for (const bad of ['', '   ', '?', 'a', null]) assert.equal(isRight(q, bad, data), false)
  }
})
test('Hard is four choices from the same part of the world, never typed; Extreme is typed', () => {
  const r = seeded(8)
  for (const mode of ['map', 'capital', 'flag', 'identify']) for (const c of countries) { const q = make(mode, c.id, data, { difficulty: 'hard', random: r }); assert.equal(q.typed, false); assert.equal(q.options.length, 4); for (const o of q.options) assert.equal(countries.find(x => (mode === 'capital' ? x.capital : x.name) === o).continent, c.continent); assert.equal(make(mode, c.id, data, { difficulty: 'extreme' }).typed, true) }
  for (const t of trivia) assert.equal(make('trivia', t.id, data, { difficulty: 'hard' }).typed, false)
  let typed = 0; for (let i = 0; i < 600; i++) typed += pick('trivia', data, { difficulty: 'extreme', random: r }).typed; assert.ok(typed / 600 > 0.6, `${typed / 6}% typed`); console.log(`extreme trivia typed: ${(typed / 6).toFixed(0)}%`)
  const share = d => { const s = seeded(4); let n = 0; for (let i = 0; i < 1500; i++) n += data.byId.get(pick('capital', data, { difficulty: d, heat: 0.5, random: s }).id).tier !== 1; return n / 1500 }
  assert.ok(share('medium') < share('hard') && share('hard') < share('extreme'))
})
test('typed: small slips are forgiven, half names and near neighbors are not', () => {
  const T = (id, t, mode = 'map') => isRight(make(mode, id, data, { difficulty: 'extreme' }), t, data)
  for (const [id, t] of [['KZ', 'Kazakstan'], ['MG', 'Madagasgar'], ['PH', 'Phillipines'], ['US', 'usa'], ['GB', 'uk'], ['CI', "Cote d'Ivoire"], ['TR', 'Türkiye'], ['ST', 'sao tome and principe'], ['CO', 'Columbia']]) assert.ok(T(id, t), t)
  for (const [id, t] of [['NG', 'Niger'], ['NE', 'Nigeria'], ['IR', 'Iraq'], ['IQ', 'Iran'], ['AT', 'Australia'], ['KP', 'South Korea'], ['KP', 'Korea'], ['GN', 'Guinea-Bissau'], ['CD', 'Congo Republic'], ['SK', 'Slovenia'], ['MR', 'Mauritius'], ['ML', 'Malta'], ['US', 'United']]) assert.ok(!T(id, t), `${t} accepted for ${id}`)
  assert.ok(T('UA', 'Kiev', 'capital')); assert.ok(T('US', 'washington dc', 'capital')); assert.ok(!T('AU', 'Sydney', 'capital'))
  assert.ok(!fuzzyMatch('Tchad', 'Chile'))
})
test('typed flags accept the identical twin', () => { for (const [a, b] of Object.entries(TWINS)) assert.ok(isRight(make('flag', a, data, { difficulty: 'extreme' }), data.byId.get(b).name, data)) })
test('trivia is only typed when a short, unique answer is fair', () => {
  let n = 0; for (const t of trivia) { const q = make('trivia', t.id, data, { difficulty: 'extreme' }); if (!q.typed) continue; n++; assert.ok(isRight(q, q.answer, data), q.q); for (const o of q.options) if (o !== q.answer) assert.ok(!isRight(q, o, data), `${q.q}: ${o}`) }
  assert.ok(n > 40, `${n} typed`)
})
test('trivia capitals and populations agree with the country data', () => {
  for (const t of trivia) { const m = /^What is the capital of (?:the )?(.+)\?$/.exec(t.prompt), c = m && data.byName.get(m[1]); if (c) assert.ok([c.capital, ...(c.capitalAliases || [])].map(normalize).includes(normalize(t.answer)), `${t.id} ${t.prompt} ${t.answer}`) }
  assert.ok(data.byId.get('IN').population > data.byId.get('CN').population)
})
test('no trivia question appears twice', () => { const s = new Set(); for (const t of trivia) { const k = normalize(t.prompt); assert.ok(!s.has(k), t.prompt); s.add(k) } assert.equal(trivia.length, 540) })
test('every landmark names a real country and has a photo, not a logo or map', () => {
  assert.equal(landmarks.length, 131); assert.equal(new Set(landmarks.map(l => l.name)).size, 131)
  for (const l of landmarks) { assert.ok(data.byName.has(l.country), l.name); for (const a of l.also || []) assert.ok(data.byName.has(a), a); assert.match(l.img, /^https:\/\/(thumb|upload)\.wikimedia\.org\//); assert.doesNotMatch(l.img, /logo|karta|location_map|\.svg/i, l.name) }
})
test('easy asks about well-known countries only, and later questions get harder on medium', () => {
  assert.ok(poolFor('map', data, 'easy').every(c => c.tier === 1)); assert.equal(poolFor('map', data, 'medium').length, 197)
  const share = heat => { const r = seeded(4); let n = 0; for (let i = 0; i < 1500; i++) n += data.byId.get(pick('capital', data, { difficulty: 'medium', heat, random: r }).id).tier !== 1; return n / 1500 }
  assert.ok(share(1) > share(0) + 0.15, `${share(0)} → ${share(1)}`)
})
test('Borders typed: any neighbor counts, nobody else does, and the full list is shown', () => {
  for (const c of countries.filter(c => c.near.length)) {
    const q = make('borders', `${c.id}|${c.near[0]}`, data, { difficulty: 'extreme' }); assert.ok(q.typed)
    for (const o of countries) assert.equal(isRight(q, o.name, data), c.near.includes(o.id), `${o.name} for ${c.name}`)
    for (const n of c.near) assert.ok(q.fact.includes(data.byId.get(n).name)); assert.equal(countryMeant(q, data.byId.get(c.near.at(-1)).name.toLowerCase(), data).id, c.near.at(-1))
  }
  assert.equal(countryMeant(make('borders', 'FR|DE', data, { difficulty: 'extreme' }), 'Belguim', data).id, 'BE'); assert.equal(make('borders', 'FR|JP', data), null)
  const r = seeded(6); for (let i = 0; i < 200; i++) assert.ok(!make('borders', 'ES|FR', data, { difficulty: 'hard', random: r }).options.includes('United Kingdom'), 'Gibraltar makes that arguable')
})
test('Territories: the 17 on the UN list and 22 more, with real powers, map shapes and flags', () => {
  assert.equal(new Set(TERRITORIES.map(t => t.id)).size, 39); const listed = TERRITORIES.filter(t => t.un); assert.equal(listed.length, 17)
  const by = Object.groupBy(listed, t => t.by); assert.deepEqual([by.GB.length, by.US.length, by.FR.length, by.NZ.length, by.null.length], [10, 3, 2, 1, 1])
  for (const t of TERRITORIES) { if (t.id !== 'EH') assert.ok(fs.existsSync(new URL(`../public/flags/${t.id.toLowerCase()}.svg`, import.meta.url)), t.name); assert.ok(!data.byId.has(t.id)) }
  assert.ok(!TERRITORY_QUESTIONS.some(q => ['EH|who', 'EH|flag', 'MF|flag', 'JE|who', 'CK|who', 'NF|capital'].includes(q.id)))
  for (const x of TERRITORY_QUESTIONS) { const q = make('territory', x.id, data, { difficulty: 'extreme' }); assert.ok(q.typed && !q.country); for (const n of [q.answer, ...q.accept]) assert.ok(isRight(q, n.toLowerCase(), data), `${x.id} ${n}`); for (const o of q.options) if (o !== q.answer) assert.ok(!isRight(q, o, data), `${x.id} ${o}`) }
  assert.ok(!isRight(make('territory', 'AS|map', data, { difficulty: 'extreme' }), 'Samoa', data))
})
for (const mode of PLACE_MODES) test(`Territories in ${mode}: well formed at every level, typed names are not mixed up with countries`, () => {
  const r = seeded(12); for (const t of TERRITORIES) for (const level of LEVELS) {
    const q = make(mode, t.id, data, { difficulty: level, random: r }); if (!fitsMode(t, mode)) { assert.equal(q, null); continue } check(q, mode, level); assert.equal(q.country, t.id); assert.ok(q.territory)
    if (!q.typed) continue
    for (const n of [q.answer, ...q.accept]) assert.ok(isRight(q, n.toLowerCase(), data), `${t.name}: ${n}`)
    for (const o of [...countries, ...TERRITORIES]) { const w = mode === 'capital' ? o.capital : o.name; if (o !== t && w && !q.accept.includes(w)) assert.ok(!isRight(q, w, data), `${w} accepted for ${t.name}`) }
  }
})
test('Places: countries only by default, mixed, or territories only, on the UN list or all', () => {
  const terr = l => l.filter(x => !data.byId.has(x.id)).length
  assert.equal(poolFor('find', data, 'hard').length, 197); assert.equal(terr(poolFor('find', data, 'hard', { places: 'both' })), 39); assert.equal(poolFor('find', data, 'hard', { places: 'both' }).length, 236)
  assert.equal(poolFor('find', data, 'hard', { places: 'only', terr: 'un' }).length, 17); assert.equal(terr(poolFor('population', data, 'hard', { places: 'only' })), 0)
  assert.ok(poolFor('territory', data, 'hard', { terr: 'un' }).every(x => x.un)); for (const m of PLACE_MODES) for (const l of LEVELS) for (const terr of ['un', 'all']) assert.ok(poolFor(m, data, l, { places: 'only', terr }).length >= 10, `${m} ${l} ${terr}`)
  const r = seeded(2); let n = 0; for (let i = 0; i < 1000; i++) n += !data.byId.has(pick('flag', data, { difficulty: 'medium', places: 'both', random: r }).country); assert.ok(n > 120 && n < 450, `${n}`)
})
test('From memory: typed where that is fair, hidden choices where it is not, choices only when the question needs them', () => {
  const R = (m, id) => make(m, id, data, { difficulty: 'medium', recall: true }); for (const m of ['map', 'flag', 'capital', 'identify']) assert.ok(R(m, 'FR').typed, m); assert.ok(R('borders', 'FR|DE').typed); assert.ok(R('territory', 'GU|who').typed); assert.ok(R('landmark', landmarks[0].id).typed); assert.equal(R('population', 'IN|BR').typed, false)
  let typed = 0, hidden = 0, open = 0; for (const t of trivia) { const q = R('trivia', t.id); assert.ok(!(q.typed && q.reveal)); q.typed ? typed++ : q.reveal ? hidden++ : open++; if (q.reveal) { assert.doesNotMatch(q.prompt, /of these/i); assert.ok(isRight(q, q.answer, data) && !isRight(q, null, data)) } } assert.ok(typed > 40 && hidden > 300 && open < 40, `${typed} ${hidden} ${open}`)
  for (const t of trivia) assert.ok(!make('trivia', t.id, data, { difficulty: 'extreme' }).reveal)
})
test('French Guiana: finds France, has its own questions, and is not Guyana', () => {
  assert.ok(isRight(make('find', 'FR', data), 'GF', data)); assert.ok(!isRight(make('find', 'GF', data), 'FR', data)); assert.ok(!isRight(make('find', 'GY', data), 'GF', data)); assert.ok(!isRight(make('find', 'FR', data), 'NC', data))
  const T = (id, t) => isRight(make('map', id, data, { difficulty: 'extreme' }), t, data); assert.ok(T('GF', 'french guyana')); assert.ok(!T('GF', 'Guyana')); assert.ok(!T('GY', 'French Guiana')); assert.ok(T('RE', 'reunion'))
})
