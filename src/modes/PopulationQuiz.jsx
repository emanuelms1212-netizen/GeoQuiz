import Flag from '../parts/Flag.jsx'
import { CountUp } from '../parts/bits.jsx'
import { calmMotion } from '../lib/settings.js'
import { formatPop } from '../utils/quiz.js'

/** Two countries, one tap. The columns grow to their real sizes once you have chosen. */
export default function PopulationQuiz({ q, told, given, onAnswer }) {
  const most = Math.max(...q.sides.map(s => s.population))
  return (
    <div className="st-pop">
      <p className="ask">Which country has more people?</p>
      <div className="pop-sides">
        {q.sides.map((s, i) => {
          const best = s.name === q.answer, cls = !told ? '' : best ? ' is-correct' : s.name === given ? ' is-wrong' : ' is-rest'
          return (
            <button type="button" key={s.id} className={`pop${cls}`} disabled={told} onClick={() => onAnswer(s.name)} data-key={i + 1}>
              <span className="pop-bar" style={{ height: told ? `${Math.max(2, s.population / most * 100)}%` : 0 }} aria-hidden="true" />
              <Flag id={s.id} size="md" />
              <b>{s.name}</b>
              <small>{told ? <CountUp to={s.population} format={formatPop} calm={calmMotion()} /> : s.continent}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}
