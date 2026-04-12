import { useEffect, useState, useRef } from 'react'
import { useDifficulty } from '../context/DifficultyContext'
import { loadLandmarks } from '../utils/questionLoader'
import { useQuizMode } from '../hooks/useQuizMode'
import { smartPick } from '../utils/questionSelector'
import HardInput from '../components/HardInput'
import { sample, shuffle } from '../utils/quiz'

// Fetch + cache Wikipedia thumbnail URL for a landmark
const IMG_CACHE_KEY = 'geoQuizLandmarkImgs'
const imgMemCache = {}

async function fetchLandmarkImage(wikiTitle) {
  if (!wikiTitle) return null
  if (imgMemCache[wikiTitle]) return imgMemCache[wikiTitle]
  try {
    const stored = JSON.parse(localStorage.getItem(IMG_CACHE_KEY) || '{}')
    if (stored[wikiTitle]) { imgMemCache[wikiTitle] = stored[wikiTitle]; return stored[wikiTitle] }
  } catch {}
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json()
    const src = data?.thumbnail?.source || data?.originalimage?.source || null
    if (src) {
      imgMemCache[wikiTitle] = src
      try {
        const stored = JSON.parse(localStorage.getItem(IMG_CACHE_KEY) || '{}')
        stored[wikiTitle] = src
        localStorage.setItem(IMG_CACHE_KEY, JSON.stringify(stored))
      } catch {}
    }
    return src
  } catch { return null }
}

function makeQ(pool, countryPool) {
  if (!pool || pool.length < 4) return { landmark: null, answer: '', aliases: [], options: [], _id: null }
  const item   = smartPick(pool, 'landmark')
  const wrongs = sample(
    countryPool.filter(c => c !== item.country),
    3
  )
  return {
    landmark: item,
    answer:   item.country,
    aliases:  [],
    options:  shuffle([item.country, ...wrongs]),
    _id:      item.id,
  }
}

export default function LandmarkQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool]           = useState([])
  const [countryPool, setCountryPool] = useState([])
  const [loading, setLoading]     = useState(true)
  const poolRef        = useRef(pool)
  const countryPoolRef = useRef(countryPool)
  poolRef.current        = pool
  countryPoolRef.current = countryPool

  const [imgSrc, setImgSrc]     = useState(null)
  const [imgLoading, setImgLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    loadLandmarks(difficulty).then(({ landmarks, countries }) => {
      if (!cancelled) {
        setPool(landmarks)
        setCountryPool(countries)
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [difficulty])

  const { question, selected, answered, score, handleAnswer, handleHardResult } =
    useQuizMode(() => makeQ(poolRef.current, countryPoolRef.current), 'landmark', !loading)

  // Fetch image whenever question changes
  useEffect(() => {
    if (!question?.landmark?.wikiTitle) { setImgSrc(null); return }
    setImgSrc(null)
    setImgLoading(true)
    fetchLandmarkImage(question.landmark.wikiTitle).then(src => {
      setImgSrc(src)
      setImgLoading(false)
    })
  }, [question?.landmark?.wikiTitle])

  if (loading) return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading landmarks…</p>
    </div>
  )

  const diffColor = difficulty === 'easy' ? 'text-green-400' : difficulty === 'medium' ? 'text-yellow-400' : 'text-red-400'
  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null
  const isHard = difficulty === 'hard'

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Landmark Quiz</h2>
          <span className={`text-xs font-semibold uppercase tracking-wide ${diffColor}`}>{difficulty}</span>
        </div>
        <div className="text-right shrink-0 ml-3">
          <span className="text-cyan-400 font-bold text-lg">{score.correct}</span>
          <span className="text-slate-500">/{score.total}</span>
          {pct !== null && <span className="ml-1 text-xs text-slate-400">({pct}%)</span>}
        </div>
      </div>

      {/* Image */}
      <div className="bg-slate-800 rounded-2xl overflow-hidden mb-4" style={{ height: '240px' }}>
        {imgLoading && (
          <div className="w-full h-full flex items-center justify-center">
            <div className="spinner" />
          </div>
        )}
        {imgSrc && !imgLoading && (
          <img
            src={imgSrc}
            alt={question.landmark?.name || 'Landmark'}
            className="w-full h-full object-cover"
            onError={() => setImgSrc(null)}
          />
        )}
        {!imgSrc && !imgLoading && (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
            <span className="text-4xl mb-2">🏛️</span>
            <span className="text-sm">{question.landmark?.name}</span>
          </div>
        )}
      </div>

      {/* Question prompt — name shown AFTER answering to avoid spoiling */}
      <div className="text-center mb-4">
        <p className="text-slate-400 text-sm mb-1">In which country is this landmark?</p>
        {answered && (
          <p className="text-lg font-bold text-white">{question.landmark?.name}</p>
        )}
      </div>

      {/* Answers */}
      {isHard ? (
        <HardInput key={question.answer} correctAnswer={question.answer} aliases={[]} onResult={handleHardResult} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {(question.options || []).map(opt => {
              let cls = 'min-h-[52px] px-3 py-3 rounded-xl font-medium text-sm transition-all border-2 touch-manipulation text-center '
              if (!answered) cls += 'border-slate-700 bg-slate-800 hover:border-cyan-500 active:bg-slate-700 cursor-pointer text-slate-200'
              else if (opt === question.answer) cls += 'border-green-500 bg-green-900/30 text-green-300'
              else if (opt === selected) cls += 'border-red-500 bg-red-900/30 text-red-300'
              else cls += 'border-slate-700 bg-slate-800 text-slate-500 opacity-50'
              return <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>{opt}</button>
            })}
          </div>
          {answered && (
            <p className={`mt-3 text-center font-semibold text-sm ${selected === question.answer ? 'text-green-400' : 'text-red-400'}`}>
              {selected === question.answer ? '✓ Correct!' : `✗ It's in ${question.answer}`}
            </p>
          )}
        </>
      )}
    </div>
  )
}
