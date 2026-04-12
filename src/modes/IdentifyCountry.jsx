import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length === 0) return { capital: '', continent: '', answer: '', aliases: [], options: [] }
  const country = sample(pool)[0]
  const wrongs  = sample(pool.filter(c => c.name !== country.name), 3).map(c => c.name)
  return {
    capital:   country.capital,
    continent: country.continent,
    answer:    country.name,
    aliases:   country.aliases,
    options:   shuffle([country.name, ...wrongs]),
  }
}

export default function IdentifyCountry() {
  const { difficulty } = useDifficulty()
  const [pool, setPool] = useState([])
  const [loading, setLoading] = useState(true)
  const poolRef = useRef(pool)
  poolRef.current = pool

  // Load countries data
  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const countries = await getCountriesByDifficulty(difficulty)
      setPool(countries)
      setLoading(false)
    }
    load()
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(poolRef.current), 'identify', !loading)

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto w-full px-1 py-8 text-center">
        <div className="text-slate-400">Loading countries...</div>
      </div>
    )
  }

  return (
    <QuizCard
      title="Identify the Country" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-1">Which country has this capital?</p>
      <p className="text-3xl sm:text-4xl font-bold text-cyan-300 mb-1">{question.capital}</p>
      <p className="text-slate-500 text-sm">{question.continent}</p>
    </QuizCard>
  )
}
