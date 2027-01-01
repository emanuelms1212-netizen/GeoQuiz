import { useMemo } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { isState, STATES } from '../game/states.js'

/** A place lights up and the camera goes there. Name it, or its capital. `model` is the map of the USA when it is a state. */
export default function MapQuiz({ q, told, given, right, model, data, n, area }) {
  const id = q.place || q.country, usa = isState(id), capital = q.kind === 'capital'
  // the place someone's wrong answer belongs to
  const wrongId = useMemo(() => {
    if (!told || right || !given) return null
    if (!usa && !capital) return data.placeByName.get(given)?.id
    return (usa ? STATES : [...data.placeByName.values()]).find(p => (capital ? p.capital : p.name) === given)?.id
  }, [told, right, given, usa, capital, data])
  const states = useMemo(() => {
    if (!told) return { [id]: 'target' }
    return wrongId ? { [id]: 'correct', [wrongId]: 'wrong' } : { [id]: right ? 'correct' : 'target' }
  }, [id, told, right, wrongId])
  const labels = useMemo(() => {
    const name = i => { const p = data.placeById.get(i); return capital ? `${p.capital}, ${p.name}` : p.name }
    return told ? [{ id, text: name(id), tone: right || wrongId ? 'correct' : 'target' }, ...(wrongId ? [{ id: wrongId, text: name(wrongId), tone: 'wrong', below: true }] : [])] : []
  }, [told, id, right, wrongId, capital, data])
  const focus = useMemo(() => ({ key: n, country: id, ms: 900 }), [n, id])
  return (
    <WorldMap model={model} continentOf={i => { const p = data.placeById.get(i); return p?.continent || p?.region }} states={states} labels={labels} focus={focus} area={usa ? null : area} whole={usa ? 'the whole map' : undefined}
      describe={`${usa ? 'Map of the United States with one state' : 'World map with one country'} highlighted. Arrow keys move, plus and minus zoom.`}>
      {(usa || capital) && <div className="plate is-ask" key={n}><b>{capital ? `What is the capital of this ${usa ? 'state' : q.territory ? 'territory' : 'country'}?` : 'Which state is this?'}</b></div>}
      {model.lens[id] && <Lens key={id} model={model} id={id} tone={told ? (right ? 'correct' : 'target') : 'target'} />}
    </WorldMap>
  )
}
