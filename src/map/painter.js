/** Draws the map model on a canvas. Only draws when asked, and only what is on screen. */
import { PIN_FADE } from './model.js'

const LAND = { Africa: [139, 118, 74], Europe: [96, 116, 156], Asia: [116, 135, 86], 'North America': [156, 107, 88], 'South America': [80, 137, 114], Oceania: [139, 104, 146], West: [139, 118, 74], Midwest: [116, 135, 86], South: [156, 107, 88], Northeast: [96, 116, 156] }
const PLAIN = [84, 104, 116], AWAY = [33, 54, 67]      // AWAY: the rest of the world, when one continent is being played
const STATE = {
  target: [255, 191, 63], selected: [120, 214, 232], correct: [52, 211, 145], wrong: [255, 104, 92],
  done: [58, 148, 116], missed: [168, 84, 80],
  known1: [72, 126, 138], known2: [64, 170, 180], known3: [255, 197, 84], unknown: [74, 97, 111],
}
const LOUD = new Set(['target', 'selected', 'correct', 'wrong'])
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const widest = q => (q.widest ||= Math.max(...q.polys.map(p => Math.max(p.box[2] - p.box[0], p.box[3] - p.box[1]))))
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 97; return h / 97 }

export function createPainter(canvas, model, continentOf, { calm }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const cache = new Map()      // detail level → [shape paths], [border paths]
  const paint = new Map()      // id → { from, to, t0 } color change in progress
  const base = new Map([...model.shapes, ...model.parts].map(s => {
    const c = LAND[continentOf(s.id)]
    return [s.id, c ? mix(c, hash(s.id) > 0.5 ? [255, 255, 255] : [12, 30, 42], 0.03 + 0.11 * Math.abs(hash(s.id) - 0.5) * 2) : PLAIN]
  }))
  let area = null, states = {}, extra = new Set(), labels = [], hover = null, since = 0, w = 1, h = 1, dpr = 1, view = null, raf = 0, dead = false

  // Points closer together than about half a pixel are skipped, so zoomed-out drawing stays cheap.
  function paths(s) {
    const level = Math.ceil(Math.log2(s))
    let hit = cache.get(level)
    if (!hit) { hit = { level, land: new Map(), line: new Map() }; cache.set(level, hit); if (cache.size > 5) cache.delete(cache.keys().next().value) }
    return hit
  }
  function trace(poly, tol, close) {
    const p = new Path2D()
    for (const r of poly.rings) {
      let lx = r[0], ly = r[1]; p.moveTo(lx, ly)
      for (let i = 2; i < r.length - 2; i += 2) if (Math.abs(r[i] - lx) + Math.abs(r[i + 1] - ly) > tol) { lx = r[i]; ly = r[i + 1]; p.lineTo(lx, ly) }
      p.lineTo(r[r.length - 2], r[r.length - 1]); if (close) p.closePath()
    }
    return p
  }
  const pathOf = (store, poly, level, close) => { let p = store.get(poly); if (!p) store.set(poly, p = trace(poly, 0.6 / 2 ** level, close)); return p }

  const away = id => !!area && continentOf(id) !== area, rest = id => (away(id) ? AWAY : base.get(id))
  const goal = id => (states[id] ? STATE[states[id]] : rest(id))
  function colorOf(id, now) {
    const a = paint.get(id); if (!a) return goal(id)
    const t = Math.min(1, (now - a.t0) / a.ms); if (t >= 1) { paint.delete(id); return a.to }
    return mix(a.from, a.to, 1 - (1 - t) ** 3)
  }

  function frame(now) {
    raf = 0
    if (dead || !view || w < 2) return
    const { x, y, s } = view, L = paths(s), k = dpr * s, px = 1 / s
    const left = x - w / 2 / s, top = y - h / 2 / s, right = left + w / s, bottom = top + h / s, m = 8 * px
    const on = b => b[2] > left - m && b[0] < right + m && b[3] > top - m && b[1] < bottom + m
    const plane = () => ctx.setTransform(k, 0, 0, k, (w / 2 - x * s) * dpr, (h / 2 - y * s) * dpr)
    const screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const sx = v => (v - x) * s + w / 2, sy = v => (v - y) * s + h / 2

    screen(); ctx.fillStyle = '#10293a'; ctx.fillRect(0, 0, w, h)
    plane(); ctx.lineJoin = ctx.lineCap = 'round'

    ctx.beginPath()
    for (const g of model.grid) { ctx.moveTo(g[0], g[1]); for (let i = 2; i < g.length; i += 2) ctx.lineTo(g[i], g[i + 1]) }
    ctx.lineWidth = 0.8 * px; ctx.strokeStyle = 'rgba(150,200,220,.10)'; ctx.stroke()

    if (s < 4) {
      screen(); const size = Math.min(22, 7 + s * 7), a = Math.min(1, (4 - s) / 1.5) * (w > 560 || s > 0.7 ? 0.42 : 0)
      if (a > 0) { ctx.font = `italic ${size}px "Libre Caslon Text", Georgia, serif`; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(150,200,220,${a})`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * 0.16}px`
        for (const [t, lx, ly] of model.seas) { const [one, two] = t.split(' '); ctx.fillText(one, sx(lx), sy(ly)); ctx.fillText(two, sx(lx), sy(ly) + size * 1.25) }
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px' }
      plane()
    }

    // regions such as French Guiana are painted as their country, unless they are being shown on their own
    const alone = id => extra.has(id) || LOUD.has(states[id]), shapes = [...model.shapes, ...model.parts.filter(q => alone(q.id))]
    const seen = shapes.filter(q => on(q.box))
    const polys = []
    for (const q of seen) for (const p of q.polys) if (on(p.box) && !(p.part && alone(p.part)) && (p.box[2] - p.box[0] + p.box[3] - p.box[1]) * s > 0.7) polys.push([q, pathOf(L.land, p, L.level, true)])
    // shallow water: two soft bands along every coast
    for (const [wide, tone] of [[Math.min(9, 1.5 + s * 2), 'rgba(94,170,196,.10)'], [Math.min(4, 0.8 + s * 0.9), 'rgba(120,196,216,.14)']]) { ctx.lineWidth = wide * px; ctx.strokeStyle = tone; for (const [, p] of polys) ctx.stroke(p) }
    for (const [q, p] of polys) {
      const c = colorOf(q.id, now)
      ctx.fillStyle = q.playable || extra.has(q.id) ? rgb(hover === q.id && !LOUD.has(states[q.id]) ? mix(c, [255, 255, 255], 0.28) : c) : rgb(away(q.id) ? AWAY : [66, 86, 98])
      ctx.fill(p)
    }
    ctx.lineWidth = Math.min(1.3, 0.45 + s * 0.09) * px; ctx.strokeStyle = 'rgba(9,25,36,.85)'
    for (const b of model.borders) if (on(b.box)) ctx.stroke(pathOf(L.line, b, L.level, false))

    // highlighted countries go on top, with an outline and a mark on every speck of land
    const age = now - since
    for (const q of seen) {
      const st = states[q.id]; if (!LOUD.has(st)) continue
      const c = colorOf(q.id, now); ctx.strokeStyle = rgb(mix(c, [255, 255, 255], 0.55)); ctx.lineWidth = 1.6 * px; ctx.fillStyle = rgb(c)
      const specks = []
      for (const p of q.polys) if (on(p.box) && !(p.part && alone(p.part))) {
        if ((p.box[2] - p.box[0] + p.box[3] - p.box[1]) * s > 6) { const path = pathOf(L.land, p, L.level, true); ctx.fill(path); ctx.stroke(path) }
        else specks.push(p.box)
      }
      for (const b of specks) { ctx.beginPath(); ctx.arc((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 2 * px, 0, 7); ctx.fill() }
    }

    screen()
    for (const q of [...model.pinned, ...model.outposts.filter(q => extra.has(q.id) || LOUD.has(states[q.id]))]) {
      const st = states[q.id], loud = LOUD.has(st), fade = loud ? 1 : away(q.id) && !st ? 0 : Math.max(0, 1 - q.span * s / PIN_FADE)
      if (fade <= 0) continue
      const c = colorOf(q.id, now), hot = loud || hover === q.id
      const main = q.pins[0]
      for (const p of q.pins) {
        const X = sx(p[0]), Y = sy(p[1]); if (X < -20 || Y < -20 || X > w + 20 || Y > h + 20) continue
        const big = p === main, r = loud ? (big ? 5 : 3.2) : hot ? 4 : Math.min(3.1, 1.5 + s * 0.35)
        if (loud && widest(q) * s > 22) continue     // its land is plain to see
        if (hot || s > 1.6) { ctx.beginPath(); ctx.arc(X, Y, r + (loud ? 5 : 3.5), 0, 7); ctx.lineWidth = loud ? 2 : 1; ctx.strokeStyle = rgb(mix(c, [255, 255, 255], loud ? 0.35 : 0.5), fade * (loud ? 1 : big ? 0.6 : 0.3)); ctx.stroke() }
        ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fillStyle = rgb(mix(c, [255, 255, 255], loud ? 0.1 : 0.3), fade); ctx.fill()
        ctx.lineWidth = 1; ctx.strokeStyle = `rgba(9,25,36,${0.7 * fade})`; ctx.stroke()
      }
    }

    // a couple of rings to lead the eye, then stillness
    let busy = paint.size > 0
    for (const q of shapes) {
      const st = states[q.id]; if (st !== 'target' && st !== 'correct') continue
      const T = st === 'target' ? 1900 : 650; if (calm() || age >= T) continue
      busy = true
      const t = (age % 950) / (st === 'target' ? 950 : 650), R = Math.min(46, Math.max(12, q.span * s * 0.35))
      ctx.beginPath(); ctx.arc(sx(q.at[0]), sy(q.at[1]), R * (0.5 + t * 1.5), 0, 7); ctx.lineWidth = 2.5 * (1 - t) + 0.5; ctx.strokeStyle = rgb(STATE[st], 0.8 * (1 - t)); ctx.stroke()
    }

    for (const l of labels) {
      const q = model.byId.get(l.id); if (!q) continue
      const ax = sx(q.at[0]), ay = sy(q.at[1]); if (ax < -10 || ay < -10 || ax > w + 10 || ay > h + 10) continue   // off screen: no name stuck to the edge
      ctx.font = '700 15px "Overpass Variable", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      const tw = ctx.measureText(l.text).width / 2 + 10, tiny = q.span * s < 46
      const X = Math.max(tw, Math.min(w - tw, ax)), Y = Math.max(18, Math.min(h - 18, ay + (tiny ? (l.below ? 26 : -24) : 0)))
      ctx.fillStyle = 'rgba(9,25,36,.88)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X - tw, Y - 13, tw * 2, 26, 6) : ctx.rect(X - tw, Y - 13, tw * 2, 26); ctx.fill()
      ctx.fillStyle = rgb(mix(STATE[l.tone] || [255, 255, 255], [255, 255, 255], 0.3)); ctx.fillText(l.text, X, Y + 1.5); ctx.textBaseline = 'alphabetic'
    }
    if (busy) ask()
  }
  const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(frame) }

  return {
    ask,
    setView(v) { view = v; ask() },
    setHover(id) { if (id !== hover) { hover = id; ask() } },
    setStates(next) {
      const now = performance.now(), ids = new Set([...Object.keys(states), ...Object.keys(next)])
      let news = false
      for (const id of ids) if (states[id] !== next[id] && base.has(id)) {
        const from = colorOf(id, now); news = news || LOUD.has(next[id])
        paint.set(id, { from, to: next[id] ? STATE[next[id]] : rest(id), t0: now, ms: calm() ? 1 : LOUD.has(next[id]) ? 180 : 320 })
      }
      states = next; if (news) since = now; ask()
    },
    /** One continent in color and the rest of the world dark, or null for all of it. */
    setArea(a) { if (a !== area) { area = a; paint.clear(); ask() } },
    /** Territories to draw like countries, in color and with their pins. */
    setExtra(ids) { extra = ids; ask() },
    setLabels(l) { labels = l; ask() },
    resize(nw, nh) { w = nw; h = nh; dpr = Math.min(window.devicePixelRatio || 1, 2.5); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (raf) cancelAnimationFrame(raf); frame(performance.now()) },
    destroy() { dead = true; cancelAnimationFrame(raf); cache.clear() },
  }
}
