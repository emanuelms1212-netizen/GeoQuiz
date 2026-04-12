import { useState, useEffect, useRef } from 'react'
import { fuzzyMatch } from '../utils/fuzzy'

/**
 * Hard-mode free-text answer input with fuzzy matching.
 * Props:
 *   correctAnswer : string
 *   aliases       : string[]  (alternative accepted spellings)
 *   onResult      : (isCorrect: boolean) => void  called once on submit
 */
export default function HardInput({ correctAnswer, aliases = [], onResult }) {
  const [value, setValue] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isCorrect, setIsCorrect] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    // Reset when question changes (parent re-mounts or prop changes)
    setValue('')
    setSubmitted(false)
    setIsCorrect(null)
    setTimeout(() => inputRef.current?.focus(), 50)
  }, [correctAnswer])

  function submit() {
    if (!value.trim() || submitted) return
    const correct = fuzzyMatch(value, correctAnswer, aliases)
    setSubmitted(true)
    setIsCorrect(correct)
    onResult(correct)
  }

  function handleKey(e) {
    if (e.key === 'Enter') submit()
  }

  return (
    <div className="space-y-3 w-full">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={handleKey}
        disabled={submitted}
        placeholder="Type your answer and press Enter…"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className={`w-full px-4 py-3 rounded-xl text-white text-base placeholder-slate-400
          focus:outline-none border-2 transition-colors
          ${submitted
            ? isCorrect
              ? 'bg-green-900/30 border-green-500'
              : 'bg-red-900/30 border-red-500'
            : 'bg-slate-700 border-slate-600 focus:border-cyan-500'
          }`}
      />

      {!submitted ? (
        <button
          onClick={submit}
          disabled={!value.trim()}
          className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40
            text-white font-bold text-base transition-colors touch-manipulation"
        >
          Submit
        </button>
      ) : (
        <div className={`p-3 rounded-xl text-center font-semibold text-sm
          ${isCorrect ? 'bg-green-900/30 text-green-300' : 'bg-red-900/30 text-red-300'}`}>
          {isCorrect
            ? '✓ Correct!'
            : `✗ The answer was: ${correctAnswer}`}
        </div>
      )}
    </div>
  )
}
