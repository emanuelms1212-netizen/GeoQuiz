/** Every game, and what makes it itself. `id` is also the key saved progress uses. */
export const MODES = [
  { id: 'map', name: 'Map Quiz', ask: 'Which country is highlighted?', blurb: 'A country lights up. Name it.' },
  { id: 'find', name: 'Find It', ask: 'Find this country', blurb: 'You get a name. Tap it on the map.' },
  { id: 'capital', name: 'Capitals', ask: 'What is the capital of', blurb: 'Match each country to its capital.' },
  { id: 'flag', name: 'Flags', ask: 'Whose flag is this?', blurb: 'Know them by their colors.' },
  { id: 'population', name: 'Population', ask: 'Which country has more people?', blurb: 'Two countries. Which has more people?' },
  { id: 'identify', name: 'Identify', ask: 'Which country has this capital?', blurb: 'From the capital back to the country.' },
  { id: 'landmark', name: 'Landmarks', ask: 'Which country is this in?', blurb: 'See the place, name the country.' },
  { id: 'borders', name: 'Borders', ask: 'Which country borders', blurb: 'One country lights up. Name a neighbor.' },
  { id: 'territory', name: 'Territories', ask: '', blurb: 'Greenland, Guam, Gibraltar and more.' },
  { id: 'trivia', name: 'Trivia', ask: '', blurb: '540 questions about the world.' },
]
export const modeById = Object.fromEntries(MODES.map(m => [m.id, m]))
/** Games played on the map. They need the map file. */
export const ON_MAP = ['map', 'find', 'borders', 'territory']
export const LEVELS = [{ id: 'easy', name: 'Easy' }, { id: 'medium', name: 'Medium' }, { id: 'hard', name: 'Hard' }, { id: 'extreme', name: 'Extreme' }, { id: 'rising', name: 'Rising' }]
export const levelName = id => LEVELS.find(l => l.id === id)?.name || ''
export const gameName = id => (id === 'mixed' ? 'Mixed' : modeById[id]?.name || '')
/** What Find It can ask for. The keys are FINDS in questions.js. */
export const FIND_KINDS = [
  { id: 'countries', name: 'Countries', blurb: 'You get a name. Tap it on the map.', note: 'You get a country. Tap it on the map.' },
  { id: 'capitals', name: 'Capitals', blurb: 'You get a capital. Tap its country.', note: 'You get a capital, such as Nairobi. Tap the country it is the capital of.' },
  { id: 'states', name: 'States', blurb: 'You get a US state. Tap it on the map.', note: 'You get one of the 50 US states. Tap it on a map of the United States.' },
  { id: 'statecaps', name: 'State capitals', blurb: 'You get a state capital. Tap its state.', note: 'You get the capital of a US state, such as Denver. Tap the state it is in.' },
]
export const findKind = id => FIND_KINDS.find(k => k.id === id) || FIND_KINDS[0]
/** A round's game, and what Find It asked for if that was not countries: "Find It: state capitals". */
export const roundName = r => gameName(r.mode) + (r.mode === 'find' && r.finds && r.finds !== 'countries' ? `: ${findKind(r.finds).name.toLowerCase()}` : '')
export const CATEGORY = { geography: 'Geography', history: 'History', culture: 'Culture', flags: 'Flags', science: 'Science', modern: 'Modern world', capitals: 'Capitals' }
