import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadGame, loadMap } from './utils/questionLoader.js'
import { readMisses } from './utils/questionSelector.js'
import { describe } from './game/questions.js'
import { modeById } from './game/modes.js'
import { revive, start } from './game/round.js'
import { SAVED } from './game/useRound.js'
import * as Review from './lib/review.js'
import { splitHard } from './lib/progress.js'
import { getSettings, setSettings, useSettings } from './lib/settings.js'
import { play, wakeSound } from './lib/sound.js'
import { read, remove } from './lib/store.js'
import { settle } from './lib/update.js'
import { Trouble } from './parts/bits.jsx'
import * as I from './parts/Icons.jsx'
import Home from './screens/Home.jsx'
import Play from './screens/Play.jsx'
import ReviewHome from './screens/ReviewHome.jsx'
import Atlas from './screens/Atlas.jsx'
import HistoryMode from './modes/HistoryMode.jsx'

/** Catches any unhandled React render errors and shows a friendly message */
class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('[GeoQuiz] Render error:', error, info) }
  render() {
    if (!this.state.error) return this.props.children
    // the round in progress is what most likely caused it, so do not walk back into it
    return <Trouble title="Something went wrong" text="Your scores are safe. The round you were playing was closed." onRetry={() => { remove(SAVED); location.hash = '#/'; location.reload() }} />
  }
}

const parse = () => { const [page = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { page: page === 'play' && !modeById[arg] ? '' : page, arg } }
let deep = 0      // how many screens we opened ourselves, so leaving can go back instead of forward

function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => { const f = () => setRoute(parse()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const open = useCallback(to => { if (location.hash !== `#/${to}`) { deep++; location.hash = `#/${to}` } }, [])
  const swap = useCallback(to => { history.replaceState(null, '', `#/${to}`); setRoute(parse()) }, [])
  const leave = useCallback(() => { if (deep > 0) { deep--; history.back() } else swap('') }, [swap])
  return { route, open, swap, leave }
}

export default function App() {
  return <ErrorBoundary><Game /></ErrorBoundary>
}

function Game() {
  const { route, open, swap, leave } = useRoute(), { page, arg } = route
  const [data, setData] = useState(null), [model, setModel] = useState(null), [fault, setFault] = useState(null), [mapFault, setMapFault] = useState(false)
  const [session, setSession] = useState(null), [, redraw] = useState(0)
  const reviewOnly = useRef(null), serial = useRef(0)
  const { sound } = useSettings()

  const load = useCallback(() => {
    setFault(null); setMapFault(false); splitHard()
    loadGame().then(d => { Review.importOld(readMisses(), describe(d)); setData(d) }).catch(setFault)
    loadMap().then(setModel).catch(() => setMapFault(true))
  }, [])
  useEffect(load, [load])
  useEffect(() => { const wake = () => wakeSound(); window.addEventListener('pointerdown', wake, { passive: true }); window.addEventListener('keydown', wake); return () => { window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake) } }, [])

  const begin = useCallback(first => setSession({ id: ++serial.current, first }), [])
  const newRound = useCallback(mode => { const { difficulty, format } = getSettings(); begin(start({ mode, difficulty, format }, data)) }, [begin, data])
  const startReview = useCallback(filter => { const queue = Review.session(filter).map(m => ({ mode: m.mode, id: m.id })).filter(m => describe(data)(m.mode, m.id)); if (queue.length) { begin(start({ mode: 'review', difficulty: 'medium', format: 'ten', review: true, queue }, data)); return true } return false }, [begin, data])

  // Arriving at a game without a round (a refresh, or the forward button): pick up where it stopped.
  useEffect(() => {
    if (!data) return
    const fits = session && (page === 'play' ? !session.first.review && session.first.mode === arg : page === 'practice' && session.first.review)
    if (page === 'play' && !fits) { const saved = revive(read(SAVED, null), data); if (saved?.mode === arg) begin(saved); else newRound(arg) }
    else if (page === 'practice' && !fits) { if (!startReview({ only: reviewOnly.current })) swap('review') }
    else if (page !== 'play' && page !== 'practice' && session) setSession(null)
    if (page === '') settle()
    if (page !== 'play' && page !== 'practice') window.scrollTo(0, 0)
    document.body.dataset.page = page || 'home'
  }, [page, arg, data, session, begin, newRound, startReview, swap])

  const saved = useMemo(() => { const r = data && !session && page === '' ? revive(read(SAVED, null), data) : null; return r?.marks.length ? r : null }, [data, session, page, serial.current]) // eslint-disable-line react-hooks/exhaustive-deps

  if (fault) return <Trouble title="The questions did not load" text="Check your connection. After the first visit the game also works offline." onRetry={load} />
  if (!data) return <Splash />

  const needsMap = page === 'atlas' || (session && ['map', 'find'].includes(session.first.mode)) || (page === 'practice' && session?.first.queue.some(q => q.mode === 'map' || q.mode === 'find'))
  if (needsMap && !model) return mapFault ? <Trouble title="The map did not load" text="Every other game still works. After one successful visit the map works offline too." onRetry={load} onHome={() => swap('')} /> : <Splash />

  const toReview = (only, again) => { reviewOnly.current = only; if (again) { if (startReview({ only })) return } setSession(null); swap('review') }
  if (page === 'play' || page === 'practice') return session && <Play key={session.id} first={session.first} data={data} model={model} onExit={leave} onAgain={() => { play('tap'); newRound(session.first.mode) }} onReview={toReview} />
  if (page === 'atlas') return <Atlas data={data} model={model} onExit={leave} />

  const waiting = Review.due().length
  const tab = (to, name, Icon, n) => <button type="button" className={page === to ? 'on' : ''} aria-current={page === to ? 'page' : undefined} onClick={() => { if (to === 'review') reviewOnly.current = null; if (page === to) { redraw(x => x + 1); window.scrollTo(0, 0) } else if (to === '') { deep = 0; location.hash = '#/' } else page ? swap(to) : open(to) }}><Icon /><span>{name}</span>{n > 0 && <i>{n > 99 ? '99+' : n}</i>}</button>
  return (
    <div className="shell">
      <header className="top">
        <span className="brand">Geo<b>Quiz</b></span>
        <nav aria-label="Main">{tab('', 'Play', I.Play)}{tab('review', 'Review', I.Review, waiting)}{tab('you', 'Progress', I.You)}</nav>
        <button type="button" className="icon-btn" onClick={() => setSettings({ sound: !sound })} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>{sound ? <I.SoundOn /> : <I.SoundOff />}</button>
      </header>
      {page === 'review' ? <ReviewHome key={String(reviewOnly.current)} only={reviewOnly.current} onAll={() => { reviewOnly.current = null; redraw(x => x + 1) }} onHome={() => swap('')} onStart={f => { if (startReview(f)) open('practice') }} />
        : page === 'you' ? <HistoryMode data={data} model={model} onAtlas={() => open('atlas')} onReset={() => redraw(x => x + 1)} />
          : <Home data={data} model={model} saved={saved} onAtlas={() => open('atlas')}
              onPlay={mode => { play('tap'); newRound(mode); open(`play/${mode}`) }} onResume={() => { begin(saved); open(`play/${saved.mode}`) }} onDrop={() => { remove(SAVED); redraw(x => x + 1); serial.current++ }} />}
    </div>
  )
}
const Splash = () => <div className="splash" role="status"><span className="brand">Geo<b>Quiz</b></span><span className="loader" /><span className="sr">Loading</span></div>
