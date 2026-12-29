/** The little picture on each game's card, drawn from the game's own map, flags and symbols. */
import { flagUrl } from './flagUrl.js'
import { roomFor } from '../map/model.js'
const cache = new Map()
function shapes(model, box, lit) {
  const key = box.join() + lit; if (cache.has(key)) return cache.get(key)
  if (cache.size > 12) cache.delete(cache.keys().next().value)
  const out = [], tol = (box[2] - box[0]) / 260
  for (const s of [...model.shapes, ...model.parts.filter(s => s.id === lit)]) for (const p of s.polys) {
    const b = p.box; if (b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3] || (b[2] - b[0] < tol * 3 && s.id !== lit)) continue
    const r = p.rings[0]; let d = '', lx = 1e9, ly = 1e9
    for (let i = 0; i < r.length; i += 2) if (Math.abs(r[i] - lx) + Math.abs(r[i + 1] - ly) > tol) { lx = r[i]; ly = r[i + 1]; d += `${d ? 'L' : 'M'}${lx.toFixed(1)} ${ly.toFixed(1)}` }
    out.push(<path key={out.length} d={d + 'Z'} className={s.id === lit ? 'v-lit' : 'v-land'} />)
  }
  cache.set(key, out); return out
}
const Piece = ({ model, box, lit, children }) => (
  <svg viewBox={`${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}`} preserveAspectRatio="xMidYMid slice" className="v-map" style={{ strokeWidth: (box[2] - box[0]) / 170 }}>{model && shapes(model, box, lit)}{children}</svg>
)
/** Where a country is, among its neighbors. Shown once a question has been answered. */
export function Locator({ model, id }) {
  const c = model?.byId.get(id); if (!c) return null
  const [x0, y0, x1, y1] = c.frame, r = c.playable ? Math.max(9, Math.max(x1 - x0, y1 - y0) * 0.95) : roomFor(model, c) * 1.5, x = (x0 + x1) / 2, y = (y0 + y1) / 2
  return <span className="locator" aria-hidden="true"><Piece model={model} box={[x - r, y - r, x + r, y + r]} lit={id}>{c.span < r * 0.14 && <circle cx={c.at[0]} cy={c.at[1]} r={r * 0.13} className="v-ring" style={{ strokeWidth: r / 18 }} />}</Piece></span>
}
export default function Vignette({ mode, model }) {
  switch (mode) {
    case 'map': return <Piece model={model} box={[478, 92, 534, 126]} lit="IT" />
    case 'find': return <Piece model={model} box={[728, 222, 868, 307]} lit=""><g className="v-aim"><circle cx="766" cy="256" r="11" /><path d="M766 239v10M766 263v10M749 256h10M773 256h10" /></g></Piece>
    case 'capital': return <div className="v-capital"><span><i />Nairobi</span><span><i />Lima</span><span><i />Oslo</span></div>
    case 'flag': return <div className="v-flags">{['JM', 'BT', 'SE'].map(f => <img key={f} src={flagUrl(f)} alt="" />)}</div>
    case 'population': return <div className="v-people"><i style={{ height: '34%' }} /><i style={{ height: '88%' }} /></div>
    case 'identify': return <div className="v-sign"><b>Ulaanbaatar</b><small>Country?</small></div>
    case 'borders': return <Piece model={model} box={[250, 285, 334, 335]} lit="BO" />
    case 'territory': return <Piece model={model} box={[903, 310, 940, 331]} lit="~New Caledonia" />
    case 'landmark': return <svg viewBox="0 0 120 64" className="v-place" preserveAspectRatio="xMidYMax meet"><circle cx="92" cy="18" r="8" /><path d="M8 58h104M22 58V34h76v24M18 34h84L60 14zM32 58V38M46 58V38M60 58V38M74 58V38M88 58V38" /></svg>
    default: return <div className="v-ask"><b>?</b><span>A</span><span>B</span><span>C</span><span>D</span></div>
  }
}
