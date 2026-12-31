/**
 * The world map as plain geometry: shapes, hit testing and framing. No DOM here,
 * so tests/map.test.mjs can check every country.
 *
 * Plane units: the world is `width` × `height` units (1000 × 433).
 * A view is { x, y, s }: the plane point at the center of the screen, and pixels per unit.
 */
import { feature, mesh } from 'topojson-client'

const NONE = new Set()
export const PIN_FADE = 26        // a pin disappears once its country is this many pixels across
// screen pixels: dot = squarely on a pin, pin = near one, near = close to a coast, roomy = big enough to hit without doubt
const TOUCH = { dot: 11, pin: 24, near: 17, roomy: 60 }
const MOUSE = { dot: 6, pin: 12, near: 5, roomy: 0 }
const CRAMPED = 44

const flat = ring => { const out = new Float64Array(ring.length * 2); ring.forEach((p, i) => { out[i * 2] = p[0]; out[i * 2 + 1] = p[1] }); return out }
const boxOf = r => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { const x = r[i], y = r[i + 1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y } return [a, b, c, d] }
const areaOf = r => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2) }
const spanOf = b => Math.max(b[2] - b[0], b[3] - b[1])
const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]

export function buildModel(data) {
  const shapeOf = f => {
    const polys = f.geometry.coordinates.map(rings => { const r = rings.map(flat); return { rings: r, box: boxOf(r[0]) } })
    const p = f.properties, playable = !p.name     // only what is not a country brings a name along
    const box = polys.map(q => q.box).reduce(join)
    // a territory is "at" its largest island; countries bring their own spot along
    const main = p.at ? null : polys.reduce((a, q) => (areaOf(q.rings[0]) > areaOf(a.rings[0]) ? q : a)).box
    return {
      id: f.id, playable, name: p.name, of: p.of, part: p.part || null, polys, box, km2: p.km2 || 0,
      at: p.at || [(main[0] + main[2]) / 2, (main[1] + main[3]) / 2],
      frame: p.frame || main, pins: p.pins || null, 
      span: spanOf(p.frame || main),
    }
  }
  const shapes = feature(data.topo, data.topo.objects.land).features.map(shapeOf)
  // Regions such as French Guiana: land of their country that can also stand on its own. Its own copy of that land remembers which is which.
  const parts = feature(data.topo, data.topo.objects.parts).features.map(shapeOf)
  for (const part of parts) for (const q of part.polys) for (const p of shapes.find(s => s.id === part.part).polys) if (p.box.every((v, i) => Math.abs(v - q.box[i]) < 1e-6)) p.part = part.id
  const borders = mesh(data.topo, data.topo.objects.land, (a, b) => a !== b).coordinates.map(l => { const r = flat(l); return { rings: [r], box: boxOf(r) } })
  return {
    width: data.width, height: data.height, grid: data.grid, seas: data.seas, lens: data.lens,
    shapes, parts, borders, byId: new Map([...shapes, ...parts].map(s => [s.id, s])), pinned: shapes.filter(s => s.playable && s.pins), outposts: [...shapes, ...parts].filter(s => !s.playable && s.pins),
  }
}

export function inRing(r, x, y) {
  let c = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const yi = r[i + 1], yj = r[j + 1]
    if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) c = !c
  }
  return c
}
const inPoly = (p, x, y) => { let c = false; for (const r of p.rings) if (inRing(r, x, y)) c = !c; return c }
const boxDist = (b, x, y) => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - y, y - b[3]))
function ringDist(r, x, y, best) {
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j], ay = r[j + 1], bx = r[i] - ax, by = r[i + 1] - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)))
    const d = Math.hypot(ax + bx * t - x, ay + by * t - y)
    if (d < best) best = d
  }
  return best
}

/** The shape whose land is under a plane point, or null for open sea. also: see resolveTap. */
export function shapeAt(model, x, y, also = NONE) {
  let hit = also.size ? model.parts.find(s => also.has(s.id) && boxDist(s.box, x, y) === 0 && s.polys.some(p => inPoly(p, x, y))) || null : null
  if (hit) return hit
  for (const s of model.shapes) {
    if (boxDist(s.box, x, y) > 0) continue
    for (const p of s.polys) if (boxDist(p.box, x, y) === 0 && inPoly(p, x, y) && (!hit || s.km2 < hit.km2)) { hit = s; break }
  }
  return hit
}

/** How far (plane units) a point is from a shape's land; 0 inside, Infinity beyond `max`. */
export function distanceTo(shape, x, y, max, also = NONE) {
  let best = max
  if (boxDist(shape.box, x, y) > max) return Infinity
  for (const p of shape.polys) {
    if (boxDist(p.box, x, y) > best || also.has(p.part)) continue
    if (inPoly(p, x, y)) return 0
    best = ringDist(p.rings[0], x, y, best)
  }
  return best < max ? best : Infinity
}

/**
 * What a tap means. Returns one of
 *   { type: 'pick', id }        a country, without doubt
 *   { type: 'closer' }          several countries under the finger: zoom in instead of guessing
 *   { type: 'land', shape }     a territory, when those are not being asked about
 *   { type: 'sea' }             nothing nearby
 */
