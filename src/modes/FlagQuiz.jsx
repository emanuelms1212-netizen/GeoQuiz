import { Locator } from '../parts/Vignette.jsx'
import Flag from '../parts/Flag.jsx'

export default function FlagQuiz({ q, told, model }) {
  return (
    <div className="stage-card st-flag">
      <p className="ask">Whose flag is this?</p>
      <div className="flag-hold"><Flag id={q.country} size="xl" alt={told ? `Flag of ${q.answer}` : 'The flag to identify'} />{told && <Locator model={model} id={q.country} />}</div>
    </div>
  )
}
