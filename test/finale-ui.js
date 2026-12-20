import { matchFixture, until } from './match-fixture.js'
import assert from 'node:assert/strict'

const names = ['Biscuit', 'WWWWWWWWWWWWWWWW']
const match = await matchFixture({ names, reduced: true })
const snapshot = process.env.FINALE_REVIEW
async function plate(p, i, feature) {
  await p.waitForSelector('#match-finale[data-feature="' + feature + '"]:visible')
  assert.equal(await p.textContent('.match-summary strong'), i ? 'Match won' : 'Match lost')
  const score = i ? /2 +– +0 +\/ +2 rounds/ : /0 +– +2 +\/ +2 rounds/
  assert.match(await p.textContent('.match-summary span'), score)
  assert.equal(
    await p.textContent('.match-star span'),
    feature === 'winner' ? 'Winner' : 'Runner-up',
  )
  assert.equal(await p.textContent('.match-star strong'), names[Number(feature === 'winner')])
  assert(await p.isHidden('#hud'))
  assert(await p.isHidden('#menu'))
  const rect = await p.locator('.match-star strong').boundingBox()
  assert(rect.x > 0 && rect.x + rect.width < p.viewportSize().width, JSON.stringify(rect))
  assert(
    await p.locator('.match-star strong').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  )
  if (snapshot) {
    await p.waitForTimeout(feature === 'winner' ? 0.51e3 : 0.57e3)
    await p.screenshot({ path: snapshot + '/' + feature + '-' + i + '.jpg' })
  }
}
try {
  const pages = await match.start()
  const [host, guest] = pages
  const game = await match.round(1)
  game.damage(0, 100)
  await until(() => pages.every((p) => p.s.phase === 'result'))
  for (const p of pages) await p.waitForSelector('#recap:visible')
  await host.waitForTimeout(720)
  for (const p of pages) assert(await p.isHidden('#match-finale'))
  game.ticks = 3
  await match.round(2)
  await guest.setViewportSize({ width: 390, height: 840 })
  game.damage(0, 100)
  await until(() => pages.every((p) => p.s.phase === 'match'))
  for (const feature of ['winner', 'loser'])
    await Promise.all(pages.map((p, i) => plate(p, i, feature)))
  await host.keyboard.press('Escape')
  await host.waitForSelector('#action:visible')
  assert(await host.isHidden('#match-finale'))
  assert(await guest.isVisible('#match-finale'))
  await guest.waitForSelector('#action:visible')
  assert(await guest.isHidden('#match-finale'))
  await guest.setViewportSize({ width: 1104, height: 648 })
  await match.ready()
  await match.round(1)
  assert.equal(game.history, '')
  game.damage(1, 100)
  await until(() => pages.every((p) => p.s.phase === 'result'))
  game.ticks = 3
  await match.round(2)
  game.damage(1, 100)
  await Promise.all(
    pages.map((p) => p.waitForSelector('#match-finale[data-feature="winner"]:visible')),
  )
  for (const p of pages) assert.equal(await p.textContent('.match-star strong'), names[0])
  await host.click('#match-finale button')
  await guest.keyboard.press('Enter')
  for (const p of pages) {
    await p.waitForSelector('#action:visible')
    assert(await p.isHidden('#match-finale'))
    assert.equal(await p.getAttribute('body', 'data-finale'), null)
  }
  console.log(
    'Two players, two match finishes, no round ceremony, names, reduced motion, narrow viewport, skip and rematch passed',
  )
} finally {
  await match.close()
}
