import { chromium, devices, webkit } from 'playwright'
const PORT = 4200 + process.pid % 700
export const URL = process.env.GEO_URL || `http://127.0.0.1:${PORT}/`
const phone = name => { const { defaultBrowserType, ...d } = devices[name]; return d }
export const DESK = { viewport: { width: 1280, height: 800 } }, IPHONE = phone('iPhone 13'), SE = { ...phone('iPhone SE'), viewport: { width: 320, height: 568 } }, SIDE = { ...IPHONE, viewport: { width: 750, height: 342 } }
const open = {}
export const browser = kind => (open[kind] ||= kind === 'webkit' ? webkit.launch() : chromium.launch({ channel: 'chrome' }))
export const closeAll = async () => { for (const b of Object.values(open)) await (await b).close() }
export const ok = (v, text) => { if (!v) throw new Error(text) }
export const same = (a, b, text) => ok(JSON.stringify(a) === JSON.stringify(b), `${text}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`)
const PIX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEAQF/0Y4kXQAAAABJRU5ErkJggg==', 'base64')

/** The button that shows the whole map, continent or country again. */
const HOME = /^Show (the whole|all of)/
/** A wrong answer on the map that is easy to tap. */
const other = (id, area) => { const [a, b] = id.startsWith('US-') ? ['US-TX', 'US-MT'] : { Africa: ['DZ', 'CD'], Asia: ['CN', 'SA'], Europe: ['FR', 'UA'], 'North America': ['US', 'MX'], 'South America': ['BR', 'AR'], Oceania: ['AU', 'PG'] }[area] || ['BR', 'CN']; return id === a ? b : a }
/** A page with the given saves. Any console error or exception fails the test that opened it. */
export async function game(kind, ctx, { store = {}, settings = {}, sw = false, photos = true, calm = true, expect = [] } = {}) {
  const c = await (await browser(kind)).newContext({ ...ctx, serviceWorkers: sw ? 'allow' : 'block', reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage(), errors = []
  const noisy = t => !/Service Worker registration blocked|\[SW\]/.test(t) && !expect.some(e => e.test(t))
  p.on('console', m => { if (m.type() === 'error' && noisy(m.text())) errors.push(m.text()) }); p.on('pageerror', e => errors.push('exception: ' + e.message))
  p.on('dialog', d => { errors.push('dialog'); d.dismiss() })
  if (!sw) await c.route(/wikimedia\.org/, r => (photos ? r.fulfill({ body: PIX, contentType: 'image/png' }) : r.abort()))
  const all = { geoQuizSettings: { difficulty: 'easy', format: 'ten', sound: false, autoNext: false, ...settings }, ...store }
  await p.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) }, all)
  p.setDefaultTimeout(9000)
  const g = {
    p, c, errors, touch: !!ctx.hasTouch,
    go: hash => p.goto(URL + '#/' + hash),
    round: () => p.evaluate(() => JSON.parse(localStorage.getItem('geoQuizRound'))),
    read: k => p.evaluate(k => JSON.parse(localStorage.getItem(k)), k),
    hit: loc => (ctx.hasTouch ? loc.tap() : loc.click()),
    at: (x, y) => (ctx.hasTouch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)),
    settle: () => p.waitForTimeout(240),       // the game ignores taps meant for the previous question
    fits: async where => { const o = await p.evaluate(() => { const w = innerWidth, bad = []; for (const e of document.querySelectorAll('button,h1,h2,p,b,input,summary,.option span')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > w + 1 || r.left < -1) && !e.closest('.map,.hero-text')) bad.push(`${e.className || e.tagName}:${e.textContent.slice(0, 20)}`); if (/^(H1|H2|B)$|btn|option/.test(e.tagName + e.className) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && r.width) bad.push(`clipped ${e.textContent.slice(0, 24)}`) } for (const s of document.querySelectorAll('.seg')) { const a = s.getBoundingClientRect(); for (const b of s.children) { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), c = b.getBoundingClientRect(); if (t.left < c.left - 1 || t.right > c.right + 1 || c.right > a.right) bad.push(`${b.textContent} spills out of its button`) } } if (document.documentElement.scrollWidth > w) bad.push('page scrolls sideways'); return bad }); ok(!o.length, `${where}: ${o.slice(0, 4).join(' | ')}`) },
    async answer(right = true, m) {
      await p.waitForFunction(() => document.querySelector('.play-stage') && !document.querySelector('.btn-next') && localStorage.getItem('geoQuizRound') !== null)
      const q = (await g.round()).q; await g.settle()
      if (q.mode === 'find') { const id = right ? q.answer : other(q.answer, (await g.round()).area); if (!right) { await g.hit(p.getByLabel(HOME)); await p.waitForTimeout(60) } await g.pickOnMap(id) }
      else if (q.typed) { if (right) { await p.fill('#answer', q.answer.toLowerCase()); await g.hit(p.locator('.type .btn-main')) } else await g.hit(p.getByText('I don’t know')) }
      else { const want = right ? q.answer : q.options.find(o => o !== q.answer); await g.hit(p.locator(q.mode === 'population' ? '.pop' : '.option').filter({ has: p.getByText(want, { exact: true }).and(p.locator(':not(kbd)')) })).catch(async e => { throw new Error(`${want} is not on screen for ${q.id}. Saved: ${(await g.round())?.q.id}, on screen: ${await p.locator('body').innerText().then(t => t.replace(/\s+/g, ' ').slice(0, 260))}\n${e.message}`) }) }
      await p.waitForSelector(right ? '.foot.is-correct' : '.foot.is-wrong')
      return q
    },
    /** Finds a country the way a player does: tap its spot; if the map comes closer, tap again. */
    async pickOnMap(id, limit = 7) {
      // on the picture of Europe only the west of Russia shows, so tap Moscow instead of the middle of the country
      const spot = id === 'RU' && (await g.round())?.area === 'Europe' ? [562.45, 74.01] : null
      for (let i = 1; i <= limit; i++) {
        const s = await p.evaluate(([id, spot]) => { const el = document.querySelector('.map canvas'), { model, vp } = el.geo, c = model.byId.get(id), r = el.getBoundingClientRect(), [w, h] = vp.size, q = spot || (c.pins ? c.pins[0] : c.at), v = vp.view; return { x: r.left + (q[0] - v.x) * v.s + w / 2, y: r.top + (q[1] - v.y) * v.s + h / 2, z: v.s, l: r.left, t: r.top, w, h } }, [id, spot])
        if (s.x < s.l + 3 || s.y < s.t + 3 || s.x > s.l + s.w - 3 || s.y > s.t + s.h - 3) { if (i > 1) throw new Error(`${id} is off screen`); await g.hit(p.getByLabel(HOME)); await p.waitForTimeout(60); continue }
        if (await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [s.x, s.y]) !== 'CANVAS') {   // under a button or the sign: drag the map aside
          await p.evaluate(([dx, dy]) => { const { vp } = document.querySelector('.map canvas').geo; vp.jump({ ...vp.view, x: vp.view.x + dx / vp.view.s, y: vp.view.y + dy / vp.view.s }) }, [s.x > s.l + s.w / 2 ? 90 : 0, s.y < s.t + s.h / 2 ? -80 : 0]); continue
        }
        await g.at(s.x, s.y); await p.waitForTimeout(35)
        if (!await p.locator('.foot.is-correct, .foot.is-wrong, .atlas-card h2').count()) { await p.waitForTimeout(60); if (await p.locator('.foot.is-correct, .foot.is-wrong, .atlas-card h2').count()) return i; continue }
        return i
      }
      throw new Error(`${id} could not be chosen in ${limit} taps`)
    },
    next: () => g.hit(p.locator('.btn-next')),
    done: async () => { ok(!errors.length, `console: ${errors.slice(0, 3).join(' | ')}`); await c.close() },
  }
  return g
}
