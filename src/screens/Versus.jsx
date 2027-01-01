import { useState } from 'react'
import { acceptChallenge, count, COUNTS, getSetup, NAME_MAX, saveSetup } from '../game/match.js'
import { findKind, LEVELS, levelName, MODES, roundName } from '../game/modes.js'
import { areaOf, AREAS } from '../game/areas.js'
import { playable } from '../game/questions.js'
import { setSettings, useSettings } from '../lib/settings.js'
import { Pips, Segmented } from '../parts/bits.jsx'

const KINDS = [{ id: 'pass', name: 'One device' }, { id: 'link', name: 'Send a link' }]
const KIND_NOTE = { pass: 'Take turns on this device. You both get the same games at the same level.', link: 'Play first, then send your friend a link to the same questions.' }
const Name = ({ label, value, onChange, hint }) => <label className="name"><span>{label}</span><input value={value} onChange={e => onChange(e.target.value)} maxLength={NAME_MAX} placeholder={hint} autoComplete="off" spellCheck={false} /></label>

/** Setting up a game against a friend. */
export default function Versus({ data, saved, onStart, onResume }) {
  const [s, setS] = useState(getSetup), { places, terr, area: where, finds } = useSettings(), area = areaOf(where)
  const open = m => m === 'mixed' || playable(m, area, data, { terr }), mode = open(s.mode) ? s.mode : 'mixed'
  const set = patch => setS(old => { const next = { ...old, ...patch }; saveSetup(next); return next }), pass = s.kind === 'pass'
  const name = i => v => set({ names: s.names.map((n, k) => (k === i ? v : n)) })
  return (
    <main className="versus">
      <header className="page-head"><div><h1>Play a friend</h1><p>{KIND_NOTE[s.kind]}</p></div></header>
      {saved && <section className="resume"><div><b>{saved.match.kind === 'pass' ? saved.match.names.join(' and ') : [roundName(saved), saved.area].filter(Boolean).join(', ')}</b><span>Question {Math.min(saved.marks.length + 1, saved.queue.length)} of {saved.queue.length}</span></div><button type="button" className="btn btn-main" onClick={onResume}>Continue</button></section>}
      <div className="versus-form">
        <Segmented label="How to play" options={KINDS} value={s.kind} onChange={kind => set({ kind })} />
        <div className="names">{pass ? <><Name label="First player" hint="Player 1" value={s.names[0]} onChange={name(0)} /><Name label="Second player" hint="Player 2" value={s.names[1]} onChange={name(1)} /></> : <Name label="Your name" hint="So your friend knows who it is" value={s.names[0]} onChange={name(0)} />}</div>
        <div><h2>Game</h2><div className="chips">{[{ id: 'mixed', name: 'Mixed' }, ...MODES].map(m => <button type="button" key={m.id} className={mode === m.id ? 'on' : ''} aria-pressed={mode === m.id} disabled={!open(m.id)} onClick={() => set({ mode: m.id })}>{m.name}</button>)}</div></div>
        <div><h2>Where</h2><Segmented label="Where to play" options={AREAS} value={where} onChange={area => setSettings({ area })} /></div>
        <div><h2>Difficulty</h2><Segmented label="Difficulty" options={LEVELS} value={s.difficulty} onChange={difficulty => set({ difficulty })} /></div>
        <div><h2>{pass ? 'Questions each' : 'Questions'}</h2><Segmented label="Questions" options={COUNTS.map(n => ({ id: n, name: String(n) }))} value={s.count} onChange={n => set({ count: n })} /></div>
        {places !== 'countries' && <p className="dim">Territories are included, as you chose on the Play page.</p>}
        {finds !== 'countries' && ['map', 'find', 'mixed'].includes(mode) && <p className="dim">{mode === 'mixed' ? 'Map Quiz and Find It ask about' : `${roundName({ mode })} asks about`} {findKind(finds).name.toLowerCase()}, as you chose on the Play page.</p>}
        <button type="button" className="btn btn-main btn-start" onClick={() => onStart(s)}>Start</button>
      </div>
    </main>
  )
}

/** Where a challenge link lands: the invitation, or both results if it has been answered. */
export function Duel({ challenge: c, data, onStart, onHome }) {
  const [name, setName] = useState(() => getSetup().names[0]), [a, b] = c.players, total = c.queue.length
  const about = [roundName(c), c.area, levelName(c.difficulty), `${total} questions`].filter(Boolean).join(', ')
  if (b) return <main className="versus"><p className="ask">{about}</p><Scoreboard sides={c.players} /><button type="button" className="btn btn-main" onClick={onHome}>All games</button></main>
  return (
    <main className="versus">
      <header className="page-head"><div><h1>{a.name} challenges you</h1><p>{about}. You get the same questions.</p></div></header>
      <p className="target-score"><b>{count(a.marks)}</b><span>is the score to beat</span></p>
      <div className="versus-form">
        <Name label="Your name" hint="You" value={name} onChange={setName} />
        <button type="button" className="btn btn-main btn-start" onClick={() => { const s = getSetup(); saveSetup({ ...s, names: [name, s.names[1]] }); onStart(acceptChallenge(c, name, data)) }}>Start</button>
        <button type="button" className="btn btn-quiet" onClick={onHome}>Not now</button>
      </div>
    </main>
  )
}

/** Two players, their scores and every answer. */
export function Scoreboard({ sides }) {
  const [a, b] = sides.map(s => count(s.marks)), won = a === b ? null : a > b ? 0 : 1
  return (
    <section className="board">
      <h1>{won === null ? 'It’s a draw' : `${sides[won].name} wins`}</h1>
      <div className="board-sides">{sides.map((s, i) => <div key={i} className={`side p${i + 1}${won === i ? ' is-winner' : ''}`}><b>{count(s.marks)}</b><span>{s.name}</span><Pips marks={s.marks} total={s.marks.length} at={-1} /></div>)}</div>
    </section>
  )
}
