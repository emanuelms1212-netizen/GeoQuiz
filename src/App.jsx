import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadGame, loadMap, loadStates } from './utils/questionLoader.js'
import { readMisses } from './utils/questionSelector.js'
import { describe, inUSA, playable } from './game/questions.js'
import { areaOf } from './game/areas.js'
import { isState } from './game/states.js'
import { modeById, ON_MAP } from './game/modes.js'
import { decode, startMatch, getSetup } from './game/match.js'
import { revive, start } from './game/round.js'
import { SAVED, SAVED_MATCH } from './game/useRound.js'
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
import Versus, { Duel } from './screens/Versus.jsx'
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
    return <Trouble title="Something went wrong" text="Your scores are safe. The round you were playing was closed." onRetry={() => { remove(SAVED, SAVED_MATCH); location.hash = '#/'; location.reload() }} />
  }
}

const parse = () => { const [page = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { page: page === 'play' && !modeById[arg] ? '' : page, arg } }
const inGame = page => page === 'play' || page === 'practice' || page === 'match'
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
  const [data, setData] = useState(null), [model, setModel] = useState(null), [usa, setUsa] = useState(null), [fault, setFault] = useState(null), [mapFault, setMapFault] = useState(false)
  const [session, setSession] = useState(null), [, redraw] = useState(0)
  const reviewOnly = useRef(null), lastReview = useRef(null), serial = useRef(0)
  const { sound, finds } = useSettings()

  const load = useCallback(() => {
    setFault(null); setMapFault(false); splitHard()
    loadGame().then(d => { Review.importOld(readMisses(), describe(d)); setData(d) }).catch(setFault)
    loadMap().then(setModel).catch(() => setMapFault(true))
  }, [])
  useEffect(load, [load])
  useEffect(() => { const wake = () => wakeSound(); window.addEventListener('pointerdown', wake, { passive: true }); window.addEventListener('keydown', wake); return () => { window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake) } }, [])

  const begin = useCallback(first => setSession({ id: ++serial.current, first }), [])
  const newRound = useCallback(mode => { const { difficulty, format, places, terr, area, finds } = getSettings(); begin(start({ mode, difficulty, format, places, terr, area: areaOf(area), finds }, data)) }, [begin, data])
  const startReview = useCallback(filter => { lastReview.current = filter; const queue = Review.session(filter).map(m => ({ mode: m.mode, id: m.id })).filter(m => describe(data)(m.mode, m.id)); if (queue.length) { begin(start({ mode: 'review', difficulty: 'medium', format: 'ten', review: true, queue, recall: !!filter.recall, style: filter.style }, data)); return true } return false }, [begin, data])

  // The map of the USA is only fetched by those who play it: as soon as it is chosen, or when a round turns out to need it.
  const needsUsa = !!session && (inUSA(session.first.finds) || session.first.queue.some(q => isState(q.id)))
  useEffect(() => { if ((needsUsa || inUSA(finds)) && !usa && !mapFault) loadStates().then(setUsa).catch(() => setMapFault(true)) }, [needsUsa, finds, usa, mapFault])

  // Arriving at a game without a round (a refresh, or the forward button): pick up where it stopped.
  useEffect(() => {
    if (!data) return
    const fits = session && (page === 'play' ? !session.first.review && !session.first.match && session.first.mode === arg : page === 'match' ? !!session.first.match : page === 'practice' && session.first.review)
    if (page === 'play' && !fits) { const saved = revive(read(SAVED, null), data); if (saved?.mode === arg) begin(saved); else newRound(arg) }
    else if (page === 'practice' && !fits) { const { reviewSize: size, reviewTopics: topics, reviewStyle: style, recall } = getSettings(), f = { only: reviewOnly.current, size, style, recall }; if (!startReview({ ...f, topics }) && !startReview(f)) swap('review') }
    else if (page === 'match' && !fits) { const saved = savedMatch(data); if (saved) begin(saved); else swap('versus') }
    // a round begins a moment before the address changes: do not take it for one that was left
    else if (!inGame(page) && !inGame(parse().page) && session) setSession(null)
    if (page === '') settle()
    if (!inGame(page)) window.scrollTo(0, 0)
    document.body.dataset.page = page || 'home'
  }, [page, arg, data, session, begin, newRound, startReview, swap])

  const saved = useMemo(() => { const r = data && !session && page === '' ? revive(read(SAVED, null), data) : null; return r?.marks.length ? r : null }, [data, session, page, serial.current]) // eslint-disable-line react-hooks/exhaustive-deps

  const challenge = useMemo(() => (data && page === 'duel' ? decode(arg, data) : null), [data, page, arg])

  if (fault) return <Trouble title="The questions did not load" text="Check your connection. After the first visit the game also works offline." onRetry={load} />
  if (!data) return <Splash />

  const needsMap = page === 'atlas' || (session && inGame(page) && (ON_MAP.includes(session.first.mode) || session.first.queue.some(q => ON_MAP.includes(q.mode))))
  if ((needsMap && !model) || (needsUsa && inGame(page) && !usa)) return mapFault ? <Trouble title="The map did not load" text="Every other game still works. After one successful visit the map works offline too." onRetry={load} onHome={() => swap('')} /> : <Splash />

  const toReview = (only, again) => { reviewOnly.current = only; if (again) { const last = { ...lastReview.current, only, ahead: false }; if (startReview(last) || startReview({ ...last, topics: [] })) return } setSession(null); swap('review') }
  if (page === 'play' || page === 'practice') return session && <Play key={session.id} first={session.first} data={data} model={model} usa={usa} onExit={leave} onAgain={() => { play('tap'); newRound(session.first.mode) }} onReview={toReview} />
  if (page === 'match') return session && <Play key={session.id} first={session.first} data={data} model={model} usa={usa} onExit={() => { deep = 0; location.hash = '#/' }} onSetup={() => swap('versus')} onAgain={() => { play('tap'); begin(startMatch(matchSetup(getSetup(), data), data)) }} />
  if (page === 'duel') return challenge ? <div className="shell"><Duel challenge={challenge} data={data} onStart={r => { play('tap'); begin(r); swap('match') }} onHome={() => swap('')} /></div>
    : <Trouble title="This challenge link does not work" text="Part of it may be missing. Ask your friend to send it again." onHome={() => swap('')} />
  if (page === 'atlas') return <Atlas data={data} model={model} at={arg} onExit={leave} />

  const waiting = Review.pool({ style: getSettings().reviewStyle }).length
  const tab = (to, name, Icon, n) => <button type="button" className={page === to ? 'on' : ''} aria-current={page === to ? 'page' : undefined} onClick={() => { if (to === 'review') reviewOnly.current = null; if (page === to) { redraw(x => x + 1); window.scrollTo(0, 0) } else if (to === '') { deep = 0; location.hash = '#/' } else page ? swap(to) : open(to) }}><Icon /><span>{name}</span>{n > 0 && <i>{n > 99 ? '99+' : n}</i>}</button>
  return (
    <div className="shell">
      <header className="top">
        <span className="brand">Geo<b>Quiz</b></span>
        <nav aria-label="Main">{tab('', 'Play', I.Play)}{tab('review', 'Review', I.Review, waiting)}{tab('you', 'Progress', I.You)}</nav>
        <button type="button" className="icon-btn" onClick={() => setSettings({ sound: !sound })} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>{sound ? <I.SoundOn /> : <I.SoundOff />}</button>
      </header>
      {page === 'review' ? <ReviewHome key={String(reviewOnly.current)} only={reviewOnly.current} onAll={() => { reviewOnly.current = null; redraw(x => x + 1) }} onHome={() => swap('')} onStart={f => { if (startReview(f)) open('practice') }} />
        : page === 'you' ? <HistoryMode data={data} model={model} view={arg} onView={v => swap(v ? `you/${v}` : 'you')} onAtlas={id => open(id ? `atlas/${id}` : 'atlas')} onReset={() => redraw(x => x + 1)} />
          : page === 'versus' ? <Versus data={data} saved={savedMatch(data)} onStart={s => { play('tap'); begin(startMatch(matchSetup(s, data), data)); open('match') }} onResume={() => { begin(savedMatch(data)); open('match') }} />
          : <Home data={data} model={model} saved={saved} onVersus={() => open('versus')} onAtlas={() => open('atlas')}
              onPlay={mode => { play('tap'); newRound(mode); open(`play/${mode}`) }} onResume={() => { begin(saved); open(`play/${saved.mode}`) }} onDrop={() => { remove(SAVED); redraw(x => x + 1); serial.current++ }} />}
    </div>
  )
}
/** A match uses the continent and the other choices from the Play page. A game its continent has too little of becomes Mixed. */
const matchSetup = (s, data) => { const { places, terr, area: where, finds } = getSettings(), area = areaOf(where); return { ...s, places, terr, area, finds, mode: s.mode === 'mixed' || playable(s.mode, area, data, { terr }) ? s.mode : 'mixed' } }
const savedMatch = data => { const r = revive(read(SAVED_MATCH, null), data); return r?.match && Array.isArray(r.queue) ? r : null }
const Splash = () => <div className="splash" role="status"><span className="brand">Geo<b>Quiz</b></span><span className="loader" /><span className="sr">Loading</span></div>
