import { useDifficulty } from '../context/DifficultyContext'

const DIFF_STYLES = {
  easy:   { active: 'bg-green-500 text-white',  label: '🟢 Easy'   },
  medium: { active: 'bg-yellow-500 text-white', label: '🟡 Med'    },
  hard:   { active: 'bg-red-500 text-white',    label: '🔴 Hard'   },
}

export default function Navbar({ modes, activeMode, onSelect }) {
  const { difficulty, setDifficulty } = useDifficulty()

  return (
    <nav
      style={{
        background: '#1e293b',
        /* Push content below the notch on iPhones */
        paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
      }}
      className="sticky top-0 z-50 shadow-lg border-b border-slate-700/60"
    >
      {/* Title + difficulty selector */}
      <div className="flex items-center justify-between px-3 pb-1 gap-2">
        <span className="text-base font-bold text-white tracking-tight select-none whitespace-nowrap">
          🌍 <span className="text-cyan-400">Geo</span>Quiz
        </span>
        <div className="flex rounded-lg overflow-hidden border border-slate-600 text-xs shrink-0">
          {Object.entries(DIFF_STYLES).map(([d, s]) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`px-2 sm:px-3 py-1 font-semibold transition-colors touch-manipulation ${
                difficulty === d ? s.active : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1.5 px-3 pb-2 overflow-x-auto scrollbar-hide">
        {modes.map(mode => (
          <button
            key={mode.id}
            onClick={() => onSelect(mode.id)}
            className={`whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium transition-colors touch-manipulation shrink-0 ${
              activeMode === mode.id
                ? 'bg-cyan-500 text-white shadow-sm'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white'
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
