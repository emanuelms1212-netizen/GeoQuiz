import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import * as topojson from 'topojson-client'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { loadMap } from '../utils/questionLoader'
import { smartPick, recordResult } from '../utils/questionSelector'
import { sample, shuffle } from '../utils/quiz'
import HardInput from '../components/HardInput'

function makeQ(pool) {
  if (!pool || pool.length < 4) return { country: {}, answer: '', aliases: [], options: [], _id: null }
  const country = smartPick(pool, 'map')
  const wrongs  = sample(pool.filter(c => c.id !== country.id), 3).map(c => c.name)
  return {
    country,
    answer:  country.name,
    aliases: country.aliases,
    options: shuffle([country.name, ...wrongs]),
    _id:     country.id,
  }
}

function persist(isCorrect) {
  try {
    const stored = JSON.parse(localStorage.getItem('geoQuizHistory') || '{}')
    const prev = stored['map'] || { correct: 0, total: 0 }
    stored['map'] = { correct: prev.correct + (isCorrect ? 1 : 0), total: prev.total + 1 }
    localStorage.setItem('geoQuizHistory', JSON.stringify(stored))
  } catch {}
}

export default function MapQuiz() {
  const { difficulty } = useDifficulty()
  const [pool, setPool]         = useState([])
  const [poolLoading, setPoolLoading] = useState(true)
  const poolRef = useRef(pool)
  poolRef.current = pool

  const svgRef = useRef(null)
  const [topo, setTopo]         = useState(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [question, setQuestion] = useState(() => makeQ(pool))
  const [selected, setSelected] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [score, setScore]       = useState({ correct: 0, total: 0 })

  useEffect(() => {
    loadMap().then(map => {
      if (!map) { setError('Could not load map data.'); setLoading(false); return }
      setTopo(map)
      setLoading(false)
    }).catch(() => {
      setError('Could not load map. Check your connection.')
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    setPoolLoading(true)
    getCountriesByDifficulty(difficulty).then(countries => {
      if (!cancelled) {
        setPool(countries)
        setQuestion(makeQ(countries))
        setPoolLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [difficulty])

  useEffect(() => {
    if (!topo || !svgRef.current || !question?.country?.numericCode) return
    const el     = svgRef.current
    const width  = el.clientWidth || 640
    const height = el.clientHeight || 300
    const svg    = d3.select(el).attr('viewBox', `0 0 ${width} ${height}`)
    const proj   = d3.geoNaturalEarth1().scale(width / 6.3).translate([width / 2, height / 2])
    const path   = d3.geoPath().projection(proj)
    const feats  = topojson.feature(topo, topo.objects.countries).features
    const borders = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b)
    svg.selectAll('*').remove()
    svg.append('rect').attr('width', width).attr('height', height).attr('fill', '#1e293b')
    svg.selectAll('.country').data(feats).join('path')
      .attr('class', 'country').attr('d', path)
      .attr('fill', d => String(d.id) === String(question.country.numericCode) ? '#06b6d4' : '#334155')
      .attr('stroke', 'none')
    svg.append('path').datum(borders).attr('d', path)
      .attr('fill', 'none').attr('stroke', '#0f172a').attr('stroke-width', 0.4)
  }, [topo, question])

  function advance() {
    setQuestion(makeQ(poolRef.current))
    setSelected(null)
    setAnswered(false)
  }

  function handleAnswer(choice) {
    if (answered) return
    const isCorrect = choice === question.answer
    setSelected(choice)
    setAnswered(true)
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    if (question._id) recordResult(question._id, isCorrect, 'map')
    setTimeout(advance, 1400)
  }

  function handleHardResult(isCorrect) {
    setScore(s => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }))
    persist(isCorrect)
    if (question._id) recordResult(question._id, isCorrect, 'map')
    setTimeout(advance, 1600)
  }

  if (loading || poolLoading) return (
    <div className="max-w-2xl mx-auto w-full px-1 py-12 flex flex-col items-center gap-3">
      <div className="spinner" />
      <p className="text-slate-400 text-sm">Loading map...</p>
    </div>
  )
  if (error) return (
    <div className="max-w-2xl mx-auto w-full px-1 py-8 text-center">
      <p className="text-red-400 mb-2">{error}</p>
      <p className="text-slate-500 text-sm">The map requires internet on first load, then works offline.</p>
    </div>
  )

  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null
  const diffColor = difficulty === 'easy' ? 'text-green-400' : difficulty === 'medium' ? 'text-yellow-400' : 'text-red-400'
  const isHard = difficulty === 'hard'

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Map Quiz</h2>
          <span className={`text-xs font-semibold uppercase tracking-wide ${diffColor}`}>{difficulty}</span>
        </div>
        <div className="text-right shrink-0 ml-3">
          <span className="text-cyan-400 font-bold text-lg">{score.correct}</span>
          <span className="text-slate-500">/{score.total}</span>
          {pct !== null && <span className="ml-1 text-xs text-slate-400">({pct}%)</span>}
        </div>
      </div>
      <div className="bg-slate-800 rounded-2xl overflow-hidden mb-4">
        <svg ref={svgRef} className="w-full" style={{ height: '280px' }} />
      </div>
      <p className="text-center text-slate-300 text-sm mb-3">Which country is highlighted?</p>
      {isHard ? (
        <HardInput key={question.answer} correctAnswer={question.answer} aliases={question.aliases || []} onResult={handleHardResult} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(question.options || []).map(opt => {
              let cls = 'min-h-[52px] px-4 py-3 rounded-xl text-left font-medium text-sm transition-all border-2 touch-manipulation '
              if (!answered) cls += 'border-slate-700 bg-slate-800 hover:border-cyan-500 active:bg-slate-700 cursor-pointer text-slate-200'
              else if (opt === question.answer) cls += 'border-green-500 bg-green-900/30 text-green-300'
              else if (opt === selected) cls += 'border-red-500 bg-red-900/30 text-red-300'
              else cls += 'border-slate-700 bg-slate-800 text-slate-500 opacity-50'
              return <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>{opt}</button>
            })}
          </div>
          {answered && (
            <p className={`mt-3 text-center font-semibold text-sm ${selected === question.answer ? 'text-green-400' : 'text-red-400'}`}>
              {selected === question.answer ? '✓ Correct!' : `✗ The answer was ${question.answer}`}
            </p>
          )}
        </>
      )}
    </div>
  )
}
