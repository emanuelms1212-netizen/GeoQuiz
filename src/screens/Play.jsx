import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import MapQuiz from '../modes/MapQuiz.jsx'
import FindQuiz from '../modes/FindQuiz.jsx'
import CapitalQuiz from '../modes/CapitalQuiz.jsx'
import FlagQuiz from '../modes/FlagQuiz.jsx'
import PopulationQuiz from '../modes/PopulationQuiz.jsx'
import IdentifyCountry from '../modes/IdentifyCountry.jsx'
import LandmarkQuiz from '../modes/LandmarkQuiz.jsx'
import TriviaQuiz from '../modes/TriviaQuiz.jsx'
import BordersQuiz from '../modes/BordersQuiz.jsx'
import TerritoryQuiz from '../modes/TerritoryQuiz.jsx'
import { gameName, levelName, roundName } from '../game/modes.js'
import { shortArea } from '../game/areas.js'
import { isState } from '../game/states.js'
import { sidesOf, turnOf } from '../game/match.js'
import { countryMeant } from '../game/questions.js'
import { LIVES, RUSH_MS, timeOf, totalOf } from '../game/round.js'
import { useRound } from '../game/useRound.js'
import { GOAL } from '../lib/review.js'
import { clockTime } from '../utils/quiz.js'
import { calmMotion, setSettings, useSettings } from '../lib/settings.js'
import { Pips } from '../parts/bits.jsx'
import { Close, Cross, Heart, SoundOff, SoundOn, Tick } from '../parts/Icons.jsx'
import Results from './Results.jsx'
import MatchResults from './MatchResults.jsx'

const STAGES = { map: MapQuiz, find: FindQuiz, capital: CapitalQuiz, flag: FlagQuiz, population: PopulationQuiz, identify: IdentifyCountry, landmark: LandmarkQuiz, trivia: TriviaQuiz, borders: BordersQuiz, territory: TerritoryQuiz }
/** Map questions keep one map on screen, so the camera can travel from place to place. */
const stageKey = (q, n) => (isState(q.id) ? 'usa' : ['map', 'find', 'borders'].includes(q.mode) || q.kind === 'map' ? q.mode : n)

