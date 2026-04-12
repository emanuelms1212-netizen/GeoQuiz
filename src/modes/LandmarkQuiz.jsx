import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty, getLandmarksByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(countryPool, landmarkPool) {
  const item   = sample(landmarkPool)[0]
  const wrongs = sample(countryPool.filter(c => c.name !== item.country), 3).map(c => c.name)
  return {
    landmark: item.landmark,
    answer:   item.country,
    aliases:  [],
    options:  shuffle([item.country, ...wrongs]),
  }
}

export default function LandmarkQuiz() {
  const { difficulty } = useDifficulty()
  const countryPool   = getCountriesByDifficulty(difficulty)
  const landmarkPool  = getLandmarksByDifficulty(difficulty)
  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(countryPool, landmarkPool), 'landmark')

  return (
    <QuizCard
      title="Landmark Quiz" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-2">In which country is this landmark?</p>
      <p className="text-3xl mb-1">🏛️</p>
      <p className="text-xl sm:text-2xl font-bold text-white">{question.landmark}</p>
    </QuizCard>
  )
}
