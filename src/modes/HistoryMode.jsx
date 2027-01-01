import { useMemo, useState } from 'react'
import { FIND_KINDS, hasKinds, LEVELS, levelName, MODES, modeById, roundName } from '../game/modes.js'
import { areaOf, AREAS, CONTINENTS } from '../game/areas.js'
import * as P from '../lib/progress.js'
import * as Review from '../lib/review.js'
import { FORMATS, formatName, getSettings, setSettings, useSettings } from '../lib/settings.js'
import { TERRITORIES } from '../game/territories.js'
import { clockTime, spell } from '../utils/quiz.js'
import { Segmented } from '../parts/bits.jsx'
import Flag from '../parts/Flag.jsx'
import Stamp from '../parts/Stamp.jsx'
import { KnownMap } from '../screens/Home.jsx'

const VIEWS = [{ id: '', name: 'Statistics' }, { id: 'stamps', name: 'Stamps' }, { id: 'scores', name: 'Scores' }]
const count = n => n.toLocaleString('en-US'), percent = v => Math.round(v.correct / v.total * 100)
const short = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }

/** Accuracy over the last 7 days played, against the 7 before. Null until both have enough answers. */
export function trend(days) {
  const keys = Object.keys(days).sort(), sum = ks => ks.reduce((s, k) => ({ n: s.n + days[k].n, ok: s.ok + days[k].ok }), { n: 0, ok: 0 })
  const a = sum(keys.slice(-7)), b = sum(keys.slice(-14, -7))
  return a.n >= 20 && b.n >= 20 ? Math.round(a.ok / a.n * 100 - b.ok / b.n * 100) : null
}

export default function HistoryMode({ data, model, view = '', onView, onAtlas, onReset }) {
  const about = { countries: data.countries, learned: Review.learned(), modes: MODES.length }
  // Something may have been earned outside a round, or in one played before its stamp existed.
  const [fresh] = useState(() => new Set(P.checkStamps(about).map(s => s.id)))
  const history = P.getHistory(), days = P.getDays(), change = trend(days), at = VIEWS.some(v => v.id === view) ? view : ''
  const played = Object.entries(history).filter(([k]) => modeById[k])
  const total = played.reduce((s, [, v]) => s + v.total, 0), right = played.reduce((s, [, v]) => s + v.correct, 0)
  return (
    <main className="you">
      <header className="page-head"><div><h1>Your progress</h1><p>{total ? `${count(right)} right out of ${count(total)}.` : 'Play a round and it will show up here.'}{change !== null && change !== 0 && <> You are {Math.abs(change)} points {change > 0 ? 'more' : 'less'} accurate than the week before.</>}</p></div></header>
      <Segmented label="What to show" options={VIEWS} value={at} onChange={onView} />
      {at === 'stamps' ? <Stamps fresh={fresh} about={about} data={data} model={model} />
        : at === 'scores' ? <Scores />
          : <Statistics {...{ data, model, onAtlas, onReset, history, days, total, right }} />}
    </main>
  )
}

