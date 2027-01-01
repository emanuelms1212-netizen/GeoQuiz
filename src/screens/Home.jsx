import { useMemo } from 'react'
import WorldMap from '../map/WorldMap.jsx'
import { FIND_KINDS, findKind, hasKinds, LEVELS, levelName, MODES, roundName } from '../game/modes.js'
import { areaOf, AREAS } from '../game/areas.js'
import { inUSA, playable, settle } from '../game/questions.js'
import { totalOf } from '../game/round.js'
import { bestKey, getAtlas, getBest, getStreak, knowledge } from '../lib/progress.js'
import { TERRITORIES, TERRITORY_IDS, territoriesIn } from '../game/territories.js'
import { FORMATS, setSettings, useSettings } from '../lib/settings.js'
import { clockTime } from '../utils/quiz.js'
import { More, Segmented } from '../parts/bits.jsx'
import Vignette from '../parts/Vignette.jsx'

const LEVEL_NOTE = { easy: 'Well-known countries, four choices.', medium: 'All 197 countries, trickier choices.', hard: 'Lesser-known countries, choices from the same region.', extreme: 'You type the answer. Find It and Population get tougher picks.', rising: 'Starts easy and climbs to Extreme as you go.' }
/** The same for one continent, where the choices always come from that continent. */
const areaNote = (n, area) => ({ ...LEVEL_NOTE, easy: `The best-known countries of ${area}, four choices.`, medium: `All ${n} countries of ${area}, four choices.`, hard: 'Lesser-known countries come up most, four choices.' })
/** Why a game cannot be played on a continent. */
const SHUT = { borders: 'No two countries here share a border.', territory: 'Too few territories here for a round.' }
const FORMAT_NOTE = { ten: 'Ten questions.', timed: 'Ten questions, as fast as you can. A miss adds 10 seconds.', lives: 'Three misses and it’s over.', one: 'One miss and it’s over.', rush: 'As many as you can in a minute.', endless: 'Keep going until you stop.' }

const PLACES = [{ id: 'countries', name: 'Countries', now: 'Off' }, { id: 'both', name: 'Both', now: 'Mixed with countries' }, { id: 'only', name: 'Territories', now: 'On, no countries' }]
const TERR = [{ id: 'all', name: `All ${TERRITORIES.length}` }, { id: 'un', name: `UN list (${territoriesIn('un').length})` }]
const NONE = new Set()

export function KnownMap({ data, model, area = null, children }) {
  const { mapTerr } = useSettings()
  const states = useMemo(() => { const a = getAtlas(); return Object.fromEntries([...data.countries, ...(mapTerr ? TERRITORIES : [])].filter(c => !area || c.continent === area).map(c => [c.id, ['unknown', 'known1', 'known2', 'known3'][knowledge(a[c.id])]])) }, [data, mapTerr, area])
  const focus = useMemo(() => ({ key: area || 'world', ms: 600 }), [area])
  return <div className="map-still">{model && <WorldMap model={model} continentOf={id => data.placeById.get(id)?.continent} states={states} also={mapTerr ? TERRITORY_IDS : NONE} area={area} focus={focus} controls={false} describe="Your map: the countries you know are lit" />}{children}</div>
}

