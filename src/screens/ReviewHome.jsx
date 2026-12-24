import { useState } from 'react'
import * as Review from '../lib/review.js'
import { MODES, modeById } from '../game/modes.js'
import Flag from '../parts/Flag.jsx'

/** The list, laid out like Review in Road to Ruin: what is waiting, what is halfway, what is learned. */
export default function ReviewHome({ only, onAll, onStart, onHome }) {
  const [topic, setTopic] = useState(null)
  const list = Review.list(), all = Review.pool({ only }, list), learned = Review.learned(list)
  const topics = MODES.filter(m => all.some(x => x.mode === m.id)), at = topics.some(t => t.id === topic) ? topic : null
  const p = Review.pool({ only, topic: at }, list).sort((a, b) => b.at - a.at)
  return (
    <main className="review">
      <header className="page-head">
        <div><h1>{only ? 'Missed this round' : 'Review'}</h1>
          <p>{all.length ? 'Get one right twice and it leaves the list.' : learned ? 'You have cleared everything. Nicely done.' : 'Questions you get wrong will collect here.'}</p></div>
        {p.length > 0 ? <button type="button" className="btn btn-main" onClick={() => onStart({ only, topic: at })}>Review {p.length > Review.SESSION ? `${Review.SESSION} of ${p.length}` : p.length === 1 ? 'it' : `all ${p.length}`}</button>
          : <button type="button" className="btn btn-main" onClick={onHome}>Play a game</button>}
      </header>
      {(learned > 0 || all.length > 0) && <div className="tally"><div><b>{all.length}</b><span>Waiting</span></div><div><b>{all.filter(m => m.ok).length}</b><span>Halfway there</span></div><div><b>{learned}</b><span>Learned</span></div></div>}
      {only && <button type="button" className="btn btn-quiet" onClick={onAll}>Show the whole list</button>}
      {topics.length > 1 && <div className="chips">{[null, ...topics].map(t => <button type="button" key={t?.id || 'all'} className={at === (t?.id || null) ? 'on' : ''} aria-pressed={at === (t?.id || null)} onClick={() => setTopic(t?.id || null)}>{t ? t.name : 'All topics'}</button>)}</div>}
      <div className="rv-list">
        {p.slice(0, 60).map(m => (
          <details key={m.k}>
            <summary>{m.mode === 'flag' && <Flag id={m.id} size="xs" />}<span>{m.mode === 'map' ? 'A country on the map' : m.mode === 'landmark' ? `Where is ${m.q}?` : m.q}{m.mode !== 'flag' && m.mode !== 'trivia' && <small>{modeById[m.mode].name}</small>}</span><i className={m.ok ? 'half' : ''}>{m.ok ? '1 of 2' : m.n > 1 ? `missed ${m.n}×` : ''}</i></summary>
            <p>{m.c}</p>
          </details>
        ))}
        {p.length > 60 && <p className="dim">And {p.length - 60} more.</p>}
      </div>
    </main>
  )
}
