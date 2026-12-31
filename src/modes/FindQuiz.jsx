import { useEffect, useMemo, useRef, useState } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import { hintBox } from '../map/model.js'
import { isState, STATES } from '../game/states.js'
import { territoriesIn, TERRITORY_IDS } from '../game/territories.js'

const NONE = new Set()

const HEAD = { country: 'Find', capital: 'Tap the country whose capital is', state: 'Find', statecap: 'Tap the state whose capital is' }
/** The part of the USA map where the states of one region are. */
const regionBox = (model, region) => STATES.filter(s => s.region === region && !['US-AK', 'US-HI'].includes(s.id)).map(s => model.byId.get(s.id).frame).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])

/**
 * You get the name of a country, a US state, or the capital of either; tap the place. Easy opens on the right continent or part of the USA.
 * Unclear taps zoom in and never count. `model` is the map of the USA when the question is about a state.
 */
export default function FindQuiz({ q, told, given, right, model, data, n, difficulty, history, places, terr, area, onAnswer }) {
  const target = q.answer, usa = isState(target), easy = difficulty === 'easy', name = id => data.placeById.get(id).name
  // when territories take part they look and answer like countries, whether or not this question is about one
  const also = useMemo(() => (places && places !== 'countries' ? new Set(territoriesIn(terr).map(t => t.id)) : q.territory ? TERRITORY_IDS : NONE), [places, terr, q.territory])
  const [hint, setHint] = useState(null), timer = useRef(0)
  const say = t => { clearTimeout(timer.current); setHint(t); timer.current = setTimeout(() => setHint(null), 2200) }
  useEffect(() => { setHint(null); return () => clearTimeout(timer.current) }, [n])
  const states = useMemo(() => {
    const s = {}
    for (const h of history) s[h.id] = h.right ? 'done' : 'missed'
    if (told) { if (given && !right) s[given] = 'wrong'; s[target] = 'correct' }
    return s
  }, [history, told, given, right, target])
  const labels = useMemo(() => (told ? [{ id: target, text: q.kind === 'capital' ? `${q.name}, ${name(target)}` : q.name, tone: 'correct' }, ...(given && !right ? [{ id: given, text: name(given), tone: 'wrong', below: true }] : [])] : []), [told, given, right, q, data]) // eslint-disable-line react-hooks/exhaustive-deps
  const focus = useMemo(() => {
    if (told && !right) return { key: `${n}x`, country: target }
    // islands on the far side of the map's edge are not on the picture of their continent
    const on = usa ? null : hintBox(model, target, q.continent), far = !!area && !on
    return { key: `${n}${told ? 't' : ''}`, continent: easy && !area ? on : null, box: usa && easy && !/AK|HI/.test(target) ? regionBox(model, q.region) : null, wide: far, hold: told }
  }, [n, told, right, q, easy, model, area, usa, target])
  // a right answer leaves the camera where the player put it
  const steady = useRef(focus); if (!focus.hold) steady.current = focus
  return (
    <WorldMap model={model} continentOf={id => { const p = data.placeById.get(id); return p?.continent || p?.region }} states={states} also={also} labels={labels} focus={steady.current} area={usa ? null : area} whole={usa ? 'the whole map' : undefined}
      describe={usa ? 'Map of the United States. Arrow keys move, plus and minus zoom, Enter chooses the state in the center.' : undefined}
      onPick={told ? null : onAnswer}
      onOther={(type, shape) => say(type === 'closer' ? 'A closer look. Now tap it.' : type === 'land' ? `${shape.name || name(shape.id)}${shape.of ? ` belongs to ${shape.of}` : usa ? ' is not a state' : shape.playable ? ` is not in ${area}` : ' is not one of the countries here'}.` : null)}>
      <div className="plate" key={n}><small>{!usa && q.kind && also.size ? 'Tap the place whose capital is' : HEAD[usa ? (q.kind ? 'statecap' : 'state') : q.kind || 'country']}</small><b>{q.name}</b>{easy && !area && <span>{usa ? `In the ${q.region}` : q.continent}</span>}</div>
      {hint && !told && <p className="map-hint" role="status">{hint}</p>}
      {told && model.lens[target] && <Lens model={model} id={target} tone="correct" />}
    </WorldMap>
  )
}
