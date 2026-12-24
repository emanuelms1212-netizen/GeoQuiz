// Every country, by hand: found and tapped in Find It, and seen lit in Map Quiz.
import fs from 'node:fs'
import { game, ok, DESK, IPHONE } from './kit.mjs'
const ids = JSON.parse(fs.readFileSync('public/data/countries.json')).map(c => c.id), PARTS = 4
const tests = [], log = {}
export const report = () => Object.entries(log).map(([k, v]) => `${k}: ${v.n} of 197 countries (most taps ${v.max || 1})`)
// The app only asks what is not in `asked`, so each part covers its own quarter and all four cover everything.
const roundFor = (mode, mine) => ({ v: 1, mode, difficulty: 'medium', format: 'endless', review: false, queue: [], n: 0, phase: 'told', given: 'x', right: true, marks: ['ok'], correct: 0, streak: 0, bestStreak: 0, lives: null, left: null, asked: ids.filter(i => !mine.includes(i)), missed: [], found: [], at: Date.now(), ms: 0, q: { mode, id: 'FR', country: 'FR', answer: 'FR', name: 'France', options: mode === 'find' ? null : ['France', 'x', 'y', 'z'], accept: [], typed: false, fact: '', q: 'q', c: 'c', continent: 'Europe' } })

for (const [kind, ctx, name] of [['chrome', DESK, 'Find It, desktop Chrome, mouse'], ['webkit', IPHONE, 'Find It, iPhone Safari engine, touch']]) for (let part = 0; part < PARTS; part++) tests.push([`${name} ${part + 1}/${PARTS}`, async () => {
  const mine = ids.filter((_, i) => i % PARTS === part), g = await game(kind, ctx, { settings: { difficulty: 'medium', format: 'endless' }, store: { geoQuizRound: roundFor('find', mine) } }), seen = new Set()
  await g.go('play/find'); await g.p.waitForSelector('.btn-next'); await g.next()
  while (seen.size < mine.length) {
    const { q, correct } = await g.round(); ok(mine.includes(q.country) && !seen.has(q.country), `${q.country} asked twice`)
    ok(await g.p.locator('.plate b').textContent() === q.name, 'sign shows another name')
    await g.settle(); await g.hit(g.p.getByLabel('Show the whole world')); await g.p.waitForTimeout(30)
    const taps = await g.pickOnMap(q.country); ok(taps <= 6, `${q.country} took ${taps} taps`)
    const r = await g.round(); ok(r.right === true && r.given === q.country && r.correct === correct + 1, `${q.name}: tapped it, the game heard ${r.given}`)
    seen.add(q.country); const l = (log[name] ||= { n: 0, max: 0 }); l.n++; l.max = Math.max(l.max, taps); await g.next()
  }
  await g.done()
}])

// Gold pixels must sit on the asked country and nowhere else.
const lit = id => {
  const el = document.querySelector('.map canvas'), { model, vp } = el.geo, c = model.byId.get(id), v = vp.view, [w, h] = vp.size, k = el.width / w, d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
  const boxes = c.polys.map(p => p.box).concat((c.pins || []).map(p => [p[0], p[1], p[0], p[1]])).map(b => [(b[0] - v.x) * v.s + w / 2 - 14, (b[1] - v.y) * v.s + h / 2 - 14, (b[2] - v.x) * v.s + w / 2 + 14, (b[3] - v.y) * v.s + h / 2 + 14])
  let on = 0, off = 0
  for (let y = 0; y < el.height; y += 2) for (let x = 0; x < el.width; x += 2) { const i = (y * el.width + x) * 4; if (Math.abs(d[i] - 255) > 6 || Math.abs(d[i + 1] - 191) > 12 || Math.abs(d[i + 2] - 63) > 40) continue; const X = x / k, Y = y / k; boxes.some(b => X >= b[0] && X <= b[2] && Y >= b[1] && Y <= b[3]) ? on++ : off++ }
  return { on, off }
}
for (const [kind, ctx, name] of [['chrome', DESK, 'Map Quiz highlight, desktop Chrome'], ['webkit', IPHONE, 'Map Quiz highlight, iPhone Safari engine']]) for (let part = 0; part < 3; part++) tests.push([`${name} ${part + 1}/3`, async () => {
  const mine = ids.filter((_, i) => i % 3 === part), g = await game(kind, ctx, { settings: { difficulty: 'medium', format: 'endless' }, store: { geoQuizRound: roundFor('map', mine) } }), seen = new Set()
  await g.go('play/map'); await g.p.waitForSelector('.btn-next'); await g.next()
  while (seen.size < mine.length) {
    const { q } = await g.round(); ok(mine.includes(q.country) && !seen.has(q.country), `${q.country} asked twice`); await g.settle()
    let px, late = 0; for (; late < 8; late++) { px = await g.p.evaluate(lit, q.country); if (px.on >= 6) break; await g.p.waitForTimeout(150) }
    if (late) { const s = await g.p.evaluate(() => { const { vp } = document.querySelector('.map canvas').geo; return { v: vp.view, h: document.hidden, n: vp.size } }); console.log(`    late ${q.country} ${late} ${JSON.stringify(s)}`) }
    ok(px.on >= 6, `${q.answer} is not visibly lit (${px.on})`); ok(px.off === 0, `${q.answer}: ${px.off} lit pixels outside it`)
    await g.hit(g.p.locator('.option').filter({ has: g.p.getByText(q.answer, { exact: true }) })); await g.p.waitForSelector('.foot.is-correct'); seen.add(q.country); (log[name] ||= { n: 0 }).n++; await g.next()
  }
  await g.done()
}])
export default tests
