/**
 * Builds public/data/map.json, the only map file the game loads.
 *
 *   node scripts/build-map.mjs
 *
 * Source: Natural Earth 1:10m "Admin 0 – Countries" v5.1.2 (public domain),
 * downloaded once into .cache/. Everything expensive happens here, not on the phone:
 *   1. Every shape gets an owner from countries.json, matched by ISO alpha-2 code.
 *      Fragments Natural Earth lists separately join the country the game counts them in (OWNER).
 *      Territories the game knows (src/game/territories.js) keep their own code and get pins like countries do.
 *      Anything left is drawn, but never an answer.
 *   2. Shapes are projected (Natural Earth projection, cut at 169°W so Russia and Fiji stay whole)
 *      onto a plane WIDTH units wide.
 *   3. Coastlines are simplified along shared borders. Small countries keep every point.
 */
import fs from 'node:fs'
import { geoArea, geoContains, geoGraticule, geoNaturalEarth1 } from 'd3-geo'
import { topology } from 'topojson-server'
import { presimplify, planarTriangleArea } from 'topojson-simplify'
import { quantize, neighbors as topoNeighbors } from 'topojson-client'
import { TERRITORIES } from '../src/game/territories.js'

const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson'
const CACHE = '.cache/ne10.geojson'
const OUT = 'public/data/map.json'
const WIDTH = 1000
const LAT = [-56.5, 83.8]
const TINY_KM2 = 4200          // countries this small also get a pin
const MIN_WEIGHT = 0.14        // smallest triangle (square units) worth keeping on the biggest countries; scaled down by area
const MIN_ISLET = 0.09         // islets smaller than this are dropped, scaled the same way

// Listed apart by Natural Earth, part of a country in this game.
const OWNER = {
  'Somaliland': 'SO', 'Northern Cyprus': 'CY', 'Cyprus No Mans Area': 'CY',
  'Dhekelia Sovereign Base Area': 'CY', 'Akrotiri Sovereign Base Area': 'CY',
  'US Naval Base Guantanamo Bay': 'CU', 'Hong Kong S.A.R.': 'CN', 'Macao S.A.R': 'CN', 'Aland': 'FI',
}
const DROP = new Set(['Antarctica', 'Heard Island and McDonald Islands', 'Spratly Islands', 'Scarborough Reef',
  'Bajo Nuevo Bank (Petrel Is.)', 'Serranilla Bank', 'South Georgia and the Islands'])
const DISPUTED = new Set(['Siachen Glacier', 'Bir Tawil', 'Southern Patagonian Ice Field', 'Western Sahara'])
// Polygons to move, found by a point inside them (UN General Assembly resolution 68/262).
const MOVE = [{ from: 'RU', at: [34.1, 45.3], to: 'UA' }]
// The source files Tokelau's atolls under New Zealand: everything of it inside this box (west, south, east, north).
const SPLIT = [{ from: 'NZ', box: [-173, -10, -171, -8], to: 'TK' }]
// Regions of France overseas. France keeps them, and they also get a shape of their own, laid over France when territories are switched on.
const PARTS = [{ of: 'FR', box: [-55, 2, -51, 6.2], id: 'GF' }, { of: 'FR', box: [-62, 15.7, -60.8, 16.7], id: 'GP' }, { of: 'FR', box: [-61.4, 14.3, -60.7, 15], id: 'MQ' },
  { of: 'FR', box: [55, -21.6, 56, -20.7], id: 'RE' }, { of: 'FR', box: [44.9, -13.2, 45.5, -12.5], id: 'YT' }]
// Where a scattered island nation is "at": its capital's island, not its largest reef.
const HOME = { KI: [173.03, 1.35], FM: [158.21, 6.88], MH: [171.2, 7.1], TV: [179.2, -8.52], MV: [73.5, 4.18], SC: [55.46, -4.68], PW: [134.56, 7.45],
  PF: [-149.45, -17.65], SH: [-5.7, -15.96], CK: [-159.78, -21.23], MP: [145.75, 15.19] }
const SEAS = [['Atlantic Ocean', -38, 26], ['Atlantic Ocean', -14, -30], ['Pacific Ocean', -132, 14], ['Pacific Ocean', -112, -34],
  ['Indian Ocean', 79, -26], ['Pacific Ocean', 163, 28], ['Southern Ocean', 60, -52]]

if (!fs.existsSync(CACHE)) {
  fs.mkdirSync('.cache', { recursive: true })
  fs.writeFileSync(CACHE, Buffer.from(await (await fetch(SOURCE)).arrayBuffer()))
}
const source = JSON.parse(fs.readFileSync(CACHE)).features
const countries = JSON.parse(fs.readFileSync('public/data/countries.json'))
const known = new Set(countries.map(c => c.id))
const terr = new Map(TERRITORIES.map(t => [t.source, t])), placed = new Set([...known, ...TERRITORIES.map(t => t.id)])

