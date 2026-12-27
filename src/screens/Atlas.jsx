import { useMemo, useState } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { modeById } from '../game/modes.js'
import { getAtlas, knowledge } from '../lib/progress.js'
import { formatPop } from '../utils/quiz.js'
import Flag from '../parts/Flag.jsx'
import { Close } from '../parts/Icons.jsx'

/** Your map, full screen: tap any country to read about it. Nothing here is scored. */
export default function Atlas({ data, model, onExit }) {
  const [id, setId] = useState(null), [atlas] = useState(getAtlas), [move, setMove] = useState(0)
  const states = useMemo(() => ({ ...Object.fromEntries(data.countries.map(c => [c.id, ['unknown', 'known1', 'known2', 'known3'][knowledge(atlas[c.id])]])), ...(id ? { [id]: 'selected' } : {}) }), [id, atlas, data])
  const c = id && data.byId.get(id), labels = useMemo(() => (c ? [{ id, text: c.name, tone: 'selected' }] : []), [c, id])
  const near = [...(c?.near || [])].sort((a, b) => data.byId.get(a).name.localeCompare(data.byId.get(b).name))
  const go = to => { setId(to); setMove(m => m + 1) }
  return (
    <div className="play atlas">
      <header className="play-top"><button type="button" className="icon-btn" onClick={onExit} aria-label="Close the map"><Close /></button><div className="play-mid"><h1>Your map</h1></div>
        <ul className="legend" aria-label="Colors"><li>Right in</li><li className="k1">1</li><li className="k2">2</li><li className="k3">3+ games</li></ul></header>
      <main className="play-stage"><WorldMap model={model} continentOf={i => data.byId.get(i)?.continent} states={states} labels={labels} focus={{ key: move, country: move ? id : null }} onPick={setId}>{c && model.lens[id] && <Lens model={model} id={id} tone="selected" />}</WorldMap></main>
      <section className="play-side atlas-card" aria-live="polite">
        {!c ? <p className="dim">Tap a country to read about it.</p> : (
          <>
            <div className="ac-head"><Flag id={id} size="sm" /><div><h2>{c.name}</h2><p>Capital: {c.capital}. {formatPop(c.population)} people.</p></div></div>
            <p>{c.fact}</p>
            <p className="dim">{near.length ? <>Borders {near.map((i, k) => <span key={i}>{k > 0 && ', '}<button type="button" className="link" onClick={() => go(i)}>{data.byId.get(i).name}</button></span>)}.</> : 'No land borders.'}</p>
            <p className="dim">{atlas[id]?.length ? `Right in ${atlas[id].map(m => modeById[m]?.name).filter(Boolean).join(', ')}.` : 'Not right yet in any game.'}</p>
          </>
        )}
      </section>
    </div>
  )
}
