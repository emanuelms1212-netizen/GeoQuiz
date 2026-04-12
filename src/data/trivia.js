/**
 * Trivia data — delegates entirely to questionLoader (public/data/trivia/*.json)
 */
export {
  loadTrivia,
  getTriviaByDifficulty,
} from '../utils/questionLoader'

/** Legacy no-op exports kept for backward compatibility */
export const TRIVIA_EASY   = []
export const TRIVIA_MEDIUM = []
export const TRIVIA_HARD   = []
