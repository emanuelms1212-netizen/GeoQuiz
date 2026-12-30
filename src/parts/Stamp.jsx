/** The achievements: postage stamps, each with its own picture, postmarked on the day you earned them. */
import { CONTINENT_BOX } from '../map/model.js'

const W = 120, H = 152, HOLE = 3.1
/** The outline with its row of torn holes. */
const EDGE = (() => {
  const row = (n, at) => Array.from({ length: n }, (_, i) => at(i)).join('')
  const nx = 10, ny = 13, sx = W / nx, sy = H / ny, c = `a${HOLE} ${HOLE} 0 0 0 `
  return `M0 0${row(nx, i => `H${(sx * (i + 0.5) - HOLE).toFixed(2)}${c}${HOLE * 2} 0`)}H${W}${row(ny, i => `V${(sy * (i + 0.5) - HOLE).toFixed(2)}${c}0 ${HOLE * 2}`)}V${H}${row(nx, i => `H${(W - sx * (i + 0.5) + HOLE).toFixed(2)}${c}${-HOLE * 2} 0`)}H0${row(ny, i => `V${(H - sy * (i + 0.5) + HOLE).toFixed(2)}${c}0 ${-HOLE * 2}`)}Z`
})()

const TEAL = '#0f6c7a', NAVY = '#27488c', CORAL = '#c4513f', GREEN = '#1c7657', PLUM = '#75457f', OCHRE = '#b0721a'
const HUE = { first: NAVY, perfect: CORAL, swift: GREEN, rush20: PLUM, one15: TEAL, summit: NAVY, modes: OCHRE, run10: TEAL, run25: GREEN, run50: NAVY, days3: CORAL, days7: TEAL, days30: PLUM, learn10: OCHRE, long: GREEN, half: PLUM, world: NAVY, 'c-Africa': OCHRE, 'c-Asia': CORAL, 'c-Europe': NAVY, 'c-North America': GREEN, 'c-South America': TEAL, 'c-Oceania': PLUM }
const MARK = { first: 'GO', perfect: '10/10', swift: '30 s', rush20: '20', one15: '15', summit: '8/10', modes: 'ALL', run10: '×10', run25: '×25', run50: '×50', days3: '3', days7: '7', days30: '30', learn10: '10', long: '1000', half: '99', world: '197' }

