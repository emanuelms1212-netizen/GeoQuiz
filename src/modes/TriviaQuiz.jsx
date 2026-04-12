import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { getTriviaByDifficulty } from '../data/trivia'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  if (!pool || pool.length === 0) {
    return { prompt: '', question: '', answer: '', options: [], explanation: '' }
  }
  const t = sample(pool)[0]
  return {
    prompt:      t.prompt,
    question:    t.prompt,
    answer:      t.answer,
    aliases:     [],
    options:     shuffle([...t.options]),
    explanation: t.explanation || '',
    id:          t.id
  }
}

export default function TriviaQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool] = useState([])
  const [loading, setLoading] = useState(true)
  const poolRef = useRef(pool)
  poolRef.current = pool

  // Load trivia data
  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const trivia = await getTriviaByDifficulty(difficulty)
      setPool(trivia)
      setLoading(false)
    }
    load()
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(poolRef.current), 'trivia', !loading)

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto w-full px-1 py-8 text-center">
        <div className="text-slate-400">Loading trivia...</div>
      </div>
    )
  }

  return (
    <QuizCard
      title="Geography Trivia" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-3">🌐 Geography fact</p>
      <p className="text-base sm:text-xl font-semibold text-white leading-snug">{question.question}</p>
      {answered && question.explanation && (
        <div className="mt-4 pt-4 border-t border-slate-700 text-left">
          <p className="text-xs text-slate-400 font-semibold mb-1">Did you know?</p>
          <p className="text-sm text-slate-300">{question.explanation}</p>
        </div>
      )}
    </QuizCard>
  )
}