function Statistics({ data, model, onAtlas, onReset, history, days, total, right }) {
  const { mapTerr } = useSettings(), streak = P.getStreak(), stats = P.getStats(), atlas = P.getAtlas(), places = P.placeRanks(P.getPlaces())
  const month = useMemo(() => Array.from({ length: 35 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 34 + i); const k = P.dayKey(d); return { k, d, ...(days[k] || { n: 0, ok: 0 }) } }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const games = MODES.filter(m => history[m.id]), levels = LEVELS.filter(l => stats.levels[l.id]?.total)
  const rated = games.filter(m => history[m.id].total >= 10).map(m => ({ name: m.name, pct: percent(history[m.id]) })).sort((a, b) => b.pct - a.pct)
  const paced = games.filter(m => stats.modes[m.id]?.n >= 5).map(m => ({ name: m.name, ms: stats.modes[m.id].ms / stats.modes[m.id].n })).sort((a, b) => a.ms - b.ms)
  const busiest = Object.entries(days).reduce((a, [k, v]) => (v?.n > (a?.n || 0) ? { k, n: v.n } : a), null), known = id => P.knowledge(atlas[id]) > 0
  const older = stats.since > 0 && stats.n < total
  return (
    <>
      <div className="tally t4">
        <div><b>{total ? Math.round(right / total * 100) + '%' : '–'}</b><span>Accuracy</span></div><div><b>{total ? count(total) : '–'}</b><span>Questions answered</span></div>
        <div><b>{stats.rounds ? count(stats.rounds) : '–'}</b><span>Rounds finished</span></div><div><b>{stats.n ? spell(stats.ms) : '–'}</b><span>Time thinking</span></div>
        <div><b>{stats.n ? clockTime(stats.ms / stats.n) : '–'}</b><span>Time per answer</span></div><div><b>{P.getBestRun() || '–'}</b><span>Longest run</span></div>
        <div><b>{streak.current || '–'}</b><span>Days in a row now</span></div><div><b>{streak.best || '–'}</b><span>Most days in a row</span></div>
      </div>
      {older && <p className="dim since">Rounds and times are counted since {new Date(stats.since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.</p>}
      <section className="you-map"><button type="button" onClick={() => onAtlas()} aria-label="Open your map"><KnownMap data={data} model={model} /><span className="btn">Open your map</span></button>
        <ul className="continents">{[...CONTINENTS, ...(mapTerr ? ['Territories'] : [])].map(c => { const all = c === 'Territories' ? TERRITORIES : data.countries.filter(x => x.continent === c), n = all.filter(x => known(x.id)).length; return <li key={c}><span>{c}</span><i><u style={{ width: `${n / all.length * 100}%` }} /></i><b>{n}/{all.length}</b></li> })}</ul></section>
      <div className="you-two">
        <Weeks days={days} />
        <section><h2>Last five weeks</h2><div className="days">{month.map(d => <i key={d.k} className={d.n ? `lv${d.n >= 40 ? 3 : d.n >= 15 ? 2 : 1}` : ''} title={`${d.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${d.n ? `${d.ok} of ${d.n} right` : 'no questions'}`} />)}</div>
          {busiest && <p className="dim">Busiest day: {short(busiest.k)}, {count(busiest.n)} {busiest.n === 1 ? 'question' : 'questions'}.</p>}</section>
      </div>
      <div className="you-two">
        {games.length > 0 && <section><h2>By game</h2>
          {rated.length > 1 && rated[0].pct !== rated.at(-1).pct && <p className="dim">Strongest: {rated[0].name}. Room to improve: {rated.at(-1).name}.{paced.length > 1 && ` Quickest: ${paced[0].name}, ${clockTime(paced[0].ms)} an answer.`}</p>}
          <ul className="continents by-game">{games.map(m => { const v = history[m.id], p = stats.modes[m.id]; return <li key={m.id}><span>{m.name}</span><i><u style={{ width: `${percent(v)}%` }} /></i><b>{percent(v)}% <small>of {count(v.total)}{p?.n ? `, ${clockTime(p.ms / p.n)}` : ''}</small></b></li> })}</ul></section>}
        {levels.length > 0 && <section><h2>By difficulty</h2>
          <ul className="continents by-game">{levels.map(l => { const v = stats.levels[l.id]; return <li key={l.id}><span>{l.name}</span><i><u style={{ width: `${percent(v)}%` }} /></i><b>{percent(v)}% <small>of {count(v.total)}</small></b></li> })}</ul></section>}
      </div>
      {places.hard.length + places.sure.length > 0 && <div className="you-two">
        <Places title="Hardest for you" list={places.hard} data={data} onAtlas={onAtlas} /><Places title="Never missed" list={places.sure} data={data} onAtlas={onAtlas} />
      </div>}
      <Settings total={total} onReset={onReset} />
      <p className="credits">Maps: Natural Earth, and the US Census Bureau for the states. Population: World Bank and UN, 2025. Flags: flag-icons. Photos: Wikipedia.</p>
    </>
  )
}

/** Accuracy, one bar a week. Point at a bar, or move to it with Tab, to read it. */
function Weeks({ days }) {
  const all = P.weeks(days), first = all.findIndex(w => w.n), list = all.slice(Math.min(first < 0 ? 0 : first, all.length - 6))
  const [on, setOn] = useState(null), shown = list[on ?? list.length - 1], pct = w => Math.round(w.ok / w.n * 100)
  if (all.filter(w => w.n).length < 2) return null
  return (
    <section><h2>Accuracy by week</h2>
      <p className="dim wk-read" role="status">{shown === list.at(-1) ? 'Last 7 days' : `${short(shown.from)} to ${short(shown.to)}`}: {shown.n ? <><b>{pct(shown)}%</b> of {count(shown.n)}</> : 'no questions'}</p>
      <div className="weeks" onPointerLeave={() => setOn(null)}>
        <span aria-hidden="true">100%</span><span aria-hidden="true">50%</span>
        {list.map((w, i) => <button type="button" key={w.from} className={shown === w ? 'on' : ''} aria-label={`${short(w.from)} to ${short(w.to)}: ${w.n ? `${pct(w)}% of ${w.n} right` : 'no questions'}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}><i style={{ height: w.n ? `${Math.max(2, pct(w))}%` : 0 }} /></button>)}
      </div>
      <div className="wk-ends dim"><span>{short(list[0].from)}</span><span>Now</span></div>
    </section>
  )
}

function Places({ title, list, data, onAtlas }) {
  if (!list.length) return null
  return <section><h2>{title}</h2><ul className="places">{list.map(p => { const c = data.placeById.get(p.id); if (!c) return null; const here = data.byId.has(p.id); return <li key={p.id}>{p.id !== 'EH' && <Flag id={p.id} size="xs" />}{here ? <button type="button" className="link" onClick={() => onAtlas(p.id)}>{c.name}</button> : <span>{c.name}</span>}<b>{p.ok} of {p.n}</b></li> })}</ul></section>
}

function Stamps({ fresh, about, data, model }) {
  const have = P.getStamps(), progress = P.stampProgress(about), n = P.STAMPS_LIST.filter(s => have[s.id]).length
  const next = P.STAMPS_LIST.filter(s => !have[s.id] && progress[s.id].have > 0).sort((a, b) => progress[b.id].have / progress[b.id].need - progress[a.id].have / progress[a.id].need)[0]
  return (
    <div className="album">
      <p className="album-sum"><b>{n}</b> of {P.STAMPS_LIST.length} collected{next && <span>Closest: {next.name}, {count(progress[next.id].have)} of {count(progress[next.id].need)}</span>}</p>
      {P.STAMP_SETS.map(set => { const list = P.STAMPS_LIST.filter(s => s.set === set.id); return <section key={set.id}><h2>{set.name} <small>{list.filter(s => have[s.id]).length} of {list.length}</small></h2><div className="stamps">{list.map(s => <Stamp key={s.id} stamp={s} at={have[s.id]} progress={progress[s.id]} fresh={fresh.has(s.id)} model={model} data={data} />)}</div></section> })}
    </div>
  )
}

/** The best of every game in every kind of round, and the latest rounds. */
function Scores() {
  const [level, setLevel] = useState(() => getSettings().difficulty), log = P.getLog().slice(0, 12)
  const [where, setWhere] = useState(() => getSettings().area), area = areaOf(where), bests = Object.keys(P.getBests())
  const best = (m, f, finds) => { const b = P.getBest(P.bestKey(m, level, f, { area, finds })); return !b ? null : f === 'timed' ? (b.time ? clockTime(b.time, '') : null) : b.score }
  // Map Quiz and Find It have a row for each thing they can ask about, once you have played it
  const rows = MODES.flatMap(m => [{ id: m.id, name: m.name }, ...(hasKinds(m.id) ? FIND_KINDS.slice(1).filter(k => bests.some(b => b.startsWith(`${m.id}|`) && b.split('|').includes(`~${k.id}`))).map(k => ({ id: m.id, finds: k.id, name: k.name, sub: true })) : [])])
  return (
    <>
      <section><h2>Best scores</h2>
        <Segmented label="Where" options={AREAS} value={where} onChange={setWhere} />
        <Segmented label="Difficulty" options={LEVELS} value={level} onChange={setLevel} />
        <table className="bests"><thead><tr><th scope="col"><span className="sr">Game</span></th>{FORMATS.map(f => <th scope="col" key={f.id}>{f.id === 'ten' ? 'Of 10' : f.short}</th>)}</tr></thead>
          <tbody>{rows.map(m => <tr key={m.id + (m.finds || '')} className={m.sub ? 'is-sub' : ''}><th scope="row">{m.name}</th>{FORMATS.map(f => { const b = best(m.id, f.id, m.finds); return <td key={f.id} className={b === null ? 'none' : ''}>{b ?? '–'}</td> })}</tr>)}</tbody></table>
        <p className="dim">Timed shows your fastest time, in seconds or minutes. The rest show the most you got right.{bests.some(k => ['both', 'only'].includes(k.split('|')[3])) && ' Rounds with territories keep their own bests, on the Play page.'}</p></section>
      {log.length > 0 && <section><h2>Latest rounds</h2><ul className="log">{log.map((r, i) => <li key={i}><span>{roundName(r)}<small>{r.area && `${r.area}, `}{levelName(r.difficulty)}, {formatName(r.format)}</small></span><b>{r.time ? clockTime(r.time) : `${r.right} of ${r.n}`}{r.best && <small>New best</small>}</b><time>{new Date(r.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</time></li>)}</ul></section>}
    </>
  )
}

function Settings({ total, onReset }) {
  const [asking, setAsking] = useState(false), { sound, autoNext, mapTerr } = useSettings()
  return (
    <section className="settings"><h2>Settings</h2>
      <label><input type="checkbox" checked={sound} onChange={e => setSettings({ sound: e.target.checked })} /><span>Sound</span></label>
      <label><input type="checkbox" checked={autoNext} onChange={e => setSettings({ autoNext: e.target.checked })} /><span>Move on by itself after a right answer</span></label>
      <label><input type="checkbox" checked={mapTerr} onChange={e => setSettings({ mapTerr: e.target.checked })} /><span>Show territories on your map</span></label>
      {total > 0 && (asking ? <div className="ask-reset" role="alertdialog" aria-label="Erase progress"><p>Erase all scores, stamps, your map and the review list? This cannot be undone.</p><button type="button" className="btn btn-danger" onClick={() => { P.resetProgress(); setAsking(false); onReset() }}>Erase everything</button><button type="button" className="btn" onClick={() => setAsking(false)}>Keep it</button></div>
        : <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>Erase progress</button>)}
    </section>
  )
}
