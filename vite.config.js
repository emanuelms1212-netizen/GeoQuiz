import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/** Changes whenever a question or map file does. It is part of their address, so a new game never gets data an older one saved. */
const DATA = createHash('sha256')
for (const f of fs.readdirSync('public/data', { recursive: true }).filter(f => f.endsWith('.json')).sort()) DATA.update(f).update(fs.readFileSync(path.join('public/data', f)))
const dataVersion = DATA.digest('hex').slice(0, 10)

/** Writes dist/sw.js with the exact files of this build, so offline copies always match each other. */
const serviceWorker = () => ({
  name: 'service-worker',
  apply: 'build',
  closeBundle() {
    const dist = 'dist', list = (dir, keep = () => true) => fs.readdirSync(path.join(dist, dir), { recursive: true }).map(f => `/${dir}/${f}`.replaceAll('\\', '/')).filter(f => /\.\w+$/.test(f) && !/ \d+\.\w+$/.test(f) && keep(f))
    // other alphabets' font files are only fetched if a name needs them; unused legacy trivia files stay out
    const shell = ['/', '/manifest.json', ...list('assets', f => !/cyrillic|vietnamese|\.woff$/.test(f)), ...list('data', f => !/(easy|medium|hard)\.json$/.test(f)), ...list('icons')]
    const hash = createHash('sha256')
    for (const f of shell) hash.update(fs.readFileSync(path.join(dist, f === '/' ? 'index.html' : f)))
    fs.writeFileSync(path.join(dist, 'sw.js'), fs.readFileSync('scripts/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__SHELL__', JSON.stringify(shell.map(f => (f.startsWith('/data/') ? `${f}?v=${dataVersion}` : f)))).replace('__FLAGS__', JSON.stringify(list('flags'))))
  },
})

/** The early downloads in index.html must use the same address as the game. */
const earlyData = () => ({ name: 'early-data', transformIndexHtml: html => html.replaceAll('__DATA_VERSION__', dataVersion) })

export default defineConfig({ define: { __DATA_VERSION__: JSON.stringify(dataVersion) }, plugins: [react(), earlyData(), serviceWorker()] })