/** also: ids of the territories that count as answers this time. only: (id) → is this place in play, when just one continent is. */
export function resolveTap(model, x, y, s, { touch = true, canZoom = true, also = NONE, only = null } = {}) {
  const R = touch ? TOUCH : MOUSE, under = shapeAt(model, x, y, also)
  const pick = c => ({ type: 'pick', id: c.id }), unsure = c => (canZoom ? { type: 'closer' } : pick(c))

  // tiny countries, measured to their pins while those are showing
  const near = [], counts = c => (c.playable || also.has(c.id)) && (!only || only(c.id))
  for (const c of also.size ? [...model.pinned, ...model.outposts] : model.pinned) {
    if (!counts(c)) continue
    if (c.span * s >= PIN_FADE * 2) continue
    const d = Math.min(...c.pins.map(p => Math.hypot(p[0] - x, p[1] - y))) * s
    if (d <= R.pin) near.push({ c, d })
  }
  near.sort((a, b) => a.d - b.d)
  const [pin, second] = near
  if (pin && pin.d <= R.dot) {
    if (second && second.d < Math.max(R.dot * 1.6, pin.d * 2.2)) return unsure(pin.c)
    // the pin covers a neighbor that is barely bigger: look closer before deciding
    return under && under !== pin.c && counts(under) && under.span * s < CRAMPED ? unsure(under) : pick(pin.c)
  }

  if (under && !counts(under)) return { type: 'land', shape: model.parts.find(p => p.part === under.id && p.polys.some(q => inPoly(q, x, y))) || under }
  if (under && Math.min(under.frame[2] - under.frame[0], under.frame[3] - under.frame[1]) * s >= R.roomy) return pick(under)
  for (const c of also.size ? [...model.shapes, ...model.parts] : model.shapes) {
    if (!counts(c) || c === under) continue
    const d = distanceTo(c, x, y, R.near / s, also) * s
    if (d === Infinity) continue
    const same = near.find(n => n.c === c); if (same) same.d = Math.min(same.d, d); else near.push({ c, d })
  }
  near.sort((a, b) => a.d - b.d)
  if (under) return near.some(n => n.c !== under) && under.span * s < R.roomy ? unsure(under) : pick(under)
  if (!near.length) return { type: 'sea' }
  return near.length === 1 || near[1].d > near[0].d * 2.5 + 3 ? pick(near[0].c) : unsure(near[0].c)
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** Keeps the world on screen. `inset` is screen space (px) covered by other things. */
export function limitView(model, v, w, h) {
  const min = minScale(model, w, h), s = clamp(v.s, min, maxScale(w))
  const hw = w / 2 / s, hh = h / 2 / s
  const x = hw * 2 >= model.width ? model.width / 2 : clamp(v.x, hw - 8 / s, model.width - hw + 8 / s)
  const y = hh * 2 >= model.height ? model.height / 2 : clamp(v.y, hh - 8 / s, model.height - hh + 8 / s)
  return { x, y, s }
}
export const minScale = (model, w, h) => Math.min(w / model.width, h / model.height)
export const maxScale = () => 60

/** The view that shows a box with room around it. */
export function viewFor(model, box, w, h, { pad = 0.62, max = 26 } = {}) {
  const bw = Math.max(box[2] - box[0], 1e-3), bh = Math.max(box[3] - box[1], 1e-3)
  const s = Math.min(w * pad / bw, h * pad / bh, max)
  return limitView(model, { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, s }, w, h)
}
/** How far to look around a territory before there is land anyone would recognize (plane units). */
export function roomFor(model, c) {
  return (c.room ||= Math.max(7, Math.min(90, 4 + 1.1 * Math.min(...model.shapes.filter(s => s.playable && s.span > 8 && s.id !== c.part).map(s => distanceTo(s, ...c.at, 90)).map(d => (d === Infinity ? 90 : d))))))
}
/** Framing for a country: close enough to read its outline, wide enough to see its neighbors. */
export function viewForCountry(model, id, w, h) {
  const c = model.byId.get(id)
  const f = c.frame, m = !c.playable ? roomFor(model, c) : c.pins ? 10 : Math.max(7, c.span * 0.45)
  return viewFor(model, [f[0] - m, f[1] - m, f[2] + m, f[3] + m], w, h, { pad: 0.86, max: 15 })
}
export const homeView = (model, w, h) => limitView(model, { x: model.width / 2, y: model.height / 2, s: 0 }, w, h)

// Where to look when only the continent is given away.
export const CONTINENT_BOX = {
  'Africa': [398, 128, 634, 368], 'Europe': [425, 25, 600, 142], 'Asia': [545, 40, 870, 290],
  'North America': [60, 20, 370, 240], 'South America': [225, 205, 400, 425], 'Oceania': [745, 200, 1000, 405],
}
/** Where to start looking when the continent is given away: its part of the map, or the whole world for islands on the far side of the cut. */
export const hintBox = (model, id, continent) => { const b = CONTINENT_BOX[continent], { playable, at: [x, y] } = model.byId.get(id); return playable || (b && x > b[0] && x < b[2] && y > b[1] && y < b[3]) ? continent : null }
