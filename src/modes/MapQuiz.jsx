import { useMemo } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'

/** A country lights up; the camera goes there. Name it. */
export default function MapQuiz({ q, told, given, right, model, data, n, area }) {
  const wrongId = told && !right ? data.placeByName.get(given)?.id : null
  const states = useMemo(() => {
    if (!told) return { [q.country]: 'target' }
    return wrongId ? { [q.country]: 'correct', [wrongId]: 'wrong' } : { [q.country]: right ? 'correct' : 'target' }
  }, [q.country, told, right, wrongId])
  const labels = useMemo(() => (told ? [{ id: q.country, text: data.placeById.get(q.country).name, tone: right || wrongId ? 'correct' : 'target' }, ...(wrongId ? [{ id: wrongId, text: data.placeById.get(wrongId).name, tone: 'wrong', below: true }] : [])] : []), [told, q.country, right, wrongId, data])
  const focus = useMemo(() => ({ key: n, country: q.country, ms: 900 }), [n, q.country])
  return (
    <WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} labels={labels} focus={focus} area={area} describe="World map with one country highlighted. Arrow keys move, plus and minus zoom.">
      {model.lens[q.country] && <Lens key={q.country} model={model} id={q.country} tone={told ? (right ? 'correct' : 'target') : 'target'} />}
    </WorldMap>
  )
}
