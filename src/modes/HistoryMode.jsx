import { useMemo, useState } from 'react'
import { MODES, modeById } from '../game/modes.js'
import { dayKey, getAtlas, getBestRun, getDays, getHistory, getStamps, getStreak, knowledge, resetProgress, STAMPS_LIST } from '../lib/progress.js'
import { setSettings, useSettings } from '../lib/settings.js'
import { TERRITORIES } from '../game/territories.js'
import { Stamp } from '../parts/bits.jsx'
import { KnownMap } from '../screens/Home.jsx'

const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania']

/** Accuracy over the last 7 days played, against the 7 before. Null until both have enough answers. */
export function trend(days) {
  const keys = Object.keys(days).sort(), sum = ks => ks.reduce((s, k) => ({ n: s.n + days[k].n, ok: s.ok + days[k].ok }), { n: 0, ok: 0 })
  const a = sum(keys.slice(-7)), b = sum(keys.slice(-14, -7))
  return a.n >= 20 && b.n >= 20 ? Math.round(a.ok / a.n * 100 - b.ok / b.n * 100) : null
}

export default function HistoryMode({ data, model, onAtlas, onReset }) {
  const [asking, setAsking] = useState(false)
  const { sound, autoNext, mapTerr } = useSettings()
  const history = getHistory(), days = getDays(), streak = getStreak(), stamps = getStamps(), atlas = getAtlas()
  const played = Object.entries(history).filter(([k]) => modeById[k])
  const total = played.reduce((s, [, v]) => s + v.total, 0), right = played.reduce((s, [, v]) => s + v.correct, 0), change = trend(days)
  const month = useMemo(() => Array.from({ length: 35 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 34 + i); const k = dayKey(d); return { k, d, ...(days[k] || { n: 0, ok: 0 }) } }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const rated = played.filter(([, v]) => v.total >= 10).map(([k, v]) => ({ k, pct: Math.round(v.correct / v.total * 100) })).sort((a, b) => b.pct - a.pct)
  const known = id => knowledge(atlas[id]) > 0
  return (
    <main className="you">
      <header className="page-head"><div><h1>Your progress</h1><p>{total ? `${right.toLocaleString('en-US')} right out of ${total.toLocaleString('en-US')}.` : 'Play a round and it will show up here.'}{change !== null && change !== 0 && <> You are {Math.abs(change)} points {change > 0 ? 'more' : 'less'} accurate than the week before.</>}</p></div></header>
      <div className="tally t4">
        <div><b>{total ? Math.round(right / total * 100) + '%' : '–'}</b><span>Accuracy</span></div><div><b>{getBestRun() || '–'}</b><span>Longest run</span></div>
        <div><b>{streak.current || '–'}</b><span>Days in a row now</span></div><div><b>{streak.best || '–'}</b><span>Most days in a row</span></div>
      </div>
      <section className="you-map"><button type="button" onClick={onAtlas} aria-label="Open your map"><KnownMap data={data} model={model} /><span className="btn">Open your map</span></button>
        <ul className="continents">{[...CONTINENTS, ...(mapTerr ? ['Territories'] : [])].map(c => { const all = c === 'Territories' ? TERRITORIES : data.countries.filter(x => x.continent === c), n = all.filter(x => known(x.id)).length; return <li key={c}><span>{c}</span><i><u style={{ width: `${n / all.length * 100}%` }} /></i><b>{n}/{all.length}</b></li> })}</ul></section>
      <section><h2>Stamps</h2><div className="stamps">{STAMPS_LIST.map(s => <Stamp key={s.id} stamp={s} earned={!!stamps[s.id]} />)}</div></section>
      <section><h2>Last five weeks</h2><div className="days">{month.map(d => <i key={d.k} className={d.n ? `lv${d.n >= 40 ? 3 : d.n >= 15 ? 2 : 1}` : ''} title={`${d.d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${d.n ? `${d.ok} of ${d.n} right` : 'no questions'}`} />)}</div></section>
      {played.length > 0 && <section><h2>By game</h2>
        {rated.length > 1 && rated[0].pct !== rated.at(-1).pct && <p className="dim">Strongest: {modeById[rated[0].k].name}. Room to improve: {modeById[rated.at(-1).k].name}.</p>}
        <ul className="continents by-game">{MODES.filter(m => history[m.id]).map(m => { const v = history[m.id], pct = Math.round(v.correct / v.total * 100); return <li key={m.id}><span>{m.name}</span><i><u style={{ width: `${pct}%` }} /></i><b>{pct}% <small>of {v.total}</small></b></li> })}</ul></section>}
      <section className="settings"><h2>Settings</h2>
        <label><input type="checkbox" checked={sound} onChange={e => setSettings({ sound: e.target.checked })} /><span>Sound</span></label>
        <label><input type="checkbox" checked={autoNext} onChange={e => setSettings({ autoNext: e.target.checked })} /><span>Move on by itself after a right answer</span></label>
        <label><input type="checkbox" checked={mapTerr} onChange={e => setSettings({ mapTerr: e.target.checked })} /><span>Show territories on your map</span></label>
        {total > 0 && (asking ? <div className="ask-reset" role="alertdialog" aria-label="Erase progress"><p>Erase all scores, stamps, your map and the review list? This cannot be undone.</p><button type="button" className="btn btn-danger" onClick={() => { resetProgress(); setAsking(false); onReset() }}>Erase everything</button><button type="button" className="btn" onClick={() => setAsking(false)}>Keep it</button></div>
          : <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>Erase progress</button>)}
      </section>
      <p className="credits">Map: Natural Earth. Population: World Bank and UN, 2025. Flags: flag-icons. Photos: Wikipedia.</p>
    </main>
  )
}
