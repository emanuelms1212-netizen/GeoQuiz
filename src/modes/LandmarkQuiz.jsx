import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty, getLandmarksByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(countryPool, landmarkPool) {
  if (!countryPool || !landmarkPool || landmarkPool.length === 0) {
    return { landmark: '', answer: '', aliases: [], options: [] }
  }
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
  const [countryPool, setCountryPool] = useState([])
  const [landmarkPool, setLandmarkPool] = useState([])
  const [loading, setLoading] = useState(true)
  const countryPoolRef = useRef(countryPool)
  const landmarkPoolRef = useRef(landmarkPool)
  countryPoolRef.current = countryPool
  landmarkPoolRef.current = landmarkPool

  // Load countries and landmarks data
  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const countries = await getCountriesByDifficulty(difficulty)
      const landmarks = await getLandmarksByDifficulty(difficulty)
      setCountryPool(countries)
      setLandmarkPool(landmarks)
      setLoading(false)
    }
    load()
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(
      () => makeQ(countryPoolRef.current, landmarkPoolRef.current),
      'landmark',
      !loading
    )

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto w-full px-1 py-8 text-center">
        <div className="text-slate-400">Loading landmarks...</div>
      </div>
    )
  }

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
