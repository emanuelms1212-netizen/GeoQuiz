// Every game from the menu to the results, again, and back to the menu, in every kind of round.
import { DESK, game, IPHONE, ok, same, SE } from './kit.mjs'
const MODES = [['map', 'Map Quiz'], ['find', 'Find It'], ['capital', 'Capitals'], ['flag', 'Flags'], ['population', 'Population'], ['identify', 'Identify'], ['landmark', 'Landmarks'], ['trivia', 'Trivia'], ['borders', 'Borders'], ['territory', 'Territories']]
const tests = [], score = g => g.p.locator('.res-score').evaluate(async e => { let a; do { a = e.textContent; await new Promise(r => setTimeout(r, 60)) } while (a !== e.textContent); return parseInt(a) })
for (const [id, name] of MODES) for (const [kind, ctx, where] of [['chrome', DESK, 'desktop'], ['webkit', IPHONE, 'iPhone']]) {
  tests.push([`${name}, ${where}: ten questions, results, again, menu`, async () => {
    const g = await game(kind, ctx, { settings: { difficulty: where === 'iPhone' ? 'medium' : 'easy' } }), { p } = g
    await g.go(''); await g.hit(p.locator('.game').filter({ has: p.getByText(name, { exact: true }) })); const seen = new Set()
    for (let i = 0; i < 10; i++) { const q = await g.answer(i % 4 !== 1); ok(!seen.has(q.id), `${q.id} repeated`); seen.add(q.id); if (i < 2) await g.fits(`${name} ${where}`); if (i % 4 === 1) ok((await p.locator('.foot').textContent()).includes(q.c.split(' (')[0]) || id === 'find', 'the right answer is not shown'); await g.next() }
    await p.waitForSelector('.results'); same(await score(g), 7, 'score'); await g.fits(`${name} results ${where}`)
    ok(/Review the 3 you missed/.test(await p.locator('.res-actions').textContent()), 'no review button'); same(await p.locator('.missed li').count(), 3, 'missed list')
    same((await g.read('geoQuizHistory'))[id], { correct: 7, total: 10 }, 'saved score'); same((await g.read('geoQuizReview')).length, 3, 'review list'); same(await g.read('geoQuizRound'), null, 'finished round still saved')
    await g.hit(p.getByText('Play again')); await p.waitForSelector('.play-stage'); same((await g.round())?.marks ?? [], [], 'fresh round')
    await g.answer(true); await g.hit(p.getByLabel('Leave the game')); await p.waitForSelector('.games'); ok(await p.locator('.resume').isVisible(), 'no way to continue'); ok((await p.locator('.game').filter({ hasText: name }).textContent()).includes('Best 7/10'), 'best not on the card')
    await g.done()
  }])
}
for (const [id, name] of MODES) {
  tests.push([`${name}: 3 lives, 60 seconds and endless`, async () => {
    const g = await game('chrome', DESK, { settings: { format: 'lives' } }), { p } = g
    await g.go(`play/${id}`); await p.waitForSelector('.play-stage'); await g.answer(true); await g.next()
    for (let i = 0; i < 3; i++) { await g.answer(false); same(await p.locator('.heart.is-lost').count(), i + 1, 'hearts lost'); await g.next() }
    await p.getByText('Out of lives').waitFor(); same(await score(g), 1, 'lives score'); await g.hit(p.getByText('All games'))
    await g.hit(p.getByRole('radio', { name: '60 seconds' })); await g.hit(p.locator('.game').filter({ has: p.getByText(name, { exact: true }) })); await p.waitForSelector('.clock')
    if (id === 'landmark') await p.waitForSelector('.is-ready, .is-failed')
    await g.answer(true); await p.waitForFunction(() => !document.querySelector('.foot.is-correct')); const a = +await p.locator('.clock i').textContent(); await p.waitForTimeout(1300); ok(+await p.locator('.clock i').textContent() < a, 'the clock stands still')
    // jump to the last second instead of waiting a minute
    const r = await g.round(); await g.go(''); await p.waitForSelector('.resume'); await p.evaluate(r => localStorage.setItem('geoQuizRound', JSON.stringify({ ...r, left: 900 })), r); await p.reload(); await g.hit(p.getByText('Continue')); await p.getByText('Time’s up').waitFor(); same(await score(g), 1, 'rush score'); await g.hit(p.getByText('All games'))
    await g.hit(p.getByRole('radio', { name: 'Endless' })); await g.hit(p.locator('.game').filter({ has: p.getByText(name, { exact: true }) })); for (let i = 0; i < 12; i++) { await g.answer(true); await g.next() }
    await g.hit(p.getByText('Finish here')); await p.waitForSelector('.results'); same(await score(g), 12, 'endless score'); await g.done()
  }])
  tests.push([`${name}: hard, picked from the menu, four choices`, async () => {
    const g = await game('webkit', IPHONE), { p } = g; await g.go(''); await g.hit(p.getByRole('radio', { name: 'Hard' })); await g.hit(p.locator('.game').filter({ has: p.getByText(name, { exact: true }) }))
    for (let i = 0; i < 10; i++) { const q = await g.answer(true); same([q.typed, await p.locator('#answer').count()], [false, 0], 'typing on hard'); if (i < 3) await g.fits(`${name} hard`); await g.next() }
    await p.waitForSelector('.results'); same(await score(g), 10, 'score'); ok(await g.read('geoQuizBests').then(b => b[`${id}|hard|ten`].score === 10), 'best not saved under hard'); await g.done()
  }])
  tests.push([`${name}: extreme${['find', 'population'].includes(id) ? '' : ', typed answers'}`, async () => {
    const g = await game(id === 'map' ? 'webkit' : 'chrome', id === 'map' ? IPHONE : SE, {}), { p } = g; let typed = 0
    await g.go(''); await g.hit(p.getByRole('radio', { name: 'Extreme' })); await g.fits('menu'); await g.hit(p.locator('.game').filter({ has: p.getByText(name, { exact: true }) })); await p.waitForSelector('.play-stage')
    for (let i = 0; i < 10; i++) { const q = await g.answer(i !== 4); typed += q.typed; if (i < 5) await g.fits(`${name} extreme`); await g.next() }
    await p.waitForSelector('.results'); same(await score(g), 9, 'score'); ok(['find', 'population'].includes(id) ? typed === 0 : typed === 10 || (id === 'trivia' && typed > 2), `${typed} typed`); await g.done()
  }])
}
export default tests
