import fs from 'node:fs'
import { makeData } from '../src/game/questions.js'
import { buildModel } from '../src/map/model.js'
export const J = p => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url)))
export const countries = J('public/data/countries.json'), landmarks = J('public/data/landmarks.json')
export const trivia = ['geography', 'history', 'culture', 'flags', 'science', 'modern', 'capitals'].flatMap(f => J(`public/data/trivia/${f}.json`))
export const data = makeData(countries, landmarks, trivia)
export const mapFile = J('public/data/map.json')
export const model = buildModel(mapFile)
/** A localStorage for Node. */
export function fakeStorage() {
  const m = new Map()
  globalThis.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }
  return m
}
export const seeded = (a = 1) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
