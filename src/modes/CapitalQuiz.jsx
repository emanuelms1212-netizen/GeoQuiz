import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  const country = sample(pool)[0]
  const wrongs  = sample(pool.filter(c => c.capital !== country.capital), 3).map(c => c.capital)
  return {
    country,
    answer:  country.capital,
    aliases: [],
    options: shuffle([country.capital, ...wrongs]),
  }
}

export default function CapitalQuiz() {
  const { difficulty } = useDifficulty()
  const pool = getCountriesByDifficulty(difficulty)
  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(pool), 'capital')

  return (
    <QuizCard
      title="Capital Quiz" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-2">What is the capital of…</p>
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span className="text-5xl sm:text-6xl">{question.country.flag}</span>
        <span className="text-2xl sm:text-3xl font-bold text-white">{question.country.name}</span>
      </div>
    </QuizCard>
  )
}
