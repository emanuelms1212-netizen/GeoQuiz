// Every place's Wikipedia link, checked against Wikipedia itself. Needs the internet, so it is not part of `npm test`: node tests/wiki.mjs
import { data } from './helpers.mjs'
import { isState } from '../src/game/states.js'
import { wikiTitle } from '../src/game/wiki.js'
const all = [...data.placeById.values()].filter(c => !isState(c.id)); let bad = 0
for (let i = 0; i < all.length; i += 50) {
  const part = all.slice(i, i + 50), url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=description|pageprops&ppprop=disambiguation&titles=' + encodeURIComponent(part.map(wikiTitle).join('|'))
  const { query } = await (await fetch(url)).json(), pages = new Map(query.pages.map(p => [p.title, p]))
  for (const c of part) { const p = pages.get(wikiTitle(c)); if (!p || p.missing || !p.description || p.pageprops) { bad++; console.log(`✖ ${c.name}: ${wikiTitle(c)}`, p || '') } }
}
console.log(`${all.length - bad} of ${all.length} links lead to the right kind of page`); process.exit(bad ? 1 : 0)
