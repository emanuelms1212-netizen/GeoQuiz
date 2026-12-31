import { useMemo } from 'react'
import WorldMap, { Lens } from '../map/WorldMap.jsx'
import Flag from '../parts/Flag.jsx'
import { Locator } from '../parts/Vignette.jsx'

/** Territories, on the UN list or not: on the map, by flag, by capital, and who administers them. */
export default function TerritoryQuiz(props) {
  const { q, told, model } = props
  if (q.kind === 'map') return <OnMap {...props} />
  const where = told && q.shape && <Locator model={model} id={q.shape} />
  if (q.kind === 'flag') return (
    <div className="stage-card st-flag">
      <p className="ask">Whose flag is this?</p>
      <div className="flag-hold"><Flag id={q.place} size="xl" alt={told ? `Flag of ${q.answer}` : 'The flag to identify'} />{where}</div>
    </div>
  )
  // the flag often shows who administers a place, so it waits until you have answered
  const capital = q.kind === 'capital', flag = (capital || told) && q.place !== 'EH'
  return (
    <div className="stage-card st-capital">
      <p className="ask">{capital ? 'What is the capital of' : q.un ? 'Which country administers' : 'Which country does it belong to?'}</p>
      {(flag || where) && <div className="pair">{flag && <Flag id={q.place} size="md" />}{where}</div>}
      <h2 className="big">{q.name}</h2>
      <p className={`cap-line${told ? ' is-on' : ''}`}><i aria-hidden="true" />{told ? q.answer : '\u00a0'}</p>
    </div>
  )
}
function OnMap({ q, told, right, model, data, n, area }) {
  const states = useMemo(() => ({ [q.shape]: told && right ? 'correct' : 'target' }), [q.shape, told, right])
  const labels = useMemo(() => (told ? [{ id: q.shape, text: q.name, tone: right ? 'correct' : 'target' }] : []), [told, q, right])
  const focus = useMemo(() => ({ key: n, country: q.shape, ms: 900 }), [n, q.shape])
  return (
    <WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} labels={labels} focus={focus} area={area} describe="World map with one territory highlighted. Arrow keys move, plus and minus zoom.">
      <div className="plate" key={n}><small>Which place is this?</small></div>
      {model.lens[q.shape] && <Lens key={q.shape} model={model} id={q.shape} tone={told && right ? 'correct' : 'target'} />}
    </WorldMap>
  )
}
