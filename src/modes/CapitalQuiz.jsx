import { Locator } from '../parts/Vignette.jsx'
import Flag from '../parts/Flag.jsx'

export default function CapitalQuiz({ q, told, model }) {
  return (
    <div className="stage-card st-capital">
      <p className="ask">What is the capital of</p>
      <div className="pair"><Flag id={q.country} size="md" />{told && <Locator model={model} id={q.country} />}</div>
      <h2 className="big">{q.name}</h2>
      <p className={`cap-line${told ? ' is-on' : ''}`}><i aria-hidden="true" />{told ? q.answer : '\u00a0'}</p>
    </div>
  )
}