export default function Home({ data, model, saved, onPlay, onVersus, onResume, onDrop, onAtlas }) {
  const { difficulty, format, places, terr, area: where, finds } = useSettings(), area = areaOf(where), here = area ? data.countries.filter(c => c.continent === area) : data.countries
  const atlas = getAtlas(), known = here.filter(c => knowledge(atlas[c.id])).length, streak = getStreak()
  return (
    <main className="home">
      <section className={`hero${known ? '' : ' is-new'}`}>
        <KnownMap data={data} model={model} area={area} />
        <button type="button" className="hero-text" onClick={onAtlas}>
          {known ? <><b>{known}</b><span>of {here.length} countries {area ? `in ${area}` : 'on your map'}</span></> : <><b>{here.length}</b><span>countries to find. Each right answer lights one up.</span></>}
          {streak.current > 1 && <em>{streak.current} days in a row{streak.today ? '' : ', play today to keep it'}</em>}
        </button>
      </section>
      {saved && (
        <section className="resume">
          <div><b>{[roundName(saved), saved.area, levelName(saved.difficulty)].filter(Boolean).join(', ')}</b><span>{totalOf(saved) ? `Question ${Math.min(saved.marks.length + 1, totalOf(saved))} of ${totalOf(saved)}` : `${saved.correct} right so far`}</span></div>
          <button type="button" className="btn btn-main" onClick={onResume}>Continue</button><button type="button" className="btn btn-quiet" onClick={onDrop}>Discard</button>
        </section>
      )}
      <section className="setup setup-area"><div><Segmented label="Where to play" options={AREAS} value={where} onChange={area => setSettings({ area })} /><p>{area ? `Every game stays in ${area}: only its ${here.length} countries, and the rest of the map goes dark.` : 'The whole world. Pick a continent to play only that one.'}</p></div></section>
      <section className="setup">
        <div><Segmented label="Difficulty" options={LEVELS} value={difficulty} onChange={difficulty => setSettings({ difficulty })} /><p>{(area ? areaNote(here.length, area) : LEVEL_NOTE)[difficulty]}</p></div>
        <div><Segmented label="Round" options={FORMATS.map(f => ({ id: f.id, name: f.name }))} value={format} onChange={format => setSettings({ format })} /><p>{FORMAT_NOTE[format]}</p></div>
      </section>
      <More title="Map Quiz and Find It ask about" value={findKind(finds).name}>
        <Segmented label="Map Quiz and Find It ask about" options={FIND_KINDS} value={finds} onChange={finds => setSettings({ finds })} />
        <p>{findKind(finds).note}{inUSA(finds) && area && ' These two games then leave the continent you picked.'}</p>
      </More>
      <More title="Territories" value={PLACES.find(p => p.id === places).now}>
        <p>Greenland, Guam and French Guiana are not countries, so most games leave them out. You can add them to Map Quiz, Find It, Capitals, Flags and Identify.</p>
        <b>What should they ask about?</b>
        <Segmented label="What should they ask about?" options={PLACES} value={places} onChange={places => setSettings({ places })} />
        <b>Which territories?</b>
        <Segmented label="Which territories?" options={TERR} value={terr} onChange={terr => setSettings({ terr })} />
        <p>The UN list is the {territoriesIn('un').length} places the UN calls non-self-governing. This choice also changes the Territories game.</p>
      </More>
      <button type="button" className="friend" onClick={onVersus}><i aria-hidden="true"><u /><u /></i><span><b>Play a friend</b><small>Take turns on one device, or send a challenge link.</small></span></button>
      <section className="games" aria-label="Games">
        {MODES.map(m => {
          const open = playable(m.id, area, data, { terr }), use = settle(m.id, data, { places, terr, area, finds }), best = getBest(bestKey(m.id, difficulty, format, use))
          return (
            <button type="button" className="game" key={m.id} disabled={!open} onClick={() => onPlay(m.id)}>
              <span className={`game-pic pic-${m.id}`} aria-hidden="true"><Vignette mode={m.id} model={model} /></span>
              <b>{m.name}</b><small>{!open ? SHUT[m.id] : hasKinds(m.id) ? findKind(finds)[m.id] : m.id === 'trivia' && area ? `Questions about ${area}.` : m.blurb}</small>
              <span className="game-best">{!open ? 'Not on this continent' : best ? format === 'timed' ? `Best ${clockTime(best.time)}` : `Best ${best.score}${format === 'ten' ? '/10' : ''}` : 'Not played yet'}</span>
            </button>
          )
        })}
      </section>
    </main>
  )
}
