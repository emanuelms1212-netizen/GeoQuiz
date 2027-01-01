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
/** What Map Quiz and Find It can ask about, and what each of the two says about it. The keys are FINDS in questions.js. */
export const FIND_KINDS = [
  { id: 'countries', name: 'Countries', map: 'A country lights up. Name it.', find: 'You get a name. Tap it on the map.', note: 'Map Quiz lights up a country and you name it. Find It gives you the name and you tap it.' },
  { id: 'capitals', name: 'Capitals', map: 'A country lights up. Name its capital.', find: 'You get a capital. Tap its country.', note: 'Map Quiz lights up a country and you name its capital. Find It gives you the capital and you tap its country.' },
  { id: 'states', name: 'States', map: 'A US state lights up. Name it.', find: 'You get a US state. Tap it on the map.', note: 'The 50 US states, on a map of the United States.' },
  { id: 'statecaps', name: 'State capitals', map: 'A US state lights up. Name its capital.', find: 'You get a state capital. Tap its state.', note: 'The capitals of the 50 US states, on a map of the United States.' },
]
export const findKind = id => FIND_KINDS.find(k => k.id === id) || FIND_KINDS[0]
/** The games that choice is for. */
export const hasKinds = mode => mode === 'map' || mode === 'find'
/** A round's game, and what it asked about if that was not countries: "Find It: state capitals". */
export const roundName = r => gameName(r.mode) + (hasKinds(r.mode) && r.finds && r.finds !== 'countries' ? `: ${findKind(r.finds).name.toLowerCase()}` : '')
export const CATEGORY = { geography: 'Geography', history: 'History', culture: 'Culture', flags: 'Flags', science: 'Science', modern: 'Modern world', capitals: 'Capitals' }
