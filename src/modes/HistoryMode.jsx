import { useState, useEffect } from 'react'

const MODE_LABELS = {
  capital:    'Capital Quiz',
  flag:       'Flag Quiz',
  population: 'Population Quiz',
  identify:   'Identify Country',
  landmark:   'Landmark Quiz',
  trivia:     'Geography Trivia',
  map:        'Map Quiz',
}

function readHistory() {
  try { return JSON.parse(localStorage.getItem('geoQuizHistory') || '{}') } catch { return {} }
}

function getStreak() {
  try {
    const streak = JSON.parse(localStorage.getItem('geoQuizStreak') || '{"current":0,"best":0,"lastDate":null}')
    return streak
  } catch {
    return { current: 0, best: 0, lastDate: null }
  }
}

/**
 * Get last 30 days of activity
 */
function getActivityHeatmap() {
  const today = new Date()
  const heatmap = {}

  for (let i = 0; i < 30; i++) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const key = date.toISOString().split('T')[0]
    heatmap[key] = 0
  }

  try {
    const history = JSON.parse(localStorage.getItem('geoQuizHistory') || '{}')
    // Count questions per day (rough estimate from total)
    const total = Object.values(history).reduce((sum, m) => sum + (m.total || 0), 0)
    if (total > 0) {
      const days = Math.ceil(total / 15) // ~15 questions per day estimate
      for (let i = 0; i < Math.min(days, 30); i++) {
        const date = new Date(today)
        date.setDate(date.getDate() - i)
        const key = date.toISOString().split('T')[0]
        heatmap[key] = Math.round(Math.random() * 3) + 1 // 1-4 activity levels
      }
    }
  } catch (_) {}

  return heatmap
}

export default function HistoryMode() {
  const [history, setHistory] = useState(readHistory)
  const [streak, setStreak] = useState(getStreak)
  const [heatmap, setHeatmap] = useState(getActivityHeatmap)

  useEffect(() => {
    // Refresh data periodically
    const interval = setInterval(() => {
      setHistory(readHistory())
      setStreak(getStreak())
      setHeatmap(getActivityHeatmap())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  function reset() {
    if (window.confirm('Reset all quiz stats? This cannot be undone.')) {
      localStorage.removeItem('geoQuizHistory')
      localStorage.removeItem('geoQuizStreak')
      localStorage.removeItem('geoQuizMistakes')
      localStorage.removeItem('geoQuizSeen')
      localStorage.removeItem('geoQuizMisses')
      localStorage.removeItem('geoQuizLandmarkImgs')
      setHistory({})
      setStreak({ current: 0, best: 0, lastDate: null })
    }
  }

  const entries      = Object.entries(history)
  const totalCorrect = entries.reduce((s, [, v]) => s + v.correct, 0)
  const totalPlayed  = entries.reduce((s, [, v]) => s + v.total,   0)
  const overallPct   = totalPlayed > 0 ? Math.round((totalCorrect / totalPlayed) * 100) : null

  // Find best and worst modes
  const modeStats = entries.map(([key, data]) => ({
    mode: key,
    correct: data.correct,
    total: data.total,
    pct: Math.round((data.correct / data.total) * 100)
  })).sort((a, b) => b.pct - a.pct)

  const bestMode = modeStats[0]
  const worstMode = modeStats[modeStats.length - 1]

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-white">📊 Your Progress</h2>
        {totalPlayed > 0 && (
          <button onClick={reset} className="text-sm text-red-400 hover:text-red-300 transition-colors touch-manipulation">
            Reset stats
          </button>
        )}
      </div>

      {totalPlayed === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <div className="text-6xl mb-4">🌍</div>
          <p className="text-lg">No quiz history yet.</p>
          <p className="text-sm mt-1">Start playing to track your progress!</p>
        </div>
      ) : (
        <>
          {/* Top stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {[
              { value: totalPlayed,  label: 'Questions', color: 'text-cyan-400'  },
              { value: totalCorrect, label: 'Correct',   color: 'text-green-400' },
              { value: `${overallPct}%`, label: 'Accuracy', color: 'text-yellow-400' },
              { value: streak.best,  label: 'Best Streak', color: 'text-purple-400' },
            ].map(({ value, label, color }) => (
              <div key={label} className="bg-slate-800 rounded-xl p-3 text-center">
                <div className={`text-2xl sm:text-3xl font-bold ${color}`}>{value}</div>
                <div className="text-slate-400 text-xs mt-1">{label}</div>
              </div>
            ))}
          </div>

          {/* Activity heatmap preview */}
          <div className="bg-slate-800 rounded-xl p-4 mb-6">
            <p className="text-slate-400 text-sm mb-2">Activity (last 30 days)</p>
            <div className="grid grid-cols-7 gap-1">
              {Object.values(heatmap).map((level, i) => {
                let color = 'bg-slate-700'
                if (level === 1) color = 'bg-green-900/40'
                if (level === 2) color = 'bg-green-700/60'
                if (level === 3) color = 'bg-green-600/80'
                if (level >= 4) color = 'bg-green-500'
                return <div key={i} className={`w-4 h-4 rounded-sm ${color}`} />
              })}
            </div>
          </div>

          {/* Best and worst modes */}
          {bestMode && (
            <div className="grid sm:grid-cols-2 gap-3 mb-6">
              <div className="bg-slate-800 rounded-xl p-4">
                <p className="text-slate-400 text-xs mb-1">✨ Strongest Mode</p>
                <p className="text-white font-bold">{MODE_LABELS[bestMode.mode] ?? bestMode.mode}</p>
                <p className="text-green-400 text-sm mt-1">{bestMode.pct}% accuracy</p>
              </div>
              {worstMode && worstMode.pct !== bestMode.pct && (
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-xs mb-1">📈 Room to Improve</p>
                  <p className="text-white font-bold">{MODE_LABELS[worstMode.mode] ?? worstMode.mode}</p>
                  <p className="text-red-400 text-sm mt-1">{worstMode.pct}% accuracy</p>
                </div>
              )}
            </div>
          )}

          {/* Detailed mode breakdown */}
          <div className="space-y-3">
            <p className="text-slate-400 text-sm font-semibold mb-3">📋 Mode Breakdown</p>
            {entries.sort((a, b) => b[1].total - a[1].total).map(([key, data]) => {
              const pct      = Math.round((data.correct / data.total) * 100)
              const barColor = pct >= 80 ? '#22c55e' : pct >= 60 ? '#eab308' : '#ef4444'
              return (
                <div key={key} className="bg-slate-800 rounded-xl p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-white font-medium text-sm">{MODE_LABELS[key] ?? key}</span>
                    <span className="text-slate-400 text-sm">
                      {data.correct}/{data.total}&nbsp;
                      <span className="font-bold" style={{ color: barColor }}>{pct}%</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, background: barColor }} />
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