export default function Play({ first, data, model, usa, onExit, onAgain, onReview, onSetup }) {
  const { round: r, submit, advance, finish, clock, notes, live } = useRound(data, first)
  const { sound, autoNext } = useSettings()
  const [ready, setReady] = useState(-1)
  const onReady = useCallback(() => setReady(live.current.n), [live])
  const history = useMemo(() => {     // countries already answered in this round, for the map
    if (r.review || r.match || r.mode !== 'find') return []
    const at = id => id.split('|')[0], missed = new Set(r.missed.map(m => at(m.id))), upTo = r.phase === 'ask' ? r.marks.length : r.marks.length - 1
    return r.asked.slice(0, Math.max(0, upTo)).map(id => ({ id: at(id), right: !missed.has(at(id)) }))
  }, [r.marks.length, r.phase, r.mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const told = r.phase === 'told', over = r.phase === 'over', q = r.q
  const waits = q?.mode === 'landmark'
  const running = !over && (!waits || ready === r.n)
  useEffect(() => clock(running), [clock, running])

  // iPhones lay the keyboard over the page instead of shrinking it, so follow the part that can be seen.
  useEffect(() => {
    const v = window.visualViewport, root = document.documentElement; if (!v) return
    const fit = () => { const up = v.scale < 1.05 && window.innerHeight - v.height > 140 && document.activeElement?.id === 'answer'; root.classList.toggle('kb', up); root.style.setProperty('--seen', up ? `${v.height}px` : '100dvh'); root.style.setProperty('--slid', up ? `${v.offsetTop}px` : '0px') }
    v.addEventListener('resize', fit); v.addEventListener('scroll', fit); document.addEventListener('focusin', fit); document.addEventListener('focusout', fit)
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); document.removeEventListener('focusin', fit); document.removeEventListener('focusout', fit); root.classList.remove('kb'); root.style.removeProperty('--seen'); root.style.removeProperty('--slid') }
  }, [])

  // Right answers move on by themselves; a wrong one waits until you have read it (not in a round against the clock).
  const [held, setHeld] = useState(false)
  useEffect(() => setHeld(false), [r.n])
  const rush = (r.format === 'rush' || r.format === 'timed') && !r.review && !r.match
  const pass = r.match?.kind === 'pass'     // the device changes hands, so nothing moves on by itself
  const delay = !told || held || pass ? 0 : rush ? (r.right ? 650 : 1500) : r.right && autoNext && !r.review ? (q.mode === 'trivia' || q.fact.length > 90 ? 3600 : 2600) : 0
  useEffect(() => { if (!delay) return; const t = setTimeout(advance, delay); return () => clearTimeout(t) }, [delay, r.n, advance])

  useEffect(() => {
    const key = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.key === 'Escape') { onExit(); return }
      if (over || e.target.closest?.('input')) { return }
      if (told && (e.key === 'Enter' || e.key === ' ')) { if (!e.target.closest?.('a')) { e.preventDefault(); advance() } return }
      const o = !told && !q.typed && !q.reveal && q.options?.[+e.key - 1]; if (o) submit(o)
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [told, over, q, advance, submit, onExit])

  if (over && r.match) return <MatchResults round={r} onAgain={onAgain} onSetup={onSetup} onExit={onExit} />
  if (over) return <Results round={r} data={data} model={model} notes={notes} onAgain={onAgain} onExit={onExit} onReview={onReview} />

  const Stage = STAGES[q.mode], total = totalOf(r)
  return (
    <div className={`play mode-${q.mode}${told ? ' is-told' : ''}`}>
      <header className="play-top">
        <button type="button" className="icon-btn" onClick={onExit} aria-label={r.review ? 'Stop reviewing' : 'Leave the game'}><Close /></button>
        <div className="play-mid">
          <h1><span>{r.review ? 'Review' : r.match ? gameName(q.mode) : roundName(r)}</span>{r.area && !r.review && <small>{shortArea(r.area)}</small>}{(r.difficulty === 'rising' && q.level) && <span className={`level lv-${q.level}`} key={q.level}>{levelName(q.level)}</span>}</h1>
          <Pips marks={r.marks} total={total} at={r.n} />
        </div>
        {pass ? <Sides r={r} told={told} /> : <Score r={r} live={live} />}
        <button type="button" className="icon-btn" onClick={() => setSettings({ sound: !sound })} aria-label={sound ? 'Turn sound off' : 'Turn sound on'} aria-pressed={sound}>{sound ? <SoundOn /> : <SoundOff />}</button>
      </header>
      <main className="play-stage" key={stageKey(q, r.n)}>
        <Stage q={q} n={r.n} told={told} given={r.given} right={r.right} data={data} model={isState(q.id) ? usa : model} area={r.review ? null : r.area} difficulty={r.review ? (r.recall ? 'medium' : 'easy') : q.level || r.difficulty} places={r.places} terr={r.terr} history={history} onAnswer={submit} onReady={onReady} />
      </main>
      <section className="play-side">
        {q.reveal ? <Reveal key={r.n} q={q} told={told} right={r.right} onAnswer={submit} /> : q.typed ? <TypeBox key={r.n} q={q} data={data} told={told} right={r.right} given={r.given} onAnswer={submit} /> : q.options && q.mode !== 'population' ? <Options q={q} told={told} given={r.given} onAnswer={submit} n={r.n} /> : null}
        <Foot r={r} data={data} told={told} delay={delay} onNext={advance} onHold={() => setHeld(true)} onFinish={finish} review={notes.review} />
      </section>
    </div>
  )
}

