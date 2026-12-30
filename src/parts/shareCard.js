/** The picture that goes with a shared score: 1080 × 1350, drawn on the spot. */
const W = 1080, H = 1350, MID = W / 2
const C = { page: '#0d1c27', panel: '#142a38', line: '#274557', text: '#e9f1f2', dim: '#93abb6', cyan: '#35c6dc', gold: '#ffbf3f', ok: '#3ddc97', no: '#ff6b5e' }
const face = (weight, size) => `${weight} ${size}px "Overpass Variable", system-ui, sans-serif`

export async function drawCard(s, site = location.host) {
  try { await Promise.all([400, 800].map(w => document.fonts.load(face(w, 40)))) } catch { /* the system font will do */ }
  const el = document.createElement('canvas'); el.width = W; el.height = H
  const g = el.getContext('2d')
  /** Writes one line, smaller if it would not fit. Returns its width. */
  const put = (text, x, y, weight, size, color, { align = 'center', max = W - 160 } = {}) => {
    g.font = face(weight, size); const w = g.measureText(text).width; if (w > max) { size *= max / w; g.font = face(weight, size) }
    g.fillStyle = color; g.textAlign = align; g.fillText(text, x, y); return Math.min(w, max)
  }
  g.fillStyle = C.page; g.fillRect(0, 0, W, H)
  // the globe from behind the questions
  g.strokeStyle = 'rgba(53, 198, 220, .16)'; g.lineWidth = 3
  const cy = 690, R = 470, ring = (rx, ry = R) => { g.beginPath(); g.ellipse(MID, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke() }
  ring(R); ring(R * 0.78); ring(R * 0.42)
  for (const t of [-0.78, -0.42, 0, 0.42, 0.78]) { const w = R * Math.sqrt(1 - t * t); g.beginPath(); g.moveTo(MID - w, cy + t * R); g.quadraticCurveTo(MID, cy + t * R * 1.16, MID + w, cy + t * R); g.stroke() }

  g.font = face(800, 58); const geo = g.measureText('Geo').width, all = geo + g.measureText('Quiz').width
  put('Geo', MID - all / 2, 128, 800, 58, C.text, { align: 'left' }); put('Quiz', MID - all / 2 + geo, 128, 800, 58, C.cyan, { align: 'left' })
  put(s.game, MID, 300, 800, 84, C.text); put(s.detail, MID, 364, 500, 42, C.dim)

  // the score, with its unit beside it, centered as one
  let size = 340; const wide = () => { g.font = face(800, size); const a = g.measureText(s.big).width; g.font = face(700, size * 0.34); return [a, s.unit ? g.measureText(s.unit).width + size * 0.05 : 0] }
  while (wide()[0] + wide()[1] > W - 170) size -= 10
  const [a, b] = wide(), x = MID - (a + b) / 2
  put(s.big, x, 740, 800, size, C.gold, { align: 'left', max: W }); if (s.unit) put(s.unit, x + a + size * 0.05, 740, 700, size * 0.34, C.dim, { align: 'left', max: W })
  put(s.line, MID, 836, 650, 50, C.text)

  if (s.marks.length) {
    const n = s.marks.length, gap = 12, w = Math.min(64, (W - 200 - gap * (n - 1)) / n), x0 = MID - (w * n + gap * (n - 1)) / 2
    s.marks.forEach((m, i) => { g.fillStyle = m === 'ok' ? C.ok : C.no; g.beginPath(); g.roundRect(x0 + i * (w + gap), 900, w, 26, 13); g.fill() })
  }
  s.facts.forEach(([name, value], i) => {
    const w = 400, left = MID - w - 12 + i * (w + 24); g.fillStyle = C.panel; g.strokeStyle = C.line; g.lineWidth = 2; g.beginPath(); g.roundRect(left, 990, w, 150, 24); g.fill(); g.stroke()
    put(value, left + w / 2, 1066, 750, 60, C.text, { max: w - 40 }); put(name, left + w / 2, 1112, 450, 32, C.dim, { max: w - 40 })
  })
  put(site, MID, 1268, 600, 38, C.cyan)
  return new Promise(done => el.toBlob(done, 'image/png'))
}
