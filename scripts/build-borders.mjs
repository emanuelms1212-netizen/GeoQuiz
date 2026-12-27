/**
 * Writes each country's land neighbors (`near`) into public/data/countries.json, taken from the map.
 * Run it after build-map.mjs:  node scripts/build-borders.mjs
 */
import fs from 'node:fs'
const FILE = 'public/data/countries.json'
// Real borders too short for the map to show: 150 m of the Zambezi at Kazungula.
const ADD = [['BW', 'ZM']]

const text = fs.readFileSync(FILE, 'utf8'), countries = JSON.parse(text), ids = new Set(countries.map(c => c.id))
const near = new Map(JSON.parse(fs.readFileSync('public/data/map.json')).topo.objects.land.geometries.filter(g => ids.has(g.id)).map(g => [g.id, new Set(g.properties.near)]))
for (const [a, b] of ADD) { near.get(a).add(b); near.get(b).add(a) }
for (const c of countries) c.near = [...near.get(c.id)].filter(id => id !== c.id).sort()
fs.writeFileSync(FILE, JSON.stringify(countries, null, 1) + (text.endsWith('\n') ? '\n' : ''))
console.log(`${FILE}: ${countries.reduce((n, c) => n + c.near.length, 0) / 2} land borders`)
