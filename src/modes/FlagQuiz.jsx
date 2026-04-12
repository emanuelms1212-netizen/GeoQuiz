import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { smartPick } from '../utils/questionSelector'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length < 4) return { flag: '🌍', answer: '', aliases: [], options: [], _id: null }
  const country = smartPick(pool, 'flag')
  const wrongs  = sample(pool.filter(c => c.id !== country.id), 3).map(c => c.name)
  return {
    flag:    country.flag,
    answer:  country.name,
    aliases: country.aliases,
    options: shuffle([country.name, ...wrongs]),
    _id:     country.id,
  }
}

export default function FlagQuiz() {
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
    useQuizMode(() => makeQ(poolRef.current), 'flag', !loading)

  if (loading) return <Loading />

  return (
    <QuizCard title="Flag Quiz" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}>
      <p className="text-slate-400 text-sm mb-3">Which country does this flag belong to?</p>
      <span style={{ fontSize: '6rem', lineHeight: 1 }}>{question.flag}</span>
    </QuizCard>
  )
}

function Loading() {
  return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading flags…</p>
    </div>
  )
}
