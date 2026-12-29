import { useState } from 'react'
import { Locator } from '../parts/Vignette.jsx'

/** The capital on a road sign. The continent is a clue you can ask for once the game gets harder. */
export default function IdentifyCountry({ q, told, difficulty, model }) {
  const [clue, setClue] = useState(difficulty === 'easy')
  return (
    <div className="stage-card st-identify">
      <p className="ask">{q.territory ? 'Which territory has this capital?' : 'Which country has this capital?'}</p>
      <div className="sign"><b>{q.capital}</b></div>
      {told && <Locator model={model} id={q.country} />}
      {told ? null : clue ? <p className="clue">{q.continent}</p> : <button type="button" className="btn btn-quiet" onClick={() => setClue(true)}>Show the continent</button>}
    </div>
  )
}
