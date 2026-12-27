import * as Review from '../lib/review.js'
import { MODES, modeById } from '../game/modes.js'
import { flagIn } from '../game/questions.js'
import { setSettings, useSettings } from '../lib/settings.js'
import { Segmented } from '../parts/bits.jsx'
import Flag from '../parts/Flag.jsx'

/** The list, laid out like Review in Road to Ruin: what is waiting, what is halfway, what is learned. */
export default function ReviewHome({ only, onAll, onStart, onHome }) {
  const { reviewSize: size, reviewTopics } = useSettings()
  const list = Review.list(), all = Review.pool({ only }, list), learned = Review.learned(list)
  const topics = MODES.filter(m => all.some(x => x.mode === m.id)), at = reviewTopics.filter(id => topics.some(t => t.id === id))
  const p = Review.pool({ only, topics: at }, list).sort((a, b) => b.at - a.at)
  const take = size === 'all' ? p.length : Math.min(size, p.length)
  const toggle = id => setSettings({ reviewTopics: id === null ? [] : at.includes(id) ? at.filter(x => x !== id) : [...at, id] })
  return (
    <main className="review">
      <header className="page-head">
        <div><h1>{only ? 'Missed this round' : 'Review'}</h1>
          <p>{all.length ? 'Get one right twice and it leaves the list.' : learned ? 'You have cleared everything. Nicely done.' : 'Questions you get wrong will collect here.'}</p></div>
        {p.length > 0 ? <button type="button" className="btn btn-main" onClick={() => onStart({ only, topics: at, size })}>Review {take < p.length ? `${take} of ${p.length}` : p.length === 1 ? 'it' : `all ${p.length}`}</button>
          : <button type="button" className="btn btn-main" onClick={onHome}>Play a game</button>}
      </header>
      {(learned > 0 || all.length > 0) && <div className="tally"><div><b>{all.length}</b><span>Waiting</span></div><div><b>{all.filter(m => m.ok).length}</b><span>Halfway there</span></div><div><b>{learned}</b><span>Learned</span></div></div>}
      {only && <button type="button" className="btn btn-quiet" onClick={onAll}>Show the whole list</button>}
      {(topics.length > 1 || all.length > Review.SESSION) && (
        <section className="rv-pick">
          {topics.length > 1 && <div><h2>Games</h2><div className="chips">{[null, ...topics].map(t => { const on = t ? at.includes(t.id) : !at.length; return <button type="button" key={t?.id || 'all'} className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(t?.id || null)}>{t ? t.name : 'All games'}{t && <small>{all.filter(m => m.mode === t.id).length}</small>}</button> })}</div></div>}
          {all.length > Review.SESSION && <div><h2>How many</h2><Segmented label="How many questions" options={Review.SIZES.map(n => ({ id: n, name: n === 'all' ? 'All' : String(n) }))} value={size} onChange={reviewSize => setSettings({ reviewSize })} /></div>}
        </section>
      )}
      <div className="rv-list">
        {p.slice(0, 60).map(m => (
          <details key={m.k}>
            <summary>{flagIn(m) && <Flag id={flagIn(m)} size="xs" />}<span>{m.mode === 'map' ? 'A country on the map' : m.mode === 'landmark' ? `Where is ${m.q}?` : m.q}{m.mode !== 'flag' && m.mode !== 'trivia' && <small>{modeById[m.mode].name}</small>}</span><i className={m.ok ? 'half' : ''}>{m.ok ? '1 of 2' : m.n > 1 ? `missed ${m.n}×` : ''}</i></summary>
            <p>{m.c}</p>
          </details>
        ))}
        {p.length > 60 && <p className="dim">And {p.length - 60} more.</p>}
      </div>
    </main>
  )
}
