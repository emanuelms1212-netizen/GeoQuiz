import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { smartPick } from '../utils/questionSelector'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length < 4) return { country: {}, answer: '', aliases: [], options: [], _id: null }
  const country = smartPick(pool, 'capital')
  const wrongs  = sample(pool.filter(c => c.id !== country.id && c.capital), 3).map(c => c.capital)
  return {
    country,
    answer:  country.capital,
    aliases: [],
    options: shuffle([country.capital, ...wrongs]),
    _id:     country.id,
  }
}

export default function CapitalQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool] = useState([])
  const [loading, setLoading] = useState(true)
  const poolRef = useRef(pool)
  poolRef.current = pool

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getCountriesByDifficulty(difficulty).then(countries => {
      if (!cancelled) { setPool(countries); setLoading(false) }
    })
    return () => { cancelled = true }
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(poolRef.current), 'capital', !loading)

  if (loading) return <Loading label="countries" />

  return (
    <QuizCard title="Capital Quiz" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}>
      <p className="text-slate-400 text-sm mb-2">What is the capital of…</p>
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span className="text-5xl sm:text-6xl">{question.country?.flag}</span>
        <span className="text-2xl sm:text-3xl font-bold text-white">{question.country?.name}</span>
      </div>
    </QuizCard>
  )
}

function Loading({ label }) {
  return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading {label}…</p>
    </div>
  )
}
