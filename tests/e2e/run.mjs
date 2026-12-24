/**
 * Browser tests against the built game. `npm run build` first.
 *   node tests/e2e/run.mjs [countries|modes|flows] [text to match]
 */
import { spawn } from 'node:child_process'
import os from 'node:os'
import { closeAll, URL } from './kit.mjs'
const [, , only = '', match = ''] = process.argv, own = !process.env.GEO_URL
const server = own ? spawn('node_modules/.bin/vite', ['preview', '--port', new globalThis.URL(URL).port, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' }) : null
for (let i = 0; ; i++) { try { await fetch(URL); break } catch { if (i > 60) { console.error('server did not start'); process.exit(1) } await new Promise(r => setTimeout(r, 200)) } }
const files = ['countries', 'modes', 'flows'].filter(f => !only || f === only), mods = await Promise.all(files.map(f => import(`./${f}.mjs`)))
const queue = mods.flatMap(m => m.default).filter(([n]) => n.includes(match)), total = queue.length, t0 = Date.now(); let bad = 0
await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.availableParallelism() >> 1)) }, async () => {
  for (let t; (t = queue.shift());) { const s = Date.now(); try { await t[1](); console.log(`✔ ${t[0]} (${((Date.now() - s) / 1000).toFixed(1)} s)`) } catch (e) { bad++; console.log(`✖ ${t[0]}\n    ${String(e.message).split('\n').slice(0, 4).join('\n    ')}`) } }
}))
for (const m of mods) for (const l of m.report?.() || []) console.log('  ' + l)
console.log(`${total - bad} of ${total} passed in ${((Date.now() - t0) / 1000).toFixed()} s`)
await closeAll(); server?.kill(); process.exit(bad ? 1 : 0)
