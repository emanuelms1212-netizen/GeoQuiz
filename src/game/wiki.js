/** Where to read more. A few places share their name with something else, or go by a longer one there; tests/wiki.mjs checks them all. */
const TITLE = { GE: 'Georgia (country)', IE: 'Republic of Ireland', FM: 'Federated States of Micronesia', CD: 'Democratic Republic of the Congo', CV: 'Cape Verde', GM: 'The Gambia', BS: 'The Bahamas', VI: 'United States Virgin Islands', MF: 'Collectivity of Saint Martin' }
export const wikiTitle = place => TITLE[place.id] || place.name
export const wikiUrl = place => `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle(place).replaceAll(' ', '_'))}`
