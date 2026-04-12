import { useState } from 'react'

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

export default function HistoryMode() {
  const [history, setHistory] = useState(readHistory)

  function reset() {
    if (window.confirm('Reset all quiz stats? This cannot be undone.')) {
      localStorage.removeItem('geoQuizHistory')
      setHistory({})
    }
  }

  const entries      = Object.entries(history)
  const totalCorrect = entries.reduce((s, [, v]) => s + v.correct, 0)
  const totalPlayed  = entries.reduce((s, [, v]) => s + v.total,   0)
  const overallPct   = totalPlayed > 0 ? Math.round((totalCorrect / totalPlayed) * 100) : null

  return (
    <div className="max-w-2xl mx-auto w-full px-1">
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-xl font-bold text-white">📊 Your History</h2>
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
          <div className="grid grid-cols-3 gap-3 mb-6">
            {[
              { value: totalPlayed,  label: 'Questions', color: 'text-cyan-400'  },
              { value: totalCorrect, label: 'Correct',   color: 'text-green-400' },
              { value: `${overallPct}%`, label: 'Accuracy', color: 'text-yellow-400' },
            ].map(({ value, label, color }) => (
              <div key={label} className="bg-slate-800 rounded-xl p-4 text-center">
                <div className={`text-2xl sm:text-3xl font-bold ${color}`}>{value}</div>
                <div className="text-slate-400 text-xs mt-1">{label}</div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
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
