import { useEffect, useMemo, useRef, useState } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { hintBox } from '../map/model.js'
import { territoriesIn, TERRITORY_IDS } from '../game/territories.js'

const NONE = new Set()

/** You get a name; tap it. Easy opens on the right continent. Unclear taps zoom in and never count. */
export default function FindQuiz({ q, told, given, right, model, data, n, difficulty, history, places, terr, onAnswer }) {
  // when territories take part they look and answer like countries, whether or not this question is about one
  const also = useMemo(() => (places && places !== 'countries' ? new Set(territoriesIn(terr).map(t => t.id)) : q.territory ? TERRITORY_IDS : NONE), [places, terr, q.territory])
  const [hint, setHint] = useState(null), timer = useRef(0)
  const say = t => { clearTimeout(timer.current); setHint(t); timer.current = setTimeout(() => setHint(null), 2200) }
  useEffect(() => { setHint(null); return () => clearTimeout(timer.current) }, [n])
  const states = useMemo(() => {
    const s = {}
    for (const h of history) s[h.id] = h.right ? 'done' : 'missed'
    if (told) { if (given && given !== q.country) s[given] = 'wrong'; s[q.country] = 'correct' }
    return s
  }, [history, told, given, q.country])
  const labels = useMemo(() => (told ? [{ id: q.country, text: q.name, tone: 'correct' }, ...(given && !right ? [{ id: given, text: data.placeById.get(given).name, tone: 'wrong', below: true }] : [])] : []), [told, given, right, q, data])
  const focus = useMemo(() => (told && !right ? { key: `${n}x`, country: q.country } : { key: `${n}${told ? 't' : ''}`, continent: difficulty === 'easy' ? hintBox(model, q.country, q.continent) : null, hold: told }), [n, told, right, q, difficulty, model])
  // a right answer leaves the camera where the player put it
  const steady = useRef(focus); if (!focus.hold) steady.current = focus
  return (
    <WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} also={also} labels={labels} focus={steady.current}
      onPick={told ? null : onAnswer}
      onOther={(type, shape) => say(type === 'closer' ? 'A closer look. Now tap it.' : type === 'land' ? `${shape.name}${shape.of ? ` belongs to ${shape.of}` : ' is not one of the countries here'}.` : null)}>
      <div className="plate" key={n}><small>{q.territory ? 'Find this territory' : 'Find'}</small><b>{q.name}</b>{difficulty === 'easy' && <span>{q.continent}</span>}</div>
      {hint && !told && <p className="map-hint" role="status">{hint}</p>}
      {told && model.lens[q.country] && <Lens model={model} id={q.country} tone="correct" />}
    </WorldMap>
  )
}
