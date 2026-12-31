/** What a finished round looks like to someone else: the words to send, and what goes on the picture. */
import { levelName, roundName } from './modes.js'
import { sidesOf, winner } from './match.js'
import { timeOf, totalOf } from './round.js'
import { formatName } from '../lib/settings.js'
import { clockTime } from '../utils/quiz.js'

const squares = marks => marks.map(m => (m === 'ok' ? '🟩' : '🟥')).join('')
const right = n => `${n} right`
const HOW = { lives: 'with 3 lives', one: 'with 1 life', rush: 'in 60 seconds', endless: 'in an Endless round' }

/** { game, detail, big, unit, line, marks, facts, text } for a round, or for a match between two people on one device. */
export function summary(r, url = `${location.origin}/`) {
  const game = roundName(r), n = r.marks.length, level = [r.area, levelName(r.difficulty)].filter(Boolean).join(', ')
  if (r.match) {
    const sides = sidesOf(r), won = winner(sides), [a, b] = sides, line = won === null ? `${a.name} and ${b.name} drew` : `${sides[won].name} beat ${sides[1 - won].name}`
    return { game, detail: `${level}, two players`, big: `${a.score}–${b.score}`, unit: '', line, marks: [], facts: [], text: [`GeoQuiz: ${game}, ${level}`, `${line}, ${Math.max(a.score, b.score)} to ${Math.min(a.score, b.score)}.`, url].join('\n') }
  }
  const timed = r.format === 'timed', total = totalOf(r), misses = n - r.correct, detail = `${level}, ${formatName(r.format)}`
  const line = timed ? `${r.correct} of ${n} right${misses ? `, ${misses * 10} seconds added` : ', no misses'}` : total ? (r.correct === total ? 'Every one right' : `${Math.round(r.correct / n * 100)}% right`) : `right ${HOW[r.format]}`
  const result = timed ? `${clockTime(timeOf(r))}, ${line}` : total ? `${r.correct} of ${total} right` : `${right(r.correct)} ${HOW[r.format]}`
  const [big, unit] = timed ? [clockTime(timeOf(r), ''), timeOf(r) < 60000 ? 's' : ''] : [String(r.correct), total ? `/${total}` : '']
  return {
    game, detail, big, unit, line, marks: n <= 20 ? r.marks : [], facts: [['Longest run', String(r.bestStreak)], ['Per answer', clockTime(r.ms / n)]],
    text: [`GeoQuiz: ${game}, ${detail}`, `${result}.`, n <= 20 ? squares(r.marks) : '', 'Can you beat it?', url].filter(Boolean).join('\n'),
  }
}
