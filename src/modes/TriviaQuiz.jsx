import { useDifficulty } from '../context/DifficultyContext'
import { getTriviaByDifficulty } from '../data/trivia'
import { useQuizMode } from '../hooks/useQuizMode'
import QuizCard from '../components/QuizCard'
import { sample, shuffle } from '../utils/quiz'

function makeQ(pool) {
  const t = sample(pool)[0]
  return {
    question: t.q,
    answer:   t.a,
    aliases:  [],
    options:  shuffle([...t.opts]),
  }
}

export default function TriviaQuiz() {
  const { difficulty } = useDifficulty()
  const pool = getTriviaByDifficulty(difficulty)
  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(pool), 'trivia')

  return (
    <QuizCard
      title="Geography Trivia" difficulty={difficulty}
      question={question} score={score}
      selected={selected} answered={answered}
      onSelect={handleAnswer} onHardResult={handleHardResult}
    >
      <p className="text-slate-400 text-sm mb-3">🌐 Geography fact</p>
      <p className="text-base sm:text-xl font-semibold text-white leading-snug">{question.question}</p>
    </QuizCard>
  )
}
