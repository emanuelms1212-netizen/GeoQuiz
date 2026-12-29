import { useEffect, useMemo, useState } from 'react'
import WorldMap from '../map/WorldMap.jsx'
import { levelName, MODES, modeById } from '../game/modes.js'
import { flagIn } from '../game/questions.js'
import { PLACE_MODES } from '../game/territories.js'
import { totalOf } from '../game/round.js'
import * as Review from '../lib/review.js'
import { bestKey, checkStamps, getAtlas, getStreak, knowledge, recordRound } from '../lib/progress.js'
import { calmMotion, FORMATS } from '../lib/settings.js'
import { play } from '../lib/sound.js'
import Flag from '../parts/Flag.jsx'
import { CountUp, Pips, Stamp } from '../parts/bits.jsx'

const time = ms => { const s = Math.round(ms / 1000); return s < 10 ? `${(ms / 1000).toFixed(1)} s` : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s` }

export default function Results({ round: r, data, model, notes, onAgain, onExit, onReview }) {
  // Saved once per round, even if React renders this twice.
  const [sum] = useState(() => {
    if (notes.sum) return notes.sum
    const best = r.review || !r.marks.length ? null : recordRound(bestKey(r.mode, r.difficulty, r.format, PLACE_MODES.includes(r.mode) ? r.places : undefined), r.correct, r.bestStreak)
    const stamps = checkStamps({ countries: data.countries, learned: Review.learned(), modes: MODES.length, round: r.review || !r.marks.length ? null : { format: r.format, right: r.correct } })
    return (notes.sum = { best, stamps })
  })
  const n = r.marks.length, left = Review.pool({ style: r.style }).length, share = n ? r.correct / n : 0
  const good = r.lives !== null || r.left !== null || r.format === 'endless' ? sum.best?.better || sum.best?.first : share >= 0.7
  useEffect(() => { play(sum.best?.better || (n >= 10 && share === 1) ? 'best' : good ? 'finish' : 'over'); window.scrollTo(0, 0) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const keys = [...new Set(r.missed.map(m => m.k))]
  const known = useMemo(() => { const a = getAtlas(); return Object.keys(a).filter(k => data.byId.has(k) && knowledge(a[k])).length }, [data])
  const found = r.found, lit = useMemo(() => new Set(found.filter(id => !data.byId.has(id))), [found, data])
  const states = useMemo(() => { const a = getAtlas(); return Object.fromEntries([...data.countries.map(c => [c.id, found.includes(c.id) ? 'correct' : knowledge(a[c.id]) ? 'known1' : 'unknown']), ...[...lit].map(id => [id, 'correct'])]) }, [data, found, lit])
  const streak = getStreak()

  let title, line
  if (r.review) { title = `${r.correct} of ${n} right`; line = r.style === 'spaced' ? (left ? `${left} still due today.` : 'Nothing else is due. The rest will come back when it is time.') : left ? `${left} still on the list.` : 'Nothing left to review.' }
  else if (!n) { title = 'No answers yet'; line = 'That round ended before the first answer.' }
  else if (r.lives === 0) { title = 'Out of lives'; line = `You got ${r.correct} right before the third miss.` }
  else if (r.left === 0) { title = 'Time’s up'; line = `${r.correct} right in 60 seconds.` }
  else if (share === 1 && n >= 10) { title = 'Flawless'; line = `All ${n} right.` }
  else { title = share >= 0.9 ? 'Superb' : share >= 0.7 ? 'Well traveled' : share >= 0.4 ? 'Getting there' : 'New territory'; line = `${r.correct} of ${n} right.` }
  const name = r.review ? 'Review' : modeById[r.mode].name

  return (
    <main className="results">
      <section className="res-main">
        <p className="ask">{name}{!r.review && `, ${levelName(r.difficulty)}, ${FORMATS.find(f => f.id === r.format).name}`}</p>
        <div className="res-score"><CountUp to={r.correct} calm={calmMotion()} />{totalOf(r) && <small>/{totalOf(r)}</small>}</div>
        <h1>{title}</h1><p className="res-line">{line}</p>
        {n > 0 && n <= 20 && <Pips marks={r.marks} total={n} at={-1} />}
        {!r.review && n > 0 && (
          <dl className="facts">
            <div><dt>Best</dt><dd>{sum.best?.better ? <em>New best! Was {sum.best.old}</em> : sum.best?.first ? <em>First on record</em> : Math.max(sum.best?.old ?? 0, r.correct)}</dd></div>
            <div><dt>Longest run</dt><dd>{r.bestStreak}</dd></div>
            <div><dt>Time per answer</dt><dd>{time(r.ms / n)}</dd></div>
            <div><dt>Days in a row</dt><dd>{streak.current}</dd></div>
          </dl>
        )}
        <div className="res-actions">
          {r.review ? <>{left > 0 && <button type="button" className="btn btn-main" onClick={() => onReview(null, true)}>Keep going</button>}<button type="button" className="btn" onClick={() => onReview(null)}>Back to the list</button></>
            : <><button type="button" className="btn btn-main" onClick={onAgain}>Play again</button>
              {keys.length > 0 && <button type="button" className="btn btn-review" onClick={() => onReview(keys)}>{keys.length === 1 ? 'Review the one you missed' : `Review the ${keys.length} you missed`}</button>}</>}
          <button type="button" className="btn btn-quiet" onClick={onExit}>All games</button>
        </div>
      </section>
      <section className="res-more">
        {sum.stamps.length > 0 && <div className="res-stamps"><h2>{sum.stamps.length === 1 ? 'New stamp' : 'New stamps'}</h2><div className="stamps">{sum.stamps.map(s => <Stamp key={s.id} stamp={s} earned fresh />)}</div></div>}
        {found.length > 0 && model && (
          <div className="res-map"><h2>{found.length === 1 ? `1 new ${lit.size ? 'territory' : 'country'} on your map` : `${found.length} new ${!lit.size ? 'countries' : lit.size === found.length ? 'territories' : 'places'} on your map`}</h2>
            <div className="map-still"><WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} also={lit} controls={false} describe="Your map, with the newest countries lit" /></div>
            <p className="dim">{found.map(id => data.placeById.get(id).name).join(', ')}.{lit.size < found.length && ` That makes ${known} of 197.`}</p></div>
        )}
        <Missed round={r} title={r.review ? 'Still to learn' : 'Worth another look'} />
      </section>
    </main>
  )
}

/** The questions that went wrong in this round, with their answers. */
export function Missed({ round: r, title }) {
  const missed = [...new Map(r.missed.map(m => [m.k, m])).values()]; if (!missed.length) return null
  return <div><h2>{title}</h2><ul className="missed">{missed.map(m => { const flag = flagIn({ mode: m.mode, id: m.id || m.country || '' }); return <li key={m.k}>{flag && <Flag id={flag} size="xs" />}<span>{m.q === 'Whose flag is this?' || m.q === 'The highlighted country' || m.q === 'The highlighted territory' ? modeById[m.mode].name : m.q}</span><b>{m.c}</b></li> })}</ul></div>
}
