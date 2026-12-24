/**
 * Fingers, mouse, wheel and keys → a view. One gesture at a time, and a tap is only a tap
 * if it was one finger that stayed put, so panning can never answer a question.
 */
import { limitView } from './model.js'

const SLOP = { touch: 10, mouse: 4, pen: 6 }
const ease = t => 1 - Math.pow(1 - t, 3)

export function createViewport(el, { model, onChange, onTap, onHover, calm }) {
  let w = 1, h = 1, view = { x: 500, y: 216, s: 1 }, raf = 0, alive = true
  const fingers = new Map()
  let moved = false, multi = false, start = null, vel = [0, 0], lastMove = 0, touched = false

  const set = v => { view = limitView(model, v, w, h); onChange(view) }
  const stop = () => { cancelAnimationFrame(raf); raf = 0 }
  const toPlane = (px, py, v = view) => [v.x + (px - w / 2) / v.s, v.y + (py - h / 2) / v.s]
  const zoomAt = (px, py, s) => { const [x, y] = toPlane(px, py), n = limitView(model, { ...view, s }, w, h); set({ x: x - (px - w / 2) / n.s, y: y - (py - h / 2) / n.s, s: n.s }) }

  /** Zooms out over long distances and back in, so the eye can follow. */
  function flyTo(target, ms = 650) {
    stop()
    const to = limitView(model, target, w, h), from = view
    if (calm() || ms <= 0) return set(to)
    const dist = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.s, to.s) / Math.max(w, h)
    const dip = Math.min(1.1, dist * 0.28), t0 = performance.now(), la = Math.log(from.s), lb = Math.log(to.s)
    const step = now => {
      if (!alive) return
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      const s = Math.exp(la + (lb - la) * e - dip * Math.sin(Math.PI * e))
      set({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s })
      raf = t < 1 ? requestAnimationFrame(step) : 0
    }
    raf = requestAnimationFrame(step)
  }
  const zoomBy = (f, px = w / 2, py = h / 2, ms = 260) => {
    const [x, y] = toPlane(px, py), s = limitView(model, { ...view, s: view.s * f }, w, h).s
    flyTo({ x: x - (px - w / 2) / s, y: y - (py - h / 2) / s, s }, ms)
  }

  const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const grip = () => { const p = [...fingers.values()]; return p.length < 2 ? { c: p[0], d: 0 } : { c: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) } }
  const regrip = () => { const g = grip(); start = g.c ? { c: g.c, d: g.d, on: toPlane(...g.c), s: view.s } : null }

  function down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    stop(); touched = true
    if (!fingers.size) { moved = false; multi = false; vel = [0, 0] }
    fingers.set(e.pointerId, at(e))
    if (fingers.size > 1) multi = true
    try { el.setPointerCapture(e.pointerId) } catch { /* the pointer has already gone */ }
    regrip()
  }
  function move(e) {
    const p = at(e)
    if (!fingers.has(e.pointerId)) { if (e.pointerType === 'mouse') onHover?.(...toPlane(...p)); return }
    const prev = fingers.get(e.pointerId); fingers.set(e.pointerId, p)
    if (!moved && !multi) { if (Math.hypot(p[0] - start.c[0], p[1] - start.c[1]) < (SLOP[e.pointerType] || 8)) return; moved = true; onHover?.(null) }
    const now = performance.now(), dt = Math.max(1, now - lastMove); lastMove = now
    if (fingers.size === 1) vel = [vel[0] * 0.6 + (p[0] - prev[0]) / dt * 0.4, vel[1] * 0.6 + (p[1] - prev[1]) / dt * 0.4]
    const g = grip(), s = g.d && start.d ? limitView(model, { ...view, s: start.s * g.d / start.d }, w, h).s : view.s
    set({ x: start.on[0] - (g.c[0] - w / 2) / s, y: start.on[1] - (g.c[1] - h / 2) / s, s })
  }
  function up(e) {
    if (!fingers.has(e.pointerId)) return
    const p = at(e); fingers.delete(e.pointerId)
    if (fingers.size) return regrip()
    start = null
    if (e.type === 'pointercancel') return
    if (!moved && !multi) return onTap?.(...toPlane(...p), e.pointerType !== 'mouse', p)
    if (!multi && performance.now() - lastMove < 60 && Math.hypot(...vel) > 0.15 && !calm()) glide()
  }
  function glide() {
    const from = view, reach = 190, t0 = performance.now()
    const step = now => {
      if (!alive) return
      const t = Math.min(1, (now - t0) / 520), e = ease(t)
      set({ x: from.x - vel[0] * reach * e / from.s, y: from.y - vel[1] * reach * e / from.s, s: from.s })
      raf = t < 1 ? requestAnimationFrame(step) : 0
    }
    raf = requestAnimationFrame(step)
  }
  function wheel(e) {
    e.preventDefault(); stop(); touched = true
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    zoomAt(...at(e), view.s * Math.exp(-Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? 0.012 : 0.0028)))
  }
  const block = e => e.preventDefault()
  const leave = () => { if (!fingers.size) onHover?.(null) }

  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave)
  el.addEventListener('wheel', wheel, { passive: false })
  // Safari: stop the page itself from zooming or selecting when the gesture began on the map
  el.addEventListener('gesturestart', block); el.addEventListener('contextmenu', block)

  return {
    get view() { return view }, get touched() { return touched }, get size() { return [w, h] },
    toPlane, flyTo, zoomBy,
    jump: v => { stop(); set(v) },
    forget: () => { touched = false },
    pan: (dx, dy) => flyTo({ x: view.x + dx * w * 0.25 / view.s, y: view.y + dy * h * 0.25 / view.s, s: view.s }, 180),
    resize(nw, nh) { const k = Math.min(nw, nh) / Math.min(w, h); const first = w === 1; w = nw; h = nh; set(first ? view : { ...view, s: view.s * (Number.isFinite(k) ? k : 1) }) },
    destroy() {
      alive = false; stop()
      for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave], ['wheel', wheel], ['gesturestart', block], ['contextmenu', block]]) el.removeEventListener(n, f)
    },
  }
}
