import { useMemo, useState } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { modeById } from '../game/modes.js'
import { TERRITORIES, TERRITORY_IDS } from '../game/territories.js'
import { getAtlas, knowledge } from '../lib/progress.js'
import { setSettings, useSettings } from '../lib/settings.js'
import { formatPop } from '../utils/quiz.js'
import Flag from '../parts/Flag.jsx'
import { Close, Out } from '../parts/Icons.jsx'
import { wikiUrl } from '../game/wiki.js'

const NONE = new Set()
/** Your map, full screen: tap any country to read about it, or a territory when those are switched on. Nothing here is scored. */
export default function Atlas({ data, model, at, onExit }) {
  const [id, setId] = useState(() => (data.byId.has(at) ? at : null)), [atlas] = useState(getAtlas), [move, setMove] = useState(id ? 1 : 0)
  const { mapTerr } = useSettings()
  const states = useMemo(() => ({ ...Object.fromEntries([...data.countries, ...(mapTerr ? TERRITORIES : [])].map(c => [c.id, ['unknown', 'known1', 'known2', 'known3'][knowledge(atlas[c.id])]])), ...(id ? { [id]: 'selected' } : {}) }), [id, atlas, data, mapTerr])
  const c = id && data.placeById.get(id), t = TERRITORY_IDS.has(id) ? c : null, labels = useMemo(() => (c ? [{ id, text: c.name, tone: 'selected' }] : []), [c, id])
  const near = [...(c?.near || [])].sort((a, b) => data.byId.get(a).name.localeCompare(data.byId.get(b).name))
  const go = to => { setId(to); setMove(m => m + 1) }
  return (
    <div className="play atlas">
      <header className="play-top"><button type="button" className="icon-btn" onClick={onExit} aria-label="Close the map"><Close /></button><div className="play-mid"><h1>Your map</h1></div>
        <ul className="legend" aria-label="Colors"><li>Right in</li><li className="k1">1</li><li className="k2">2</li><li className="k3">3+ games</li></ul></header>
      <main className="play-stage"><WorldMap model={model} continentOf={i => data.placeById.get(i)?.continent} states={states} also={mapTerr ? TERRITORY_IDS : NONE} labels={labels} focus={{ key: move, country: move ? id : null }} onPick={setId}>
        <button type="button" className={`map-switch${mapTerr ? ' on' : ''}`} aria-pressed={mapTerr} onClick={() => { if (t) setId(null); setSettings({ mapTerr: !mapTerr }) }}>Territories</button>{c && model.lens[id] && <Lens model={model} id={id} tone="selected" />}</WorldMap></main>
      <section className="play-side atlas-card" aria-live="polite">
        {!c ? <p className="dim">Tap a country{mapTerr && ' or territory'} to read about it.</p> : (
          <>
            <div className="ac-head">{id !== 'EH' && <Flag id={id} size="sm" />}<div><h2>{c.name}</h2><p>{t ? <>{t.capital && `Capital: ${t.capital}. `}{t.un ? 'On the UN list of non-self-governing territories.' : t.part ? `Part of ${data.byId.get(t.part).name}.` : 'Territory.'}</> : <>Capital: {c.capital}. {formatPop(c.population)} people.</>}</p></div></div>
            <p>{c.fact}</p>
            <a className="link wiki" href={wikiUrl(c)} target="_blank" rel="noreferrer">Read about {c.name} on Wikipedia<Out /></a>
            {!t && <p className="dim">{near.length ? <>Borders {near.map((i, k) => <span key={i}>{k > 0 && ', '}<button type="button" className="link" onClick={() => go(i)}>{data.byId.get(i).name}</button></span>)}.</> : 'No land borders.'}</p>}
            <p className="dim">{atlas[id]?.length ? `Right in ${atlas[id].map(m => modeById[m]?.name).filter(Boolean).join(', ')}.` : 'Not right yet in any game.'}</p>
          </>
        )}
      </section>
    </div>
  )
}
