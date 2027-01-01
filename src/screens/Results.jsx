import { useEffect, useMemo, useState } from 'react'
import WorldMap from '../map/WorldMap.jsx'
import { levelName, MODES, modeById, roundName } from '../game/modes.js'
import { flagIn } from '../game/questions.js'
import { describe, settle } from '../game/questions.js'
import { timeOf, totalOf } from '../game/round.js'
import * as Review from '../lib/review.js'
import { bestKey, checkStamps, getAtlas, getStreak, knowledge, logRound, recordRound, recordTime } from '../lib/progress.js'
import { calmMotion, formatName } from '../lib/settings.js'
import { clockTime } from '../utils/quiz.js'
import { play } from '../lib/sound.js'
import Flag from '../parts/Flag.jsx'
import { CountUp, Pips } from '../parts/bits.jsx'
import ShareScore from '../parts/ShareScore.jsx'
import Stamp from '../parts/Stamp.jsx'

/** What a question was about, in a word or two. */
const labelOf = (mode, id, data) => (['trivia', 'landmark', 'population'].includes(mode) ? describe(data)(mode, id)?.c : id.endsWith('|capital') && ['map', 'find'].includes(mode) ? data.placeById.get(id.split('|')[0])?.capital : data.placeById.get(id.split('|')[0])?.name) || ''

