import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length === 0) return { flag: '🌍', answer: '', aliases: [], options: [] }
  const country = sample(pool)[0]
  const wrongs  = sample(pool.filter(c => c.name !== country.name), 3).map(c => c.name)
  return {
    flag:    country.flag,
    answer:  country.name,
    aliases: country.aliases,
    options: shuffle([country.name, ...wrongs]),
  }
}

export default function FlagQuiz() {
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
    useQuizMode(() => makeQ(poolRef.current), 'flag', !loading)

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto w-full px-1 py-8 text-center">
        <div className="text-slate-400">Loading countries...</div>
      </div>
    )
  }

  return (
    <QuizCard
      title="Flag Quiz" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-3">Which country does this flag belong to?</p>
      <span style={{ fontSize: '6rem', lineHeight: 1 }}>{question.flag}</span>
    </QuizCard>
  )
}
