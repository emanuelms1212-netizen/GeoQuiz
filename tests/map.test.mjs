// Every country: does it exist on the map, in the right place, and can it be chosen?
import test from 'node:test'
import assert from 'node:assert/strict'
import { geoNaturalEarth1 } from 'd3-geo'
import { TERRITORIES } from '../src/game/territories.js'
import { countries, J, mapFile, model } from './helpers.mjs'
import { distanceTo, hintBox, maxScale, minScale, resolveTap, shapeAt, viewForCountry } from '../src/map/model.js'

const UN = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CR CI HR CU CY CZ KP CD DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA KR MD RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TH TL TG TO TT TN TR TM TV UG UA AE GB TZ US UY UZ VU VE VN YE ZM ZW'.split(' ')
const ids = countries.map(c => c.id)

test('the dataset is the 193 UN members plus Vatican City, Palestine, Taiwan and Kosovo', () => {
  assert.equal(UN.length, 193)
  assert.deepEqual([...ids].sort(), [...UN, 'VA', 'PS', 'TW', 'XK'].sort())
  for (const f of ['id', 'name', 'numericCode', 'flag']) assert.equal(new Set(countries.map(c => c[f])).size, 197, `duplicate ${f}`)
})
test('codes agree: flag emoji, ISO numeric code and the source map', () => {
  const iso = J('tests/iso-numbers.json')     // from Natural Earth, not from the game's own data
  for (const c of countries) {
    assert.equal([...c.flag].map(x => String.fromCharCode(x.codePointAt(0) - 127397)).join(''), c.id)
    if (c.id !== 'XK') assert.equal(+c.numericCode, iso[c.id], c.name)
  }
})
test('every country has exactly one shape with real land', () => {
  for (const id of ids) assert.equal(model.shapes.filter(s => s.id === id).length, 1, id)
  assert.equal(model.shapes.filter(s => s.playable).length, 197)
  for (const s of model.shapes) { assert.ok(s.polys.length, s.id); for (const p of s.polys) assert.ok(p.rings[0].length >= 6 && p.rings[0].every(Number.isFinite), s.id) }
})
test('no outline runs across the map: islands on the map edge stay on one side', () => {
  for (const s of model.shapes) for (const p of s.polys) for (const r of p.rings) for (let i = 2; i < r.length; i += 2) assert.ok(Math.abs(r[i] - r[i - 2]) < 90, `${s.id} jumps from ${r[i - 2].toFixed()} to ${r[i].toFixed()}`)
})
test('every country is where it should be: its capital falls on it, or beside it on the coast', () => {
  const proj = geoNaturalEarth1().rotate([-11, 0]).scale(1).translate([0, 0]), k = 500 / -proj([-168.999, 0])[0], top = -proj([11, 83.8])[1] * k
  const caps = J('tests/capitals.json'), far = []
  for (const id of ids) {
    const p = proj(caps[id]), x = p[0] * k + 500, y = p[1] * k + top, d = distanceTo(model.byId.get(id), x, y, 50)
    if (d > (id === 'TV' ? 0.5 : 0.35)) far.push(`${id} ${d.toFixed(2)}`)
  }
  assert.deepEqual(far, [])
})
test('the marked point of every country is on its own land', () => {
  for (const id of ids) { const [x, y] = model.byId.get(id).at; if (id !== 'VA') assert.equal(shapeAt(model, x, y)?.id, id, id); else assert.ok(distanceTo(model.byId.get('VA'), x, y, 1) < 0.02) }
})
for (const [name, w, h, touch] of [['desktop mouse', 1000, 560, false], ['iPhone touch', 390, 420, true], ['small phone touch', 320, 300, true], ['landscape phone touch', 780, 250, true]]) {
  test(`${name}: every country can be chosen, starting from the whole world`, () => {
    let most = 0
    for (const id of ids) {
      const c = model.byId.get(id), [x, y] = c.pins ? c.pins[0] : c.at
      let s = minScale(model, w, h), taps = 0, r
      do { r = resolveTap(model, x, y, s, { touch, canZoom: s < maxScale() * 0.98 }); taps++; s = Math.min(maxScale(), Math.max(s * 3, 1.6)) } while (r.type === 'closer' && taps < 9)
      assert.equal(r.type, 'pick', `${id}: ${r.type}`); assert.equal(r.id, id, `${id} gave ${r.id}`)
      most = Math.max(most, taps)
    }
    assert.ok(most <= 5, `took ${most} taps`)
  })
  test(`${name}: with territories switched on, every territory and every country can still be chosen`, () => {
    const also = new Set(TERRITORIES.map(t => t.id))
    for (const id of [...also, ...ids]) {
      const c = model.byId.get(id), [x, y] = c.pins ? c.pins[0] : c.at
      let s = minScale(model, w, h), taps = 0, r
      do { r = resolveTap(model, x, y, s, { touch, canZoom: s < maxScale() * 0.98, also }); taps++; s = Math.min(maxScale(), Math.max(s * 3, 1.6)) } while (r.type === 'closer' && taps < 9)
      assert.equal(r.id, id, `${id} gave ${r.type} ${r.id}`); assert.ok(taps <= 6, `${id} took ${taps} taps`)
    }
  })
}
test('tiny countries do not steal taps meant for their neighbors', () => {
  // a finger's width away from the pin, on the bigger neighbor, once that neighbor is a fair size
  for (const [big, tiny] of [['IT', 'VA'], ['IT', 'SM'], ['FR', 'MC'], ['SA', 'BH'], ['ES', 'AD'], ['MY', 'SG'], ['FR', 'LU'], ['QA', 'BH']]) {
    const c = model.byId.get(big), [px, py] = model.byId.get(tiny).pins[0], s = 90 / Math.min(c.frame[2] - c.frame[0], c.frame[3] - c.frame[1])
    let tested = 0
    for (let a = 0; a < 6.28; a += 0.2) { const x = px + Math.cos(a) * 15 / s, y = py + Math.sin(a) * 15 / s; if (shapeAt(model, x, y) !== c) continue; tested++; const r = resolveTap(model, x, y, s, { touch: true }); assert.ok(r.id === big || r.type === 'closer', `${big} next to ${tiny} gave ${r.id}`) }
    assert.ok(tested || big === 'QA' || big === 'SA', big)
  }
})
test('open sea and territories never count as an answer', () => {
  assert.equal(resolveTap(model, 380, 150, 4).type, 'sea')
  const gl = model.byId.get('GL'), r = resolveTap(model, ...[(gl.box[0] + gl.box[2]) / 2, (gl.box[1] + gl.box[3]) / 2], 4)
  assert.equal(r.type, 'land'); assert.equal(r.shape.of, 'Denmark')
})
test('the camera frames every country on screen, and scattered ones around their capital', () => {
  for (const [w, h] of [[1000, 560], [390, 360]]) for (const id of ids) {
    const v = viewForCountry(model, id, w, h), c = model.byId.get(id), X = (c.at[0] - v.x) * v.s + w / 2, Y = (c.at[1] - v.y) * v.s + h / 2
    assert.ok(X > 0 && X < w && Y > 0 && Y < h, `${id} off screen at ${X.toFixed()},${Y.toFixed()}`)
  }
})
test('every country too small to see has a pin and an enlarged outline', () => {
  for (const id of ['VA', 'MC', 'SM', 'LI', 'AD', 'SG', 'MT', 'NR', 'TV', 'MV', 'BH', 'KI']) assert.ok(model.byId.get(id).pins && model.lens[id], id)
  for (const s of model.shapes) if (s.playable && s.km2 < 4200) assert.ok(s.pins && model.lens[s.id]?.rings.length, s.id)
})
test('land borders match well-known neighbors, both ways, and no country borders itself', () => {
  const near = id => countries.find(c => c.id === id).near
  for (const c of countries) for (const n of c.near) { assert.notEqual(n, c.id, `${c.name} borders itself`); assert.ok(near(n).includes(c.id), `${n} ${c.id}`) }
  assert.ok(near('BW').includes('ZM')); assert.equal(near('CN').length, 14); assert.equal(near('RU').length, 14); assert.deepEqual(near('CU'), [])
  assert.deepEqual(near('LS'), ['ZA']); assert.deepEqual(near('VA'), ['IT']); assert.deepEqual(near('PT'), ['ES']); assert.ok(near('UA').includes('RU')); assert.deepEqual(near('JP'), [])
})
test('the map file stays small enough for a phone', () => assert.ok(JSON.stringify(mapFile).length < 900_000))
test('a territory question always shows recognizable land around it', () => {
  for (const t of TERRITORIES) for (const [w, h] of [[800, 700], [390, 360]]) {
    const v = viewForCountry(model, t.id, w, h), seen = model.shapes.filter(s => s.playable && s.span > 8 && s.polys.some(p => p.box[2] > v.x - w / 2 / v.s && p.box[0] < v.x + w / 2 / v.s && p.box[3] > v.y - h / 2 / v.s && p.box[1] < v.y + h / 2 / v.s))
    if (!['PF', 'PN'].includes(t.id)) assert.ok(seen.length, `${t.name} ${w}`); assert.ok(v.s < 16)
  }
})
test('all 39 territories are on the map, once, and small ones have a pin and an enlarged outline', () => {
  assert.equal(TERRITORIES.length, 39); const also = new Set(TERRITORIES.map(t => t.id))
  for (const t of TERRITORIES) { const hit = [...model.shapes, ...model.parts].filter(s => s.id === t.id); assert.equal(hit.length, 1, t.name); const [c] = hit; assert.equal(c.playable, false); assert.equal(c.name, t.name); assert.equal(shapeAt(model, ...c.at, also)?.id, t.id, t.name); if (c.km2 < 4200) assert.ok(c.pins && model.lens[t.id], t.name) }
  assert.ok(model.byId.get('GL').km2 > 2e6)
})
test('the Easy hint never points the camera away from the answer', () => { assert.equal(hintBox(model, 'CK', 'Oceania'), null); assert.equal(hintBox(model, 'GU', 'Oceania'), 'Oceania'); for (const c of countries) assert.equal(hintBox(model, c.id, c.continent), c.continent, c.name) })
test('French Guiana and the other overseas regions are France until territories are switched on', () => {
  const regions = TERRITORIES.filter(t => t.part); assert.deepEqual(regions.map(t => t.id), ['GF', 'GP', 'MQ', 'RE', 'YT'])
  for (const t of regions) { const c = model.byId.get(t.id), [x, y] = c.at; assert.equal(t.part, 'FR'); assert.equal(shapeAt(model, x, y).id, 'FR', t.name); assert.equal(resolveTap(model, x, y, 40).id, 'FR'); assert.equal(resolveTap(model, x, y, 40, { also: new Set([t.id]) }).id, t.id); assert.ok(model.byId.get('FR').polys.some(p => p.part === t.id), t.name) }
  const [x, y] = model.byId.get('FR').at; assert.equal(resolveTap(model, x, y, 10, { also: new Set(regions.map(t => t.id)) }).id, 'FR')
})
