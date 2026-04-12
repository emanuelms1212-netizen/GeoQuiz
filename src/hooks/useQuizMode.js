import { useState, useRef, useEffect } from 'react'
import { recordResult } from '../utils/questionSelector'

/**
 * Shared quiz state for all modes.
 *
 * makeQuestion() — returns { answer, options?, aliases?, _id?, explanation?, ...rest }
 *   _id field is used by the smart selector to record results.
 *
 * modeKey — localStorage key for scoring ('capital', 'flag', etc.)
 *
 * ready   — pass !loading so the first real question fires once data arrives.
 */
export function useQuizMode(makeQuestion, modeKey, ready = true) {
  const makeRef = useRef(makeQuestion)
  makeRef.current = makeQuestion

  const [question, setQuestion] = useState({ answer: '', options: [], aliases: [] })
  const [selected, setSelected] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [score,    setScore]    = useState({ correct: 0, total: 0 })

  // Generate first real question once the data pool is ready
  useEffect(() => {
    if (ready) {
      setQuestion(makeRef.current())
      setSelected(null)
      setAnswered(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  function persist(isCorrect) {
    try {
      const stored = JSON.parse(localStorage.getItem('geoQuizHistory') || '{}')
      const prev   = stored[modeKey] || { correct: 0, total: 0 }
      stored[modeKey] = { correct: prev.correct + (isCorrect ? 1 : 0), total: prev.total + 1 }
      localStorage.setItem('geoQuizHistory', JSON.stringify(stored))
    } catch {}
  }

  function advance() {
    setQuestion(makeRef.current())
    setSelected(null)
    setAnswered(false)
  }

  /** Multiple-choice answer */
  function handleAnswer(choice) {
    if (answered) return
    const isCorrect = choice === question.answer
    setSelected(choice)
    setAnswered(true)
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    if (question._id) recordResult(question._id, isCorrect, modeKey)
    setTimeout(advance, 1400)
  }

  /** Hard-mode free-text result (called by HardInput) */
  function handleHardResult(isCorrect) {
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    if (question._id) recordResult(question._id, isCorrect, modeKey)
    setTimeout(advance, 1600)
  }

  return { question, selected, answered, score, handleAnswer, handleHardResult }
}
