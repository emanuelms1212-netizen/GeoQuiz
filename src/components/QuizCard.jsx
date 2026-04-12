import HardInput from './HardInput'

/**
 * Reusable quiz card — supports Easy/Medium (multiple choice) and Hard (free-text) modes.
 *
 * Props:
 *  question  : { answer, options, aliases? }
 *  score     : { correct, total }
 *  selected  : string | null
 *  answered  : boolean
 *  onSelect  : (choice) => void
 *  onHardResult : (isCorrect) => void   — used only in hard mode
 *  title     : string
 *  difficulty: 'easy' | 'medium' | 'hard'
 *  children  : question display content
 */
export default function QuizCard({
  question, score, selected, answered, onSelect, onHardResult,
  title, difficulty, children
}) {
  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null
  const isHard = difficulty === 'hard'
  const isCorrect = answered && selected === question.answer

  const diffColor = difficulty === 'easy'
    ? 'text-green-400' : difficulty === 'medium'
    ? 'text-yellow-400' : 'text-red-400'

  const animationClass = answered
    ? isCorrect ? 'animate-pulse-green' : 'animate-shake-red'
    : ''

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">{title}</h2>
          <span className={`text-xs font-semibold uppercase tracking-wide ${diffColor}`}>
            {difficulty}
          </span>
        </div>
        <div className="text-right shrink-0 ml-3">
          <span className="text-cyan-400 font-bold text-lg">{score.correct}</span>
          <span className="text-slate-500">/{score.total}</span>
          {pct !== null && (
            <span className="ml-1 text-xs text-slate-400">({pct}%)</span>
          )}
        </div>
      </div>

      {/* Question card */}
      <div className={`bg-slate-800 rounded-2xl p-5 sm:p-8 mb-4 text-center min-h-[120px] sm:min-h-[140px] flex flex-col items-center justify-center ${animationClass}`}>
        {children}
      </div>

      {/* Answers */}
      {isHard ? (
        <HardInput
          key={question.answer}
          correctAnswer={question.answer}
          aliases={question.aliases || []}
          onResult={onHardResult}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(question.options || []).map((opt) => {
              let cls = 'min-h-[52px] px-4 py-3 rounded-xl text-left font-medium text-sm transition-all border-2 touch-manipulation '
              if (!answered) {
                cls += 'border-slate-700 bg-slate-800 hover:border-cyan-500 active:bg-slate-700 cursor-pointer text-slate-200'
              } else if (opt === question.answer) {
                cls += 'border-green-500 bg-green-900/30 text-green-300'
              } else if (opt === selected) {
                cls += 'border-red-500 bg-red-900/30 text-red-300'
              } else {
                cls += 'border-slate-700 bg-slate-800 text-slate-500 opacity-50'
              }
              return (
                <button key={opt} className={cls} onClick={() => onSelect(opt)}>
                  {opt}
                </button>
              )
            })}
          </div>

          {answered && (
            <>
              <p className={`mt-3 text-center font-semibold text-sm
                ${selected === question.answer ? 'text-green-400' : 'text-red-400'}`}>
                {selected === question.answer
                  ? '✓ Correct!'
                  : `✗ The answer was ${question.answer}`}
              </p>

              {question.explanation && (
                <div className="mt-4 pt-4 border-t border-slate-700 bg-slate-700/30 rounded-lg p-3">
                  <p className="text-xs text-slate-400 font-semibold mb-1">💡 Did you know?</p>
                  <p className="text-sm text-slate-300">{question.explanation}</p>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
