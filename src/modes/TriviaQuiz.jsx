import { CATEGORY } from '../game/modes.js'

export default function TriviaQuiz({ q }) {
  return (
    <div className="stage-card st-trivia">
      <p className="tag">{CATEGORY[q.category] || 'Trivia'}</p>
      <h2 className={q.prompt.length > 70 ? 'mid' : 'big'}>{q.prompt}</h2>
    </div>
  )
}
