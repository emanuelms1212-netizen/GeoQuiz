import { useMemo } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { countryMeant } from '../game/questions.js'

/** A country lights up with its name; name one of its neighbors. Afterwards all of them light up. */
export default function BordersQuiz({ q, told, given, right, model, data, n, area }) {
  const meant = told ? countryMeant(q, given, data)?.id : null, shown = told ? (right ? meant : data.byName.get(q.answer).id) : null
  const wrong = told && !right && meant && meant !== q.country && !q.any.includes(meant) ? meant : null
  const states = useMemo(() => (told ? { ...Object.fromEntries(q.any.map(i => [i, 'done'])), [q.country]: 'target', [shown]: 'correct', ...(wrong ? { [wrong]: 'wrong' } : {}) } : { [q.country]: 'target' }), [q, told, shown, wrong])
  const labels = useMemo(() => (told ? [{ id: shown, text: data.byId.get(shown).name, tone: 'correct' }, ...(wrong ? [{ id: wrong, text: data.byId.get(wrong).name, tone: 'wrong', below: true }] : [])] : []), [told, shown, wrong, data])
  const focus = useMemo(() => ({ key: n, country: q.country, ms: 900 }), [n, q.country])
  return (
    <WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} labels={labels} focus={focus} area={area} describe={`Map with ${q.name} highlighted. Arrow keys move, plus and minus zoom.`}>
      <div className="plate" key={n}><small>Which country borders</small><b>{q.name}</b></div>
      {model.lens[q.country] && <Lens key={q.country} model={model} id={q.country} />}
    </WorldMap>
  )
}