const base = geoNaturalEarth1().rotate([-11, 0]).precision(0).scale(1).translate([0, 0])
const half = -base([-168.999, 0])[0]
const K = WIDTH / (2 * half)
const top = -base([11, LAT[1]])[1] * K
// An island lying across the cut (St. Lawrence, off Alaska) is trimmed to the side holding most of it,
// otherwise its outline would run the whole width of the map.
const CUT = -169, side = lon => (lon < CUT ? 'right' : 'left')
const oneSide = ring => {
  const right = ring.filter(p => side(p[0]) === 'right' || p[0] > 160).length, left = ring.filter(p => p[0] >= CUT && p[0] < -120).length
  return !right || !left ? ring : ring.map(([x, y]) => (left >= right ? [x < CUT || x > 160 ? CUT + 1e-6 : x, y] : [x >= CUT && x < -120 ? CUT - 1e-6 : x, y]))
}
const project = p => { const q = base(p); return [q[0] * K + WIDTH / 2, q[1] * K + top] }
const HEIGHT = Math.round(project([11, LAT[0]])[1])

// ── 1. who owns what ────────────────────────────────────────
const polysOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
const groups = new Map()
const add = (key, polys, extra) => {
  if (!groups.has(key)) groups.set(key, { polys: [], ...extra })
  groups.get(key).polys.push(...polys)
}
for (const f of source) {
  const p = f.properties, name = p.ADMIN
  if (DROP.has(name)) continue
  const code = p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2
  const id = known.has(code) ? code : OWNER[name]
  let polys = polysOf(f.geometry)
  for (const m of MOVE) if (m.from === id) {
    const hit = polys.filter(c => geoContains({ type: 'Polygon', coordinates: c }, m.at))
    if (hit.length !== 1) throw new Error(`MOVE ${m.from}→${m.to}: expected one polygon, found ${hit.length}`)
    polys = polys.filter(c => c !== hit[0]); add(m.to, hit)
  }
  for (const m of SPLIT) if (m.from === id) {
    const inBox = c => { const [x, y] = c[0][0]; return x > m.box[0] && x < m.box[2] && y > m.box[1] && y < m.box[3] }, t = TERRITORIES.find(t => t.id === m.to)
    if (!polys.some(inBox)) throw new Error(`SPLIT ${m.from}→${m.to}: nothing there`)
    add(m.to, polys.filter(inBox), { name: t.name, of: countries.find(c => c.id === t.by).name }); polys = polys.filter(c => !inBox(c))
  }
  for (const m of PARTS) if (m.of === id) {
    const mine = polys.filter(c => { const [x, y] = c[0][0]; return x > m.box[0] && x < m.box[2] && y > m.box[1] && y < m.box[3] })
    if (mine.length) add(m.id, mine, { name: TERRITORIES.find(t => t.id === m.id).name, of: p.ADMIN, part: m.of })
  }
  if (id) add(id, polys)
  else add(terr.get(name)?.id || '~' + name, polys, { name: terr.get(name)?.name || name.replace(/ S\.A\.R\.?/, ''), of: DISPUTED.has(name) ? null : p.SOVEREIGNT.replace('United States of America', 'United States') })
}
for (const m of PARTS) if (!groups.has(m.id)) throw new Error(`PARTS ${m.id}: nothing there`)

// ── 2. onto the plane ───────────────────────────────────────
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a / 2) }
const bbox = polys => { let b = [1e9, 1e9, -1e9, -1e9]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b }
const gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]))
const inside = (poly, x, y) => { let c = false; for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }
const edgeDist = (poly, x, y) => { let d = Infinity; for (const r of poly) for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], bx = r[i][0] - ax, by = r[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(ax + bx * t - x, ay + by * t - y)) } return d }
/** The point deepest inside a polygon: a safe place for a pin, a label or a test tap. */
function pole(poly) {
  let [x0, y0, x1, y1] = bbox([poly]), best = [(x0 + x1) / 2, (y0 + y1) / 2, -1]
  for (let round = 0; round < 5; round++) {
    const N = 14, sx = (x1 - x0) / N, sy = (y1 - y0) / N
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = x0 + sx * i, y = y0 + sy * j
      if (inside(poly, x, y)) { const d = edgeDist(poly, x, y); if (d > best[2]) best = [x, y, d] }
    }
    x0 = best[0] - sx * 1.5; x1 = best[0] + sx * 1.5; y0 = best[1] - sy * 1.5; y1 = best[1] + sy * 1.5
  }
  if (best[2] < 0) throw new Error('no interior point')
  return best
}
const n4 = v => +v.toFixed(4), n2 = v => +v.toFixed(2)

