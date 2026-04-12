import { useState, useRef, useEffect } from 'react'

/**
 * Shared quiz state.
 * makeQuestion() must return { answer, options?, aliases?, ...rest }
 * modeKey is used for localStorage persistence.
 * ready — pass !loading so the first real question is generated once data arrives.
 */
export function useQuizMode(makeQuestion, modeKey, ready = true) {
  const makeRef = useRef(makeQuestion)
  makeRef.current = makeQuestion

  const [question, setQuestion] = useState({ answer: '', options: [], aliases: [] })
  const [selected, setSelected]   = useState(null)
  const [answered, setAnswered]   = useState(false)
  const [score, setScore]         = useState({ correct: 0, total: 0 })

  // Generate first question as soon as the data pool is ready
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
    } catch (_) {}
  }

  /** For multiple-choice modes */
  function handleAnswer(choice) {
    if (answered) return
    const isCorrect = choice === question.answer
    setSelected(choice)
    setAnswered(true)
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    setTimeout(advance, 1400)
  }

  /** For hard-mode free-text (called by HardInput via onResult) */
  function handleHardResult(isCorrect) {
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    setTimeout(advance, 1600)
  }

  function advance() {
    setQuestion(makeRef.current())
    setSelected(null)
    setAnswered(false)
  }

  return { question, selected, answered, score, handleAnswer, handleHardResult }
}