export default function Results({ round: r, data, model, notes, onAgain, onExit, onReview }) {
  const timed = r.format === 'timed' && !r.review
  // Saved once per round, even if React renders this twice.
  const [sum] = useState(() => {
    if (notes.sum) return notes.sum
    const key = bestKey(r.mode, r.difficulty, r.format, settle(r.mode, data, r)), counts = !r.review && r.marks.length > 0
    const best = !counts ? null : timed ? recordTime(key, timeOf(r), r.correct, r.bestStreak) : recordRound(key, r.correct, r.bestStreak)
    if (counts) logRound({ mode: r.mode, difficulty: r.difficulty, format: r.format, ...(r.area ? { area: r.area } : {}), ...(r.finds && r.finds !== 'countries' ? { finds: r.finds } : {}), right: r.correct, n: r.marks.length, time: timed ? timeOf(r) : null, best: best.better })
    const stamps = checkStamps({ countries: data.countries, learned: Review.learned(), modes: MODES.length, round: !counts ? null : { format: r.format, right: r.correct } })
    return (notes.sum = { best, stamps })
  })
  const n = r.marks.length, left = Review.pool({ style: r.style }).length, share = n ? r.correct / n : 0
  const good = r.lives !== null || r.left !== null || timed || r.format === 'endless' ? sum.best?.better || sum.best?.first : share >= 0.7
  useEffect(() => { play(sum.best?.better || (n >= 10 && share === 1) ? 'best' : good ? 'finish' : 'over'); window.scrollTo(0, 0) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const keys = [...new Set(r.missed.map(m => m.k))]
  const known = useMemo(() => { const a = getAtlas(); return Object.keys(a).filter(k => data.byId.has(k) && knowledge(a[k])).length }, [data])
  const found = r.found, lit = useMemo(() => new Set(found.filter(id => !data.byId.has(id))), [found, data])
  const states = useMemo(() => { const a = getAtlas(); return Object.fromEntries([...data.countries.map(c => [c.id, found.includes(c.id) ? 'correct' : knowledge(a[c.id]) ? 'known1' : 'unknown']), ...[...lit].map(id => [id, 'correct'])]) }, [data, found, lit])
  const streak = getStreak()

  // a round saved by an older version has no times
  const times = r.times?.length === n ? r.times : null, quick = times ? times.filter((_, i) => r.marks[i] === 'ok') : [], fastest = quick.length ? Math.min(...quick) : null

  let title, line
  if (r.review) { title = `${r.correct} of ${n} right`; line = r.style === 'spaced' ? (left ? `${left} still due today.` : 'Nothing else is due. The rest will come back when it is time.') : left ? `${left} still on the list.` : 'Nothing left to review.' }
  else if (!n) { title = 'No answers yet'; line = 'That round ended before the first answer.' }
  else if (timed) {
    const misses = n - r.correct, added = misses ? ` ${misses === 1 ? 'One miss' : `${misses} misses`} added ${misses * 10} seconds.` : ''
    title = !r.correct ? 'No time set' : sum.best?.better ? 'New best time' : !misses ? 'Clean run' : 'Finished'
    line = r.correct ? `${r.correct} of ${n} right.${added}` : 'Get at least one right to set a time.'
  }
  else if (r.lives === 0) { title = r.format === 'one' ? 'One life, used well' : 'Out of lives'; if (r.format === 'one' && r.correct < 5) title = 'That was your one life'; line = r.correct ? `You got ${r.correct} right before ${r.format === 'one' ? 'your first miss' : 'the third miss'}.` : 'The first question got you. It happens.' }
  else if (r.left === 0) { title = 'Time’s up'; line = `${r.correct} right in 60 seconds.` }
  else if (share === 1 && n >= 10) { title = 'Flawless'; line = `All ${n} right.` }
  else { title = share >= 0.9 ? 'Superb' : share >= 0.7 ? 'Well traveled' : share >= 0.4 ? 'Getting there' : 'New territory'; line = `${r.correct} of ${n} right.` }
  const name = r.review ? 'Review' : [roundName(r), r.area].filter(Boolean).join(', ')

  return (
    <main className="results">
      <section className="res-main">
        <p className="ask">{name}{!r.review && `, ${levelName(r.difficulty)}, ${formatName(r.format)}`}</p>
        <div className={`res-score${timed ? ' is-time' : ''}`}>{timed ? <><CountUp to={timeOf(r)} format={ms => clockTime(ms, '')} calm={calmMotion()} />{timeOf(r) < 60000 && <small> s</small>}</> : <><CountUp to={r.correct} calm={calmMotion()} />{totalOf(r) && <small>/{totalOf(r)}</small>}</>}</div>
        <h1>{title}</h1><p className="res-line">{line}</p>
        {n > 0 && n <= 20 && <Pips marks={r.marks} total={n} at={-1} />}
        {!r.review && n > 0 && (
          <dl className="facts">
            <div><dt>Best</dt><dd>{sum.best?.better ? <em>New best! Was {timed ? clockTime(sum.best.old) : sum.best.old}</em> : sum.best?.first ? <em>First on record</em> : timed ? (sum.best?.old ? clockTime(sum.best.old) : 'None yet') : Math.max(sum.best?.old ?? 0, r.correct)}</dd></div>
            <div><dt>Accuracy</dt><dd>{Math.round(share * 100)}%</dd></div>
            <div><dt>Longest run</dt><dd>{r.bestStreak}</dd></div>
            <div><dt>Time per answer</dt><dd>{clockTime(r.ms / n)}</dd></div>
            <div><dt>Fastest right answer</dt><dd>{fastest === null ? '–' : clockTime(fastest)}</dd></div>
            <div><dt>Days in a row</dt><dd>{streak.current}</dd></div>
          </dl>
        )}
        <div className="res-actions">
          {r.review ? <>{left > 0 && <button type="button" className="btn btn-main" onClick={() => onReview(null, true)}>Keep going</button>}<button type="button" className="btn" onClick={() => onReview(null)}>Back to the list</button></>
            : <><button type="button" className="btn btn-main" onClick={onAgain}>Play again</button>
              {n > 0 && <ShareScore round={r} />}
              {keys.length > 0 && <button type="button" className="btn btn-review" onClick={() => onReview(keys)}>{keys.length === 1 ? 'Review the one you missed' : `Review the ${keys.length} you missed`}</button>}</>}
          <button type="button" className="btn btn-quiet" onClick={onExit}>All games</button>
        </div>
      </section>
      <section className="res-more">
        {sum.stamps.length > 0 && <div className="res-stamps"><h2>{sum.stamps.length === 1 ? 'New stamp' : 'New stamps'}</h2><div className="stamps">{sum.stamps.map(s => <Stamp key={s.id} stamp={s} at={Date.now()} fresh model={model} data={data} />)}</div></div>}
        {timed && times && r.asked.length >= n && <Pace round={r} times={times} data={data} />}
        {found.length > 0 && model && (
          <div className="res-map"><h2>{found.length === 1 ? `1 new ${lit.size ? 'territory' : 'country'} on your map` : `${found.length} new ${!lit.size ? 'countries' : lit.size === found.length ? 'territories' : 'places'} on your map`}</h2>
            <div className="map-still"><WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} also={lit} area={r.area} controls={false} describe="Your map, with the newest countries lit" /></div>
            <p className="dim">{found.map(id => data.placeById.get(id).name).join(', ')}.{lit.size < found.length && ` That makes ${known} of 197.`}</p></div>
        )}
        <Missed round={r} title={r.review ? 'Still to learn' : 'Worth another look'} />
      </section>
    </main>
  )
}

/** A Timed round, question by question: where the time went. */
function Pace({ round: r, times, data }) {
  const top = Math.max(...times, 1)
  return (
    <div className="pace"><h2>Where the time went</h2>
      <ol>{times.map((t, i) => { const miss = r.marks[i] === 'no'; return <li key={i} className={miss ? 'is-miss' : ''}><span>{labelOf(r.mode, r.asked[i], data)}</span><i><u style={{ width: `${Math.max(1.5, t / top * 100)}%` }} /></i><b>{clockTime(t)}{miss && <small> +10</small>}</b></li> })}</ol>
    </div>
  )
}

/** The questions that went wrong in this round, with their answers. */
export function Missed({ round: r, title }) {
  const missed = [...new Map(r.missed.map(m => [m.k, m])).values()]; if (!missed.length) return null
  return <div><h2>{title}</h2><ul className="missed">{missed.map(m => { const flag = flagIn({ mode: m.mode, id: m.id || m.country || '' }); return <li key={m.k}>{flag && <Flag id={flag} size="xs" />}<span>{m.q === 'Whose flag is this?' || m.q === 'The highlighted country' || m.q === 'The highlighted territory' || m.q === 'The highlighted state' ? modeById[m.mode].name : m.q}</span><b>{m.c}</b></li> })}</ul></div>
}
