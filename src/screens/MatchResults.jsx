import { useEffect, useMemo, useState } from 'react'
import { count, linkFor, sidesOf } from '../game/match.js'
import { levelName, roundName } from '../game/modes.js'
import { play } from '../lib/sound.js'
import { Pips } from '../parts/bits.jsx'
import ShareScore from '../parts/ShareScore.jsx'
import { Missed } from './Results.jsx'
import { Scoreboard } from './Versus.jsx'

const about = r => [roundName(r), r.area, levelName(r.difficulty)].filter(Boolean).join(', ')
export default function MatchResults({ round: r, onAgain, onSetup, onExit }) {
  const { match: m } = r, pass = m.kind === 'pass', done = r.marks.length === r.queue.length
  const sides = pass ? sidesOf(r) : m.rival ? [m.rival, { name: m.name, marks: r.marks }] : null
  useEffect(() => { play('finish'); window.scrollTo(0, 0) }, [])
  return (
    <main className="results">
      <section className="res-main">
        <p className="ask">{about(r)}</p>
        {sides ? <Scoreboard sides={sides} /> : <><div className="res-score">{r.correct}<small>/{r.queue.length}</small></div><h1>Now it’s your friend’s turn</h1><p className="res-line">Send the link. They get the same questions and try to beat your score.</p><Pips marks={r.marks} total={r.queue.length} at={-1} /></>}
        <div className="res-actions">
          {!pass && done && <Share round={r} />}
          {!m.rival && <button type="button" className={pass ? 'btn btn-main' : 'btn'} onClick={onAgain}>{pass ? 'Rematch' : 'Play a new set'}</button>}
          {pass && done && <ShareScore round={r} />}
          <button type="button" className="btn" onClick={onSetup}>{m.rival ? 'Challenge someone' : 'Change the game'}</button>
          <button type="button" className="btn btn-quiet" onClick={onExit}>All games</button>
        </div>
      </section>
      <section className="res-more"><Missed round={r} title="Worth another look" /></section>
    </main>
  )
}

function Share({ round: r }) {
  const [note, setNote] = useState(''), url = useMemo(() => linkFor(r), [r]), score = count(r.marks), n = r.queue.length, back = !!r.match.rival
  const text = back ? `I got ${score} of ${n} on your GeoQuiz challenge.` : `I got ${score} of ${n} on GeoQuiz (${about(r)}). Can you beat me?`
  const copy = async () => { try { await navigator.clipboard.writeText(url); setNote('Link copied.') } catch { setNote('Copy the link below.') } }
  const send = async () => {
    if (!navigator.share) return copy()
    try { await navigator.share({ text, url }) } catch (e) { if (e?.name !== 'AbortError') copy() }
  }
  return (
    <div className="share">
      <button type="button" className="btn btn-main" onClick={send}>{back ? `Send ${r.match.rival.name} your result` : 'Send the challenge'}</button>
      <div className="share-link"><input readOnly value={url} aria-label="The link" onFocus={e => e.target.select()} /><button type="button" className="btn" onClick={copy}>Copy</button></div>
      <p className="dim" role="status">{note}</p>
    </div>
  )
}
