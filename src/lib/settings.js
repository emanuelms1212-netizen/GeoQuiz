import { useSyncExternalStore } from 'react'
import { isObject, read, write } from './store.js'
import { areaOf } from '../game/areas.js'

const KEY = 'geoQuizSettings'
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'extreme', 'rising']
export const FORMATS = [
  { id: 'ten', name: '10 questions', short: '10' },
  { id: 'timed', name: 'Timed', short: 'Timed' },
  { id: 'rush', name: '60 seconds', short: '60 s' },
  { id: 'lives', name: '3 lives', short: '3 lives' },
  { id: 'one', name: '1 life', short: '1 life' },
  { id: 'endless', name: 'Endless', short: 'Endless' },
]
export const formatName = id => FORMATS.find(f => f.id === id)?.name || ''
const DEFAULTS = { difficulty: 'easy', format: 'ten', sound: true, autoNext: true, reviewSize: 10, reviewTopics: [], reviewStyle: 'classic', recall: false, places: 'countries', terr: 'all', mapTerr: false, area: 'world', finds: 'countries' }

const load = () => {
  const s = { ...DEFAULTS, ...(isObject(read(KEY, null)) ? read(KEY, null) : {}) }
  if (!DIFFICULTIES.includes(s.difficulty)) s.difficulty = DEFAULTS.difficulty
  if (!FORMATS.some(f => f.id === s.format)) s.format = DEFAULTS.format
  if (![10, 20, 50, 'all'].includes(s.reviewSize)) s.reviewSize = 10
  if (!Array.isArray(s.reviewTopics)) s.reviewTopics = []
  if (s.reviewStyle !== 'spaced') s.reviewStyle = 'classic'
  if (!['countries', 'both', 'only'].includes(s.places)) s.places = 'countries'
  if (s.terr !== 'un') s.terr = 'all'
  if (!areaOf(s.area)) s.area = 'world'
  if (!['countries', 'capitals', 'states', 'statecaps'].includes(s.finds)) s.finds = 'countries'
  return s
}
let now = null
const ears = new Set()
export const getSettings = () => (now ||= load())
export function setSettings(patch) { now = { ...getSettings(), ...patch }; write(KEY, now); ears.forEach(f => f()) }
export const useSettings = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, getSettings)

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
export const calmMotion = () => !!query?.matches
