import { useRef, useState, useEffect } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { smartPick, recordResult } from '../utils/questionSelector'
import { sample, formatPop } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length < 2) return { a: {}, b: {}, answer: '', options: [], _id: null }
  const a = smartPick(pool, 'population')
  const [b] = sample(pool.filter(c => c.id !== a.id), 1)
  const answer = a.population > b.population ? a.name : b.name
  return { a, b, answer, options: [a.name, b.name], _id: `${a.id}|${b.id}` }
}

function persist(isCorrect) {
  try {
    const stored = JSON.parse(localStorage.getItem('geoQuizHistory') || '{}')
    const prev = stored['population'] || { correct: 0, total: 0 }
    stored['population'] = { correct: prev.correct + (isCorrect ? 1 : 0), total: prev.total + 1 }
    localStorage.setItem('geoQuizHistory', JSON.stringify(stored))
  } catch {}
}

export default function PopulationQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool]         = useState([])
  const [loading, setLoading]   = useState(true)
  const [question, setQuestion] = useState({ a: {}, b: {}, answer: '', options: [] })
  const [selected, setSelected] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [score, setScore]       = useState({ correct: 0, total: 0 })
  const poolRef = useRef(pool)
  poolRef.current = pool

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getCountriesByDifficulty(difficulty).then(countries => {
      if (!cancelled) {
        setPool(countries)
        setQuestion(makeQ(countries))
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [difficulty])

  function pick(name) {
    if (answered) return
    const ok = name === question.answer
    setSelected(name)
    setAnswered(true)
    setScore(s => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }))
    persist(ok)
    if (question._id) recordResult(question._id, ok, 'population')
    setTimeout(() => {
      setQuestion(makeQ(poolRef.current))
      setSelected(null)
      setAnswered(false)
    }, 1600)
  }

  if (loading) return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading countries...</p>
    </div>
  )

  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null
  const diffColor = difficulty === 'easy' ? 'text-green-400' : difficulty === 'medium' ? 'text-yellow-400' : 'text-red-400'

  function cardCls(name) {
    const b = 'flex-1 p-4 sm:p-6 rounded-2xl border-2 cursor-pointer transition-all text-center touch-manipulation min-h-[130px] flex flex-col items-center justify-center '
    if (!answered) return b + 'border-slate-700 bg-slate-800 hover:border-cyan-500 active:bg-slate-700'
    if (name === question.answer) return b + 'border-green-500 bg-green-900/30'
    if (name === selected)        return b + 'border-red-500 bg-red-900/30'
    return b + 'border-slate-700 bg-slate-800 opacity-40'
  }

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Population Quiz</h2>
          <span className={`text-xs font-semibold uppercase tracking-wide ${diffColor}`}>{difficulty}</span>
        </div>
        <div className="text-right">
          <span className="text-cyan-400 font-bold text-lg">{score.correct}</span>
          <span className="text-slate-500">/{score.total}</span>
          {pct !== null && <span className="ml-1 text-xs text-slate-400">({pct}%)</span>}
        </div>
      </div>
      <p className="text-center text-slate-300 text-base mb-4">Which country has a larger population?</p>
      <div className="flex gap-3">
        {[question.a, question.b].map(c => (
          <button key={c.id} className={cardCls(c.name)} onClick={() => pick(c.name)}>
            <span style={{ fontSize: '3.5rem' }}>{c.flag}</span>
            <p className="text-white font-semibold mt-1 text-sm sm:text-base">{c.name}</p>
            <p className="text-slate-400 text-xs">{c.continent}</p>
            {answered && (
              <p className={`mt-1 font-bold text-sm ${c.name === question.answer ? 'text-green-300' : 'text-red-300'}`}>
                {formatPop(c.population)}
              </p>
            )}
          </button>
        ))}
      </div>
      {answered && (
        <p className={`mt-4 text-center font-semibold text-sm ${selected === question.answer ? 'text-green-400' : 'text-red-400'}`}>
          {selected === question.answer
            ? 'Correct!'
            : `The answer was ${question.answer}`}
        </p>
      )}
    </div>
  )
}
