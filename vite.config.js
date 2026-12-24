import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
    fs.writeFileSync(path.join(dist, 'sw.js'), fs.readFileSync('scripts/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__SHELL__', JSON.stringify(shell)).replace('__FLAGS__', JSON.stringify(list('flags'))))
  },
})

export default defineConfig({ plugins: [react(), serviceWorker()] })
