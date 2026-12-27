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
  { id: 'territory', name: 'Territories', ask: '', blurb: 'The UN’s 17 non-self-governing territories.' },
  { id: 'trivia', name: 'Trivia', ask: '', blurb: '520 questions about the world.' },
]
export const modeById = Object.fromEntries(MODES.map(m => [m.id, m]))
/** Games played on the map. They need the map file. */
export const ON_MAP = ['map', 'find', 'borders', 'territory']
export const LEVELS = [{ id: 'easy', name: 'Easy' }, { id: 'medium', name: 'Medium' }, { id: 'hard', name: 'Hard' }, { id: 'extreme', name: 'Extreme' }, { id: 'rising', name: 'Rising' }]
export const levelName = id => LEVELS.find(l => l.id === id)?.name || ''
export const gameName = id => (id === 'mixed' ? 'Mixed' : modeById[id]?.name || '')
export const CATEGORY = { geography: 'Geography', history: 'History', culture: 'Culture', flags: 'Flags', science: 'Science', modern: 'Modern world', capitals: 'Capitals' }
