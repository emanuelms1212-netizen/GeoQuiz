import { useState, useEffect } from 'react'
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

export default function App() {
  const [activeMode, setActiveMode] = useState('capital')
  const ActiveComponent = COMPONENTS[activeMode]

  // Warm all data caches on first render so modes feel instant
  useEffect(() => { preloadAll() }, [])

  return (
    <DifficultyProvider>
      <div style={{ background: '#0f172a', minHeight: '100vh', minHeight: '100dvh' }}>
        <Navbar modes={MODES} activeMode={activeMode} onSelect={setActiveMode} />
        <main className="max-w-2xl mx-auto py-6 px-3 sm:px-4">
          <ActiveComponent key={activeMode} />
        </main>
      </div>
    </DifficultyProvider>
  )
}
