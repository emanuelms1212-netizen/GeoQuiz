/** Plane geometry shared by the scripts that build the maps. A polygon is a list of rings, a ring a list of [x, y]. */
export const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a / 2) }
export const bbox = polys => { let b = [1e9, 1e9, -1e9, -1e9]; for (const p of polys) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b }
export const gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]))
const inside = (poly, x, y) => { let c = false; for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }
const edgeDist = (poly, x, y) => { let d = Infinity; for (const r of poly) for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], bx = r[i][0] - ax, by = r[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(ax + bx * t - x, ay + by * t - y)) } return d }
/** The point deepest inside a polygon: a safe place for a pin, a label or a test tap. */
export function pole(poly) {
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
