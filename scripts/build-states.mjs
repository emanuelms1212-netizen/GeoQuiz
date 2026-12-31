/**
 * Builds public/data/states.json, the map of the USA that Find It uses for states and state capitals.
 *
 *   node scripts/build-states.mjs
 *
 * Source: us-atlas 3 (public domain shapes of the US Census Bureau, 1:10m), already drawn the way US maps usually
 * are: Alaska, smaller than it should be, and Hawaii sit below the southwest. The file has the same form as map.json.
 */
import fs from 'node:fs'
import { feature } from 'topojson-client'
import { topology } from 'topojson-server'
import { presimplify, planarTriangleArea, simplify } from 'topojson-simplify'
import { quantize } from 'topojson-client'
import { STATES } from '../src/game/states.js'
import { bbox, pole, ringArea } from './shapes.mjs'

const SOURCE = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json', CACHE = '.cache/us-albers.json', OUT = 'public/data/states.json'
const PAD = 14, PINNED = new Set(['US-RI', 'US-DE'])
if (!fs.existsSync(CACHE)) { fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(CACHE, Buffer.from(await (await fetch(SOURCE)).arrayBuffer())) }
const topo = JSON.parse(fs.readFileSync(CACHE)), byName = new Map(STATES.map(s => [s.name, s]))
const raw = feature(topo, topo.objects.states).features.map(f => ({ id: byName.get(f.properties.name)?.id || '~' + f.properties.name, polys: f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates }))
if (raw.filter(f => byName.size && !f.id.startsWith('~')).length !== STATES.length) throw new Error('not every state was found')

// the far Aleutians reach past the left edge: leave out what would push everything else to the right
const all = raw.map(f => ({ ...f, polys: f.polys.filter(p => bbox([p])[2] > 60 || f.id !== 'US-AK') }))
const [x0, y0, x1, y1] = bbox(all.flatMap(f => f.polys)), move = ([x, y]) => [x - x0 + PAD, y - y0 + PAD], n4 = v => +v.toFixed(4)
const features = all.map(f => {
  const polys = f.polys.map(p => p.map(r => r.map(move))).sort((a, b) => ringArea(b[0]) - ringArea(a[0])), at = pole(polys[0]).slice(0, 2).map(n4)
  const props = f.id.startsWith('~') ? { name: 'Washington, D.C.' } : { km2: Math.round(polys.reduce((s, p) => s + ringArea(p[0]), 0)), at, frame: bbox(polys).map(n4), ...(PINNED.has(f.id) ? { pins: [at] } : {}) }
  return { type: 'Feature', id: f.id, properties: props, geometry: { type: 'MultiPolygon', coordinates: polys } }
})
const land = quantize(simplify(presimplify(topology({ land: { type: 'FeatureCollection', features } }), planarTriangleArea), 0.12), 1e5)
land.objects.parts = { type: 'GeometryCollection', geometries: [] }
fs.writeFileSync(OUT, JSON.stringify({ width: Math.ceil(x1 - x0 + PAD * 2), height: Math.ceil(y1 - y0 + PAD * 2), grid: [], seas: [], lens: {}, topo: land }))
console.log(`${OUT}: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, plane ${Math.ceil(x1 - x0 + PAD * 2)}×${Math.ceil(y1 - y0 + PAD * 2)}`)
