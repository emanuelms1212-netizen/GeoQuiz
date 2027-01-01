import * as Review from '../lib/review.js'
import { MODES, modeById } from '../game/modes.js'
import { flagIn } from '../game/questions.js'
import { setSettings, useSettings } from '../lib/settings.js'
import { More, Segmented } from '../parts/bits.jsx'
import Flag from '../parts/Flag.jsx'
import { isState } from '../game/states.js'
import { TERRITORY_IDS } from '../game/territories.js'

const when = m => { const d = Review.daysUntil(m.s.due); return d <= 1 ? 'tomorrow' : `in ${d} days` }

/** The list, laid out like Review in Road to Ruin: what is waiting, what is halfway, what is learned. */
export default function ReviewHome({ only, onAll, onStart, onHome }) {
  const { reviewSize: size, reviewTopics, reviewStyle: style, recall } = useSettings(), spaced = style === 'spaced'
  const list = Review.list(), mine = only ? list.filter(m => only.includes(m.k)) : list, all = Review.pool({ only, style }, list), learned = Review.learned(list), later = spaced ? Review.pool({ only, style, ahead: true }, list) : [], known = mine.filter(Review.isKnown).length
  const topics = MODES.filter(m => [...all, ...later].some(x => x.mode === m.id)), at = reviewTopics.filter(id => topics.some(t => t.id === id))
  const p = Review.pool({ only, topics: at, style }, list).sort((a, b) => b.at - a.at), next = spaced ? Review.pool({ only, topics: at, style, ahead: true }, list) : []
  const go = ahead => onStart({ only, topics: at, size, style, recall, ahead }), shown = [...p, ...next]
  const take = size === 'all' ? p.length : Math.min(size, p.length)
  const toggle = id => setSettings({ reviewTopics: id === null ? [] : at.includes(id) ? at.filter(x => x !== id) : [...at, id] })
  return (
    <main className="review">
      <header className="page-head">
        <div><h1>{only ? 'Missed this round' : 'Review'}</h1>
          <p>{spaced ? (all.length ? 'These are due. Each one you know waits longer before it comes back.' : later.length ? `Nothing is due. The next one comes back ${when(later[0])}.` : 'Questions you get wrong will collect here.') : all.length ? 'Get one right twice and it leaves the list.' : learned ? 'You have cleared everything. Nicely done.' : 'Questions you get wrong will collect here.'}</p></div>
        {p.length > 0 ? <button type="button" className="btn btn-main" onClick={() => go(false)}>Review {take < p.length ? `${take} of ${p.length}` : p.length === 1 ? 'it' : `all ${p.length}`}</button>
          : <span className="head-btns">{next.length > 0 && <button type="button" className="btn" onClick={() => go(true)}>Practice early</button>}<button type="button" className="btn btn-main" onClick={onHome}>Play a game</button></span>}
      </header>
      {spaced ? list.length > 0 && <div className="tally"><div><b>{all.length}</b><span>Due now</span></div><div><b>{later.length}</b><span>Coming up</span></div><div><b>{known}</b><span>Known well</span></div></div> : (learned > 0 || all.length > 0) && <div className="tally"><div><b>{all.length}</b><span>Waiting</span></div><div><b>{all.filter(m => m.ok).length}</b><span>Halfway there</span></div><div><b>{learned}</b><span>Learned</span></div></div>}
      {only && <button type="button" className="btn btn-quiet" onClick={onAll}>Show the whole list</button>}
      {(topics.length > 1 || all.length > Review.SESSION) && (
        <section className="rv-pick">
          {topics.length > 1 && <div><h2>Games</h2><div className="chips">{[null, ...topics].map(t => { const on = t ? at.includes(t.id) : !at.length; return <button type="button" key={t?.id || 'all'} className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(t?.id || null)}>{t ? t.name : 'All games'}{t && <small>{all.filter(m => m.mode === t.id).length}</small>}</button> })}</div></div>}
          {all.length > Review.SESSION && <div><h2>How many</h2><Segmented label="How many questions" options={Review.SIZES.map(n => ({ id: n, name: n === 'all' ? 'All' : String(n) }))} value={size} onChange={reviewSize => setSettings({ reviewSize })} /></div>}
        </section>
      )}
      <More title="How Review works" value={`${spaced ? 'Spaced' : 'Classic'}${recall ? ', from memory' : ''}`}>
        <Segmented label="How Review works" options={[{ id: 'classic', name: 'Classic' }, { id: 'spaced', name: 'Spaced' }]} value={style} onChange={reviewStyle => setSettings({ reviewStyle })} />
        <p>{spaced ? 'For remembering things for good. A question you get right comes back the next day, then after three days, then later and later. Ones you find hard come back sooner.' : 'Get a question right twice and it is done.'}</p>
        <label><input type="checkbox" checked={recall} onChange={e => setSettings({ recall: e.target.checked })} /><span>Answer from memory<small>Hides the choices, so you have to come up with the answer yourself.</small></span></label>
      </More>
      <div className="rv-list">
        {shown.slice(0, 60).map(m => (
          <details key={m.k}>
            <summary>{flagIn(m) && <Flag id={flagIn(m)} size="xs" />}<span>{m.mode === 'map' && !m.id.endsWith('|capital') ? isState(m.id) ? 'A state on the map' : TERRITORY_IDS.has(m.id) ? 'A territory on the map' : 'A country on the map' : m.mode === 'landmark' ? `Where is ${m.q}?` : m.q}{m.mode !== 'flag' && m.mode !== 'trivia' && <small>{modeById[m.mode].name}</small>}</span><i className={(spaced ? Review.isDue(m) : m.ok) ? 'half' : ''}>{spaced ? (Review.isDue(m) ? 'due' : when(m)) : m.ok ? '1 of 2' : m.n > 1 ? `missed ${m.n}×` : ''}</i></summary>
            <p>{m.c}</p>
          </details>
        ))}
        {shown.length > 60 && <p className="dim">And {shown.length - 60} more.</p>}
      </div>
    </main>
  )
}
