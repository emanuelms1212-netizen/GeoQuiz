// Draws the app icons from the game's own map. Run by hand: node scripts/build-icons.mjs
import fs from 'node:fs'
import { chromium } from 'playwright'
import { buildModel } from '../src/map/model.js'
const model = buildModel(JSON.parse(fs.readFileSync('public/data/map.json')))
const box = [452, 78, 592, 218]   // Europe and North Africa, Italy lit
let land = ''
for (const s of model.shapes) for (const p of s.polys) {
  if (p.box[2] < box[0] || p.box[0] > box[2] || p.box[3] < box[1] || p.box[1] > box[3] || p.box[2] - p.box[0] < 0.7) continue
  const r = p.rings[0]; let d = 'M', lx = 1e9, ly = 1e9
  for (let i = 0; i < r.length; i += 2) if (Math.hypot(r[i] - lx, r[i + 1] - ly) > 0.2) { lx = r[i]; ly = r[i + 1]; d += `${lx.toFixed(1)} ${ly.toFixed(1)} ` }
  land += `<path d="${d}Z" fill="${s.id === 'IT' ? '#ffbf3f' : '#4d7383'}" stroke="#10293a" stroke-width=".6"/>`
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box[0]} ${box[1]} 140 140" width="100%" height="100%"><rect x="400" y="0" width="300" height="300" fill="#10293a"/>${land}</svg>`
const b = await chromium.launch({ channel: 'chrome' }); fs.mkdirSync('public/icons', { recursive: true })
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['maskable-512', 512], ['apple-touch-icon', 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } }), round = name.startsWith('icon') ? size * 0.22 : 0
  await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;overflow:hidden;border-radius:${round}px">${svg}</div>`)
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: true }); await p.close()
}
await b.close()