const lens = {}, features = []
for (const [key, g] of groups) {
  const km2 = g.polys.reduce((s, c) => s + geoArea({ type: 'Polygon', coordinates: c }), 0) * 6371 ** 2
  const tiny = placed.has(key) && km2 < TINY_KM2
  let polys = g.polys.map(c => c.map(r => oneSide(r).map(project))).map(p => ({ p, a: ringArea(p[0]), b: bbox([p]) })).sort((a, b) => b.a - a.a)
  if (!tiny) polys = polys.filter((q, i) => i === 0 || q.a > MIN_ISLET * Math.min(1, Math.max(0.1, km2 / 3e6)))
  const props = {}
  if (!known.has(key)) { props.name = g.name; if (g.of) props.of = g.of; if (g.part) props.part = g.part }
  if (placed.has(key)) {
    const home = HOME[key] && project(HOME[key])
    const first = home ? polys.reduce((m, q) => { const d = gap(q.b, [...home, ...home]); return !m || d < m.d - 1e-9 ? { q, d } : m }, null).q : polys[0]
    // what to put in the frame: the main landmass and what lies close to it, not every far-off islet
    let frame = first.b, grew = true
    const used = new Set([first])
    while (grew) {
      grew = false
      const reach = Math.max(2.5, 0.35 * Math.max(frame[2] - frame[0], frame[3] - frame[1]))
      for (const q of polys) if (!used.has(q) && q.a > first.a * 0.02 && gap(q.b, frame) < reach) { used.add(q); frame = [Math.min(frame[0], q.b[0]), Math.min(frame[1], q.b[1]), Math.max(frame[2], q.b[2]), Math.max(frame[3], q.b[3])]; grew = true }
    }
    const c = pole(first.p)
    Object.assign(props, { km2: Math.round(km2 * 100) / 100, at: [n4(c[0]), n4(c[1])], frame: frame.map(n4) })
    if (tiny) {
      const clusters = []
      for (const q of [first, ...polys.filter(q => q !== first)]) { const near = clusters.find(c => c.some(o => gap(o.b, q.b) < 11)); near ? near.push(q) : clusters.push([q]) }
      props.pins = clusters.map(cl => { const p = pole(cl[0].p); return [n4(p[0]), n4(p[1])] })
      // a magnified outline, since the shape itself may be under a pixel wide
      const near = polys.filter(q => used.has(q)), [x0, y0, x1, y1] = frame, s = 100 / Math.max(x1 - x0, y1 - y0)
      lens[key] = { w: n2((x1 - x0) * s), h: n2((y1 - y0) * s), rings: near.map(q => q.p[0].flatMap(([x, y]) => [n2((x - x0) * s), n2((y - y0) * s)])) }
    }
  }
  features.push({ type: 'Feature', id: key, properties: props, geometry: { type: 'MultiPolygon', coordinates: polys.map(q => q.p) }, _care: tiny ? 0.004 : Math.min(1, Math.max(0.03, km2 / 3e6)) })
}

// ── 3. shared borders, simplified once ──────────────────────
const careful = new Map(features.map(f => [f.id, f._care]))
const layer = part => ({ type: 'FeatureCollection', features: features.filter(f => !!f.properties.part === part) })
let topo = presimplify(topology({ land: layer(false), parts: layer(true) }), planarTriangleArea)
const care = topo.arcs.map(() => 1), closed = new Set()
for (const g of [...topo.objects.land.geometries, ...topo.objects.parts.geometries]) for (const poly of g.arcs) for (const ring of poly) {
  if (ring.length === 1) closed.add(ring[0] < 0 ? ~ring[0] : ring[0])
  for (const a of ring) { const i = a < 0 ? ~a : a; care[i] = Math.min(care[i], careful.get(g.id)) }
}
topo.arcs = topo.arcs.map((arc, i) => {
  let min = MIN_WEIGHT * care[i]
  const keep = closed.has(i) ? Math.min(arc.length, 6) : 2
  if (arc.length > keep) { const w = arc.map(p => p[2]).sort((a, b) => b - a)[keep - 1]; min = Math.min(min, w) }
  return arc.filter((p, k) => k === 0 || k === arc.length - 1 || p[2] >= min).map(p => [p[0], p[1]])
})
delete topo.bbox
const geoms = topo.objects.land.geometries
const near = topoNeighbors(geoms)
geoms.forEach((g, i) => { if (known.has(g.id)) g.properties.near = [...new Set(near[i].map(j => geoms[j].id).filter(id => known.has(id)))].sort() })
topo = quantize(topo, 3e5)

const lines = geoGraticule().step([30, 30]).extentMajor([[-180, -56], [180, 83]]).extentMinor([[-180, -56], [180, 83]]).precision(3).lines()
const grid = []
for (const l of lines) { let run = [], last = null; for (const p of l.coordinates) { const q = project(p); if (last && Math.abs(q[0] - last[0]) > 200) { grid.push(run); run = [] } run.push(n2(q[0]), n2(q[1])); last = q } grid.push(run) }

fs.writeFileSync(OUT, JSON.stringify({ width: WIDTH, height: HEIGHT, grid: grid.filter(r => r.length > 2), seas: SEAS.map(([t, x, y]) => [t, ...project([x, y]).map(n2)]), lens, topo }))
const pts = topo.arcs.reduce((s, a) => s + a.length, 0)
console.log(`${OUT}: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, ${pts} points, ${features.filter(f => known.has(f.id)).length} countries, ${features.filter(f => !known.has(f.id)).length} territories, ${Object.keys(lens).length} pinned, plane ${WIDTH}×${HEIGHT}`)