function Score({ r, live }) {
  if (r.lives !== null && !r.review) return <div className="score" aria-label={`${r.lives} ${r.lives === 1 ? 'life' : 'lives'} left, ${r.correct} right`}><span className="hearts">{Array.from({ length: LIVES[r.format] || 3 }, (_, i) => <Heart key={i} on={i < r.lives} />)}</span><b>{r.correct}</b></div>
  if (r.left !== null && !r.review) return <div className="score"><Clock live={live} /><b>{r.correct}</b></div>
  if (r.format === 'timed' && !r.review) return <Stopwatch r={r} live={live} />
  return <div className="score" aria-label={`${r.correct} right out of ${r.marks.length}`}><b>{r.correct}</b><small>right</small></div>
}
/** Two players on one device: whose turn it is, and the score. */
function Sides({ r, told }) {
  const on = told ? (r.marks.length - 1) % 2 : turnOf(r)
  return <div className="sides" role="status" aria-label={`${r.match.names[on]}’s turn`}>{sidesOf(r).map((s, i) => <span key={i} className={`p${i + 1}${i === on ? ' on' : ''}`}><em>{s.name}</em><b>{s.score}</b></span>)}</div>
}
/** A Timed round: the time so far, with what the misses added. It stands still while an answer is on screen. */
function Stopwatch({ r, live }) {
  const text = useRef(null), missed = r.phase === 'told' && !r.right
  useEffect(() => { const show = () => { if (text.current) text.current.textContent = clockTime(timeOf(live.current), '') }; show(); const t = setInterval(show, 100); return () => clearInterval(t) }, [live, r])
  return <div className={`score stopwatch${missed ? ' is-hit' : ''}`} role="timer" aria-label="Your time">{missed && <em key={r.n}>+10</em>}<b ref={text} /></div>
}
function Clock({ live }) {
  const text = useRef(null), ring = useRef(null)
  useEffect(() => {
    const show = () => { const ms = live.current.left ?? 0; if (!text.current) return; text.current.textContent = Math.ceil(ms / 1000); ring.current.style.strokeDashoffset = 69.1 * (1 - ms / RUSH_MS); text.current.parentNode.classList.toggle('is-low', ms < 10000) }
    show(); const t = setInterval(show, 100); return () => clearInterval(t)
  }, [live])
  return <span className="clock" role="timer" aria-label="Seconds left"><svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" /><circle ref={ring} cx="13" cy="13" r="11" className="hand" /></svg><i ref={text} /></span>
}

function Options({ q, told, given, onAnswer, n }) {
  const long = q.options.some(o => o.length > 24) || q.mode === 'trivia'
  return (
    <div className={`options${long ? ' is-long' : ''}`} key={n}>
      {q.options.map((o, i) => {
        const state = !told ? '' : o === q.answer ? ' is-correct' : o === given ? ' is-wrong' : ' is-rest'
        return <button type="button" key={o} className={`option${state}`} disabled={told} onClick={() => onAnswer(o)}><kbd aria-hidden="true">{i + 1}</kbd><span>{o}</span>{told && o === q.answer && <Tick />}{told && o === given && o !== q.answer && <Cross />}</button>
      })}
    </div>
  )
}

/** Answering from memory when the answer cannot fairly be typed: think of it, look, and say honestly whether you had it. */
function Reveal({ q, told, right, onAnswer }) {
  const [open, setOpen] = useState(false), main = useRef(null)
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) main.current?.focus({ preventScroll: true }) }, [open])
  if (told) return <div className={`typed ${right ? 'is-correct' : 'is-wrong'}`}><b>{q.answer}</b></div>
  if (!open) return <div className="reveal"><p>Say the answer to yourself first.</p><button type="button" ref={main} className="btn btn-main" onClick={() => setOpen(true)}>Show the answer</button></div>
  return <div className="reveal"><p><b>{q.answer}</b></p><div><button type="button" ref={main} className="btn" onClick={() => onAnswer(q.answer)}>I knew it</button><button type="button" className="btn" onClick={() => onAnswer(null)}>I didn’t</button></div></div>
}
const again = days => (days <= 0 ? 'It is still due today.' : days === 1 ? 'Back tomorrow.' : `Back in ${days} days.`)

