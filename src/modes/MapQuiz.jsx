import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import * as topojson from 'topojson-client'
import { useDifficulty } from '../context/DifficultyContext'
import { getCountriesByDifficulty } from '../data/countries'
import { sample, shuffle } from '../utils/quiz'
import HardInput from '../components/HardInput'

function makeQ(pool) {
  const country = sample(pool)[0]
  const wrongs  = sample(pool.filter(c => c.name !== country.name), 3).map(c => c.name)
  return {
    country,
    answer:  country.name,
    aliases: country.aliases,
    options: shuffle([country.name, ...wrongs]),
  }
}

function persist(isCorrect) {
  try {
    const stored = JSON.parse(localStorage.getItem('geoQuizHistory') || '{}')
    const prev = stored['map'] || { correct: 0, total: 0 }
    stored['map'] = { correct: prev.correct + (isCorrect ? 1 : 0), total: prev.total + 1 }
    localStorage.setItem('geoQuizHistory', JSON.stringify(stored))
  } catch (_) {}
}

export default function MapQuiz() {
  const { difficulty } = useDifficulty()
  const pool   = getCountriesByDifficulty(difficulty)
  const poolRef = useRef(pool)
  poolRef.current = pool

  const svgRef   = useRef(null)
  const [topo,   setTopo]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,  setError]  = useState(null)

  const [question, setQuestion] = useState(() => makeQ(pool))
  const [selected, setSelected] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [score,    setScore]    = useState({ correct: 0, total: 0 })

  useEffect(() => {
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => { if (!r.ok) throw new Error(); return r.json() })
      .then(d => { setTopo(d); setLoading(false) })
      .catch(() => setError('Could not load map. Check your internet connection.'))
  }, [])

  // Draw map whenever topo or question changes
  useEffect(() => {
    if (!topo || !svgRef.current || !question) return
    const el     = svgRef.current
    const width  = el.clientWidth  || 640
    const height = el.clientHeight || 320

    const svg  = d3.select(el).attr('viewBox', `0 0 ${width} ${height}`)
    const proj = d3.geoNaturalEarth1().scale(width / 6.3).translate([width / 2, height / 2])
    const path = d3.geoPath().projection(proj)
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
    const ok = choice === question.answer
    setSelected(choice)
    setAnswered(true)
    setScore(s => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }))
    persist(ok)
    setTimeout(advance, 1500)
  }

  function handleHardResult(ok) {
    setScore(s => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }))
    persist(ok)
    setTimeout(advance, 1700)
  }

  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null
  const diffColor = difficulty === 'easy' ? 'text-green-400' : difficulty === 'medium' ? 'text-yellow-400' : 'text-red-400'
  const isHard = difficulty === 'hard'

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-24 gap-4 text-cyan-400">
      <svg className="animate-spin h-10 w-10" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
      </svg>
      <p>Loading world map…</p>
    </div>
  )
  if (error) return <div className="text-center py-16 text-red-400">⚠️ {error}</div>

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      <div className="flex justify-between items-center mb-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Map Quiz</h2>
          <span className={`text-xs font-semibold uppercase tracking-wide ${diffColor}`}>{difficulty}</span>
        </div>
        <div className="text-right">
          <span className="text-cyan-400 font-bold text-lg">{score.correct}</span>
          <span className="text-slate-500">/{score.total}</span>
          {pct !== null && <span className="ml-1 text-xs text-slate-400">({pct}%)</span>}
        </div>
      </div>

      <p className="text-center text-slate-300 text-sm mb-2">
        Which country is <span className="text-cyan-400 font-semibold">highlighted blue</span>?
      </p>

      <div className="bg-slate-900 rounded-xl overflow-hidden mb-4 border border-slate-700">
        <svg ref={svgRef} style={{ width: '100%', height: 'clamp(200px, 40vw, 360px)', display: 'block' }} />
      </div>

      {isHard ? (
        <HardInput
          key={question.answer}
          correctAnswer={question.answer}
          aliases={question.aliases}
          onResult={handleHardResult}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {question.options.map(opt => {
              let cls = 'min-h-[52px] px-4 py-3 rounded-xl text-left font-medium text-sm transition-all border-2 touch-manipulation '
              if (!answered)                 cls += 'border-slate-700 bg-slate-800 hover:border-cyan-500 active:bg-slate-700 cursor-pointer text-slate-200'
              else if (opt === question.answer) cls += 'border-green-500 bg-green-900/30 text-green-300'
              else if (opt === selected)        cls += 'border-red-500 bg-red-900/30 text-red-300'
              else                             cls += 'border-slate-700 bg-slate-800 text-slate-500 opacity-50'
              return <button key={opt} className={cls} onClick={() => handleAnswer(opt)}>{opt}</button>
            })}
          </div>
          {answered && (
            <p className={`mt-3 text-center font-semibold text-sm ${selected === question.answer ? 'text-green-400' : 'text-red-400'}`}>
              {selected === question.answer ? '✓ Correct!' : `✗ That was ${question.answer}`}
            </p>
          )}
        </>
      )}
    </div>
  )
}
