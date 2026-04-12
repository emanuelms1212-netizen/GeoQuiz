import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getTriviaByDifficulty } from '../data/trivia'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { smartPick } from '../utils/questionSelector'
import { shuffle } from '../utils/quiz'

const CATEGORY_LABELS = {
  geography: '🌍 Geography',
  history:   '📜 History',
  culture:   '🎭 Culture',
  flags:     '🏳 Flags',
  science:   '🔬 Science',
  modern:    '🌐 Modern World',
  capitals:  '🏙 Capitals',
  // legacy categories from original easy/medium/hard files
  general:   '🌍 General',
}

function makeQ(pool) {
  if (!pool || pool.length === 0) return { prompt: '', answer: '', options: [], explanation: '', category: '', _id: null }
  const t = smartPick(pool, 'trivia')
  return {
    prompt:      t.prompt,
    answer:      t.answer,
    aliases:     [],
    options:     shuffle([...t.options]),
    explanation: t.explanation || '',
    category:    t.category || 'general',
    _id:         t.id,
  }
}

export default function TriviaQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool]     = useState([])
  const [loading, setLoading] = useState(true)
  const poolRef = useRef(pool)
  poolRef.current = pool

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getTriviaByDifficulty(difficulty).then(trivia => {
      if (!cancelled) { setPool(trivia); setLoading(false) }
    })
    return () => { cancelled = true }
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(poolRef.current), 'trivia', !loading)

  if (loading) return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading trivia…</p>
    </div>
  )

  const catLabel = CATEGORY_LABELS[question.category] || '🌍 Trivia'

  return (
    <QuizCard title="Geography Trivia" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}>
      <p className="text-xs text-cyan-500 font-semibold uppercase tracking-widest mb-2">{catLabel}</p>
      <p className="text-base sm:text-lg font-semibold text-white leading-snug">{question.prompt}</p>
    </QuizCard>
  )
}
