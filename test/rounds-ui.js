import { setup } from './browser.js'
import { Game } from '../game.js'
import { Hunt } from '../hunt.js'
import assert from 'node:assert/strict'

// Use browser actions for setup, votes, picker and retry. Force round
// outcomes and advance quiet countdown ticks on the loopback test server.
const { url, tab, done } = await setup({ friends: true })
const tick = Game.prototype.tick
let game
Game.prototype.tick = function () {
  if (this.online[0]) game = this
  tick.call(this)
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const until = async (f) => {
  const end = Date.now() + 16000
  while (!f()) {
    assert(Date.now() < end, String(f))
    await delay(35)
  }
}
async function page(url) {
  const p = await tab(1280, 720)
  p.setDefaultTimeout(15000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const s = JSON.parse(payload)
      if (s.type === 'state') p.s = s
    }),
  )
  await p.goto(url)
  await p.waitForSelector('#menu:visible')
  return p
}
async function live(pages, round) {
  for (const p of pages) {
    await p.waitForSelector('#round-picker:visible')
    assert.match(await p.textContent('#round-picker .eyebrow'), new RegExp('Round ' + round))
    assert(await p.isVisible('.pick-score'))
    await p.click('#pick-confirm')
  }
  await until(() => game.phase === 'countdown')
  game.ticks = 3
  await until(() => pages.every((p) => p.s?.phase === 'live' && p.s.round === round))
  for (const p of pages) {
    await p.waitForSelector('#round-progress:visible')
    await p.waitForSelector('#round-call:visible')
  }
}
async function outcome(pages, who, final = false) {
  const g = game
  if (who === 'draw') g.ticks = 1
  else if (who === 0) {
    for (let i = 1; i < g.players.length; i += 2) g.damage(i, 100)
  } else g.damage(0, 100)
  const phase = final ? 'match' : 'result'
  await until(() => pages.every((p) => p.s.phase === phase))
  for (const p of pages) await p.waitForSelector('#recap:visible')
  assert.equal(g.phase, phase)
  if (!final) g.ticks = 5
}
try {
  const h = await page(url + '?map=mercato&free')
  assert.equal(await h.inputValue('#round-goal'), '5')
  await h.selectOption('#round-goal', '2')
  await h.click('#action')
  await h.waitForSelector('#copy:visible')
  await until(() => h.s?.config.goal === 2)
  await h.selectOption('#round-goal', '3')
  await until(() => h.s.config.goal === 3)
  await h.selectOption('#round-goal', '2')
  await until(() => h.s.config.goal === 2)
  const v = await page(h.url())
  await until(() => v.s?.phase === 'ready' && h.s.phase === 'ready')
  assert.equal(v.s.config.goal, 2)
  assert(await v.isHidden('#round-goal'))
  await v.check('#free-cursor')
  for (const p of [h, v]) await p.click('#action')
  const pages = [h, v]
  await live(pages, 1)
  await outcome(pages, 0)
  await live(pages, 2)
  assert.match(await h.textContent('#round-progress'), /Match point.*W/)
  assert.match(await v.textContent('#round-progress'), /Rival match point.*L/)
  await outcome(pages, 'draw')
  await live(pages, 3)
  assert.match(await h.textContent('#round-progress'), /W D/)
  await outcome(pages, 1)
  await live(pages, 4)
  for (const p of pages) assert.match(await p.textContent('#round-progress'), /Deciding round/)
  await outcome(pages, 1, true)
  await h.waitForSelector('#action:visible')
  assert.equal(
    await h
      .locator('#round-log span')
      .allTextContents()
      .then((a) => a.join('')),
    'WDLL',
  )
  assert.equal(
    await v
      .locator('#round-log span')
      .allTextContents()
      .then((a) => a.join('')),
    'LDWW',
  )
  for (const p of pages) await p.click('#action')
  await live(pages, 1)
  assert.equal(h.s.history, '')
  assert.deepEqual(h.s.scores, [0, 0])
  console.log('Two browser perspectives, draw, deciding round, final log and rematch passed')
  await h.close()
  await v.close()
  const b = await page(url + '?map=solstice&free')
  await b.click('#training')
  await b.click('#train-bots')
  await b.click('[data-drill=sweep]')
  await b.click('[data-series="3"]')
  await b.click('#train-go')
  await live([b], 1)
  assert(game instanceof Hunt)
  assert.equal(b.s.hunt.series, 3)
  await outcome([b], 0)
  await live([b], 2)
  assert.match(await b.textContent('#round-progress'), /You 1 – 0 Bots.*Set point/)
  await outcome([b], 1)
  await live([b], 3)
  assert.match(await b.textContent('#round-progress'), /Deciding round/)
  await outcome([b], 0, true)
  await b.waitForSelector('#action:visible')
  assert.equal(await b.textContent('#title'), 'Set won')
  assert.match(await b.textContent('#sub'), /2 – 1.*8 \/ 12/)
  await b.click('#action')
  await live([b], 1)
  assert.equal(b.s.history, '')
  assert.equal(b.s.hunt.summary.total, 0)
  console.log('Best-of-three bot series, resets, combined stats and retry passed')
} finally {
  Game.prototype.tick = tick
  await done()
}
