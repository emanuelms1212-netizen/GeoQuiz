import { useState, useEffect, Component } from 'react'
import { DifficultyProvider } from './context/DifficultyContext'
import { preloadAll } from './utils/questionLoader'
import Navbar from './components/Navbar'
import MapQuiz from './modes/MapQuiz'
import CapitalQuiz from './modes/CapitalQuiz'
import FlagQuiz from './modes/FlagQuiz'
import PopulationQuiz from './modes/PopulationQuiz'
import IdentifyCountry from './modes/IdentifyCountry'
import LandmarkQuiz from './modes/LandmarkQuiz'
import TriviaQuiz from './modes/TriviaQuiz'
import HistoryMode from './modes/HistoryMode'

const MODES = [
  { id: 'map',        label: '🗺 Map'        },
  { id: 'capital',    label: '🏙 Capitals'   },
  { id: 'flag',       label: '🏳 Flags'      },
  { id: 'population', label: '👥 Population' },
  { id: 'identify',   label: '🔍 Identify'   },
  { id: 'landmark',   label: '🏛 Landmarks'  },
  { id: 'trivia',     label: '🌐 Trivia'     },
  { id: 'history',    label: '📊 History'    },
]

const COMPONENTS = {
  map:        MapQuiz,
  capital:    CapitalQuiz,
  flag:       FlagQuiz,
  population: PopulationQuiz,
  identify:   IdentifyCountry,
  landmark:   LandmarkQuiz,
  trivia:     TriviaQuiz,
  history:    HistoryMode,
}

/** Catches any unhandled React render errors and shows a friendly message */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('[GeoQuiz] Render error:', error, info) }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
          <span className="text-4xl mb-4">⚠️</span>
          <h2 className="text-white font-bold text-lg mb-2">Something went wrong</h2>
          <p className="text-slate-400 text-sm mb-6">{String(this.state.error.message || this.state.error)}</p>
          <button
            onClick={() => { this.setState({ error: null }); window.location.reload() }}
            className="px-6 py-3 bg-cyan-500 text-white rounded-xl font-semibold touch-manipulation"
          >
            Reload App
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const [activeMode, setActiveMode] = useState('capital')
  const ActiveComponent = COMPONENTS[activeMode]

  useEffect(() => { preloadAll() }, [])

  return (
    <ErrorBoundary>
      <DifficultyProvider>
        <div style={{ background: '#0f172a', minHeight: '100dvh' }}>
          <Navbar modes={MODES} activeMode={activeMode} onSelect={setActiveMode} />
          <main className="max-w-2xl mx-auto py-6 px-3 sm:px-4 pb-safe">
            <ErrorBoundary key={activeMode}>
              <ActiveComponent key={activeMode} />
            </ErrorBoundary>
          </main>
        </div>
      </DifficultyProvider>
    </ErrorBoundary>
  )
}