// classes: a = light, b = light but further away, g = gold, l = a line, lg = a gold line
const star = (cx, cy, R, r, n) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, d = i % 2 ? r : R; return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}` }).join(' ')
const sun = (cx, cy, r, from = 0, to = 12) => Array.from({ length: to - from }, (_, k) => { const a = Math.PI * 2 * (k + from) / 12, c = Math.cos(a), s = Math.sin(a); return <path key={k} className="lg" d={`M${cx + c * (r + 5)} ${cy + s * (r + 5)}L${cx + c * (r + 12)} ${cy + s * (r + 12)}`} /> })
const Globe = ({ r = 36 }) => <><circle className="l" cx="50" cy="50" r={r} /><path className="l" d={`M50 ${50 - r}v${r * 2}M${50 - r} 50h${r * 2}M${50 - r * 0.86} ${50 - r / 2}h${r * 1.72}M${50 - r * 0.86} ${50 + r / 2}h${r * 1.72}`} /><ellipse className="l" cx="50" cy="50" rx={r * 0.5} ry={r} /></>
const Waves = ({ y }) => <path className="l" d={`M4 ${y}q7.700-7 15.300 0t15.300 0 15.300 0 15.300 0 15.300 0 15.300 0M4 ${y + 11}q7.700-7 15.300 0t15.300 0 15.300 0 15.300 0 15.300 0 15.300 0`} />
const ART = {
  first: <><path className="lg dash" d="M8 86C22 88 34 80 42 64" /><path className="a" d="M12 48L90 14 60 82 46 58z" /><path className="b" d="M90 14L46 58 48 78 57 72z" /></>,
  perfect: <><circle className="l" cx="50" cy="50" r="38" /><polygon className="b" points={star(50, 50, 30, 9, 8)} /><polygon className="a" points={star(50, 50, 42, 11, 4)} /><path className="g" d="M50 8L58 42 50 50 42 42z" /></>,
  swift: <><path className="l" d="M2 38h16M-2 52h16M2 66h16" /><rect className="a" x="51" y="8" width="14" height="10" rx="2" /><circle className="a" cx="58" cy="54" r="33" /><circle className="hole" cx="58" cy="54" r="26" /><path className="g" d="M58 54V28a26 26 0 0123 38z" /><circle className="a" cx="58" cy="54" r="4" /></>,
  rush20: <><path className="b" d="M20 40a16 16 0 0116-22 20 20 0 0137 4 15 15 0 0110 28z" /><path className="g" d="M56 34L30 68h16l-8 26 32-38H53z" /></>,
  one15: <><path className="l" d="M2 78q48 10 96 0" /><path className="lg" d="M14 54L86 46" /><circle className="g" cx="14" cy="54" r="4" /><circle className="g" cx="86" cy="46" r="4" /><path className="a" d="M50 81S22 63 22 42a15 15 0 0128-8 15 15 0 0128 8c0 21-28 39-28 39z" /></>,
  summit: <><circle className="g" cx="22" cy="26" r="9" /><path className="b" d="M46 92L74 42l28 50z" /><path className="a" d="M-2 92L42 26l44 66z" /><path className="hole" d="M29 46l7 5 6-6 7 6 6-5L42 26z" /><path className="l" d="M42 26V6" /><path className="g" d="M42 6l17 6-17 6z" /></>,
  modes: <><Globe r={23} />{Array.from({ length: 10 }, (_, i) => { const a = Math.PI * i / 5 - Math.PI / 2; return <circle key={i} className={i % 2 ? 'a' : 'g'} cx={50 + 39 * Math.cos(a)} cy={50 + 39 * Math.sin(a)} r="6.500" /> })}</>,
  run10: <><path className="a" d="M50 10v54H20z" /><path className="g" d="M55 22v42h24z" /><path className="a" d="M16 69h70l-10 13H27z" /><Waves y={90} /></>,
  run25: <><path className="wind" d="M6 40h52a13 13 0 10-13-13" /><path className="wind g2" d="M14 54h62a13 13 0 11-13 13" /><path className="wind" d="M6 68h30a11 11 0 11-11 11" /></>,
  run50: <><path className="l" d="M2 66l30-12M0 82l38-15M12 90l32-13" /><path className="a" d="M30 60L82 24q12-6 12 1-1 5-8 10L40 72z" /><path className="g" d="M58 40L34 22l-8 3 20 25zM68 50l2 32 8-5 4-37z" /><path className="b" d="M34 58l-14-4-5 4 15 12z" /></>,
  days3: <><circle className="g" cx="50" cy="56" r="19" />{sun(50, 56, 19, 6, 13)}<path className="field" d="M0 58h100v44H0z" /><path className="a" d="M4 58h92v4H4z" /><Waves y={76} /></>,
  days7: <><circle className="l3" cx="50" cy="18" r="8" /><path className="a" d="M46 26h8v58h-8z" /><path className="a" d="M32 34h36v7H32z" /><path className="l3" d="M18 58c2 18 16 27 32 27s30-9 32-27" /><path className="g" d="M9 66l8-17 13 14zM91 66l-8-17-13 14z" /></>,
  days30: <><path className="glow" d="M44 27L-6 10v32zM56 27l50-17v32z" /><path className="a" d="M40 38h20l7 50H33z" /><path className="field" d="M38.500 50h23l1.400 11H37zM35.500 72h29l1.400 10H34z" /><path className="g" d="M42 20h16v14H42z" /><path className="a" d="M40 20L50 9l10 11zM37 34h26v5H37z" /><path className="b" d="M8 98q10-12 42-12t42 12z" /></>,
  learn10: <><path className="g" d="M60 66l7-7 27 27-7 7z" /><circle className="a" cx="42" cy="42" r="32" /><circle className="hole" cx="42" cy="42" r="25" /><path className="lg" d="M31 43l8 8 15-17" style={{ strokeWidth: 5 }} /></>,
  long: <><circle className="g" cx="72" cy="22" r="10" /><path className="b" d="M-2 48q28-20 54-4t50-2v58H-2z" /><path className="a" d="M56 45c-26 8 16 16-8 26S14 86 8 101h52c0-12 22-18 18-30S46 54 60 45z" /><path className="roadline" d="M58 47c-14 8 20 14 2 25S36 86 34 100" /></>,
  half: <><path className="g" d="M50 14a36 36 0 010 72z" /><Globe /></>,
  world: <><circle className="glow" cx="50" cy="48" r="34" /><Globe r={27} /><path className="lg" d="M14 34c-6 26 8 46 30 54M86 34c6 26-8 46-30 54" />{[0, 1, 2, 3].map(i => <g key={i} className="g">{[[12 + i * i * 1.800, 42 + i * 13, -20 - i * 18], [88 - i * i * 1.800, 42 + i * 13, 20 + i * 18]].map(([x, y, t], k) => <ellipse key={k} cx={x} cy={y} rx="3.600" ry="7.500" transform={`rotate(${t} ${x} ${y})`} />)}</g>)}</>,
}

const paths = new Map()
/** A continent's own outline, from the game's map. */
function land(model, data, continent) {
  if (paths.has(continent)) return paths.get(continent)
  const [x0, y0, x1, y1] = CONTINENT_BOX[continent], tol = Math.max(x1 - x0, y1 - y0) / 130; let d = ''
  for (const s of model.shapes) {
    if (data.placeById.get(s.id)?.continent !== continent) continue
    for (const p of s.polys) {
      const b = p.box; if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1 || Math.max(b[2] - b[0], b[3] - b[1]) < tol) continue
      const r = p.rings[0]; let lx = 1e9, ly = 1e9, first = true
      for (let i = 0; i < r.length; i += 2) if (Math.abs(r[i] - lx) + Math.abs(r[i + 1] - ly) > tol) { lx = r[i]; ly = r[i + 1]; d += `${first ? 'M' : 'L'}${lx.toFixed(1)} ${ly.toFixed(1)}`; first = false }
      d += 'Z'
    }
  }
  const out = { d, box: `${x0} ${y0} ${x1 - x0} ${y1 - y0}`, line: tol }
  paths.set(continent, out); return out
}
function Picture({ stamp, model, data }) {
  if (!stamp.continent) return <svg x="13" y="30" width="94" height="94" viewBox="0 0 100 100">{ART[stamp.id]}</svg>
  if (!model) return null
  const { d, box, line } = land(model, data, stamp.continent)
  return <svg x="13" y="30" width="94" height="96" viewBox={box}><path className="land" d={d} style={{ strokeWidth: line }} /></svg>
}
const day = at => { const d = new Date(at); return [d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(), d.getFullYear()] }

/** at: when it was earned. progress: how far along it is, for one that is not. */
export default function Stamp({ stamp, at, progress, fresh, model, data }) {
  const earned = !!at, [date, year] = earned ? day(at) : [], { have, need, best } = progress || {}
  return (
    <div className={`stamp${earned ? '' : ' is-blank'}${fresh ? ' is-fresh' : ''}`} data-stamp={stamp.id}>
      <svg className="stamp-pic" viewBox={`0 0 ${W} ${H}`} style={{ '--hue': HUE[stamp.id] }} aria-hidden="true">
        <path className="paper" d={EDGE} />
        <rect className="field" x="9" y="9" width={W - 18} height={H - 18} rx="1.500" />
        <Picture stamp={stamp} model={model} data={data} />
        <text className="mark" x="15" y="25">{MARK[stamp.id]}</text>
        <text className="made" x={W / 2} y={H - 14}>GEOQUIZ</text>
        {earned && <g transform="rotate(-16 88 116)"><g className="postmark"><circle cx="88" cy="116" r="21" /><circle cx="88" cy="116" r="17.500" /><path d="M66 108q-7-4-14 0t-14 0-14 0M66 116q-7-4-14 0t-14 0-14 0M66 124q-7-4-14 0t-14 0-14 0" /><text x="88" y="115">{date}</text><text x="88" y="124">{year}</text></g></g>}
      </svg>
      <strong>{stamp.name}</strong><small>{stamp.text}</small>
      {earned ? <span className="sr">Earned {date} {year}</span>
        : need > 0 ? <span className="stamp-bar"><i><u style={{ width: `${have / need * 100}%` }} /></i>{have.toLocaleString('en-US')} of {need.toLocaleString('en-US')}</span>
          : best ? <span className="stamp-bar">Best so far {(best / 1000).toFixed(1)} s</span> : null}
    </div>
  )
}
