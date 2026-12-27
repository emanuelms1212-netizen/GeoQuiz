import { useMemo } from 'react'
import WorldMap from '../map/WorldMap.jsx'
import { LEVELS, levelName, MODES, modeById } from '../game/modes.js'
import { totalOf } from '../game/round.js'
import { bestKey, getAtlas, getBest, getStreak, knowledge } from '../lib/progress.js'
import { FORMATS, setSettings, useSettings } from '../lib/settings.js'
import { Segmented } from '../parts/bits.jsx'
import Vignette from '../parts/Vignette.jsx'

const LEVEL_NOTE = { easy: 'Well-known countries, four choices.', medium: 'All 197 countries, trickier choices.', hard: 'Lesser-known countries, choices from the same region.', extreme: 'You type the answer. Find It and Population get tougher picks.', rising: 'Starts easy and climbs to Extreme as you go.' }
const FORMAT_NOTE = { ten: 'Ten questions.', lives: 'Three misses and it’s over.', rush: 'As many as you can in a minute.', endless: 'Keep going until you stop.' }

export function KnownMap({ data, model, children }) {
  const states = useMemo(() => { const a = getAtlas(); return Object.fromEntries(data.countries.map(c => [c.id, ['unknown', 'known1', 'known2', 'known3'][knowledge(a[c.id])]])) }, [data])
  return <div className="map-still">{model && <WorldMap model={model} continentOf={id => data.byId.get(id)?.continent} states={states} controls={false} describe="Your map: the countries you know are lit" />}{children}</div>
}

export default function Home({ data, model, saved, onPlay, onVersus, onResume, onDrop, onAtlas }) {
  const { difficulty, format } = useSettings()
  const atlas = getAtlas(), known = Object.keys(atlas).filter(k => data.byId.has(k) && knowledge(atlas[k])).length, streak = getStreak()
  return (
    <main className="home">
      <section className={`hero${known ? '' : ' is-new'}`}>
        <KnownMap data={data} model={model} />
        <button type="button" className="hero-text" onClick={onAtlas}>
          {known ? <><b>{known}</b><span>of 197 countries on your map</span></> : <><b>197</b><span>countries to find. Each right answer lights one up.</span></>}
          {streak.current > 1 && <em>{streak.current} days in a row{streak.today ? '' : ', play today to keep it'}</em>}
        </button>
      </section>
      {saved && (
        <section className="resume">
          <div><b>{modeById[saved.mode].name}, {levelName(saved.difficulty)}</b><span>{totalOf(saved) ? `Question ${Math.min(saved.marks.length + 1, totalOf(saved))} of ${totalOf(saved)}` : `${saved.correct} right so far`}</span></div>
          <button type="button" className="btn btn-main" onClick={onResume}>Continue</button><button type="button" className="btn btn-quiet" onClick={onDrop}>Discard</button>
        </section>
      )}
      <section className="setup">
        <div><Segmented label="Difficulty" options={LEVELS} value={difficulty} onChange={difficulty => setSettings({ difficulty })} /><p>{LEVEL_NOTE[difficulty]}</p></div>
        <div><Segmented label="Round" options={FORMATS.map(f => ({ id: f.id, name: f.name }))} value={format} onChange={format => setSettings({ format })} /><p>{FORMAT_NOTE[format]}</p></div>
      </section>
      <button type="button" className="friend" onClick={onVersus}><i aria-hidden="true"><u /><u /></i><span><b>Play a friend</b><small>Take turns on one device, or send a challenge link.</small></span></button>
      <section className="games" aria-label="Games">
        {MODES.map(m => {
          const best = getBest(bestKey(m.id, difficulty, format))
          return (
            <button type="button" className="game" key={m.id} onClick={() => onPlay(m.id)}>
              <span className={`game-pic pic-${m.id}`} aria-hidden="true"><Vignette mode={m.id} model={model} /></span>
              <b>{m.name}</b><small>{m.blurb}</small>
              <span className="game-best">{best ? `Best ${best.score}${format === 'ten' ? '/10' : ''}` : 'Not played yet'}</span>
            </button>
          )
        })}
      </section>
    </main>
  )
}