function TypeBox({ q, data, told, right, given, onAnswer }) {
  const [value, setValue] = useState(''), box = useRef(null)
  const fine = useMemo(() => typeof matchMedia !== 'function' || matchMedia('(pointer: fine)').matches, [])
  useEffect(() => { if (fine || document.body.dataset.typed) box.current?.focus({ preventScroll: true }) }, [fine])
  const go = e => { e.preventDefault(); if (value.trim() && onAnswer(value)) { document.body.dataset.typed = '1'; if (!fine) box.current?.blur() } }
  if (told) return <div className={`typed ${right ? 'is-correct' : 'is-wrong'}`}>{!right && given && <s>{given}</s>}<b>{right && q.any ? countryMeant(q, given, data)?.name || q.answer : q.answer}</b></div>
  return (
    <form className="type" onSubmit={go}>
      <label className="sr" htmlFor="answer">Your answer</label>
      <input id="answer" ref={box} value={value} onChange={e => setValue(e.target.value)} placeholder="Type your answer" autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="go" maxLength={60} />
      <button type="submit" className="btn btn-main" disabled={!value.trim()}>Answer</button>
      <button type="button" className="btn btn-quiet" onClick={() => onAnswer(null)}>I don’t know</button>
    </form>
  )
}

const PRAISE = ['Right.', 'Yes.', 'Correct.', 'That’s it.', 'Exactly.']
function Foot({ r, data, told, delay, onNext, onHold, onFinish, review }) {
  const q = r.q, pass = r.match?.kind === 'pass', last = totalOf(r) !== null && r.marks.length >= totalOf(r) || r.lives === 0
  const next = useRef(null)
  useLayoutEffect(() => { if (told && matchMedia('(pointer: fine)').matches) next.current?.focus({ preventScroll: true }) }, [told])
  const line = !told ? null
    : r.review && r.style === 'spaced' ? (r.right ? `Right. ${again(review?.days ?? 1)}` : `It was ${q.c}. It comes back soon.`)
    : r.review ? (r.right ? (review?.ok >= GOAL ? 'Learned. It leaves the list.' : 'Right. Once more another time and it is yours.') : `It was ${q.c}.`)
      : (r.right ? (r.streak >= 3 && !pass ? `${r.streak} in a row` : PRAISE[r.n % PRAISE.length]) : r.given === null ? `It is ${q.c}.` : q.mode === 'find' ? `That was ${data.placeById.get(r.given)?.name}.` : `It was ${q.c}.`) + (r.format === 'timed' && !r.right && !r.review ? ' 10 seconds added.' : '')
  return (
    <div className={`foot${told ? (r.right ? ' is-correct' : ' is-wrong') : ''}`}>
      <div className="foot-text" role="status" aria-live="polite" onClick={told && delay ? onHold : undefined}>
        {told ? <><strong className={r.right && r.streak >= 3 && !pass ? 'is-hot' : ''}>{line}</strong>{q.fact && <p>{q.fact}</p>}</>
          : r.format === 'endless' && !r.review && r.marks.length > 0 ? <button type="button" className="btn btn-quiet" onClick={onFinish}>Finish here</button>
            : q.mode === 'find' ? <p className="dim">Pinch or scroll to zoom. Only a clear tap counts.</p> : null}
      </div>
      {told && <button type="button" ref={next} className="btn btn-main btn-next" onClick={onNext}>{last ? 'Finish' : pass ? `${r.match.names[turnOf(r)]}’s turn` : 'Next'}{delay > 0 && !calmMotion() && <i style={{ animationDuration: `${delay}ms` }} />}</button>}
    </div>
  )
}
