// Browser-only preference. Even with a hidden selection, no lobby rule changes.
import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { maps } from '../public/maps.js'

const { url, tab, done } = await setup()
const captures = process.env.FILTER_CAPTURE
try {
  const p = await tab(1360, 780)
  let state
  const sent = []
  p.on('websocket', (socket) => {
    socket.on('framesent', ({ payload }) => sent.push(JSON.parse(payload)))
    socket.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') state = m
    })
  })
  const selected = (selector) => p.locator(selector + ' [aria-pressed=true]')
  const filter = (size) => p.selectOption('#arena-filter', String(size))
  const all = Object.keys(maps)
  await p.goto(url)
  await p.waitForSelector('#arena-filter:visible')
  const seen = []
  for (const size of [1, 2, 3, 4]) {
    await filter(size)
    for (const card of await p.locator('#maps button:visible').all()) {
      assert.equal(await card.getAttribute('data-suggest'), String(size))
      assert.ok((await card.locator('small').innerText()).startsWith(size + 'v' + size))
      seen.push(await card.getAttribute('data-map'))
    }
    assert.equal(await selected('#team-size').getAttribute('data-size'), '1')
    assert.equal(await selected('#maps').getAttribute('data-map'), 'spillway')
  }
  assert.deepEqual(seen.sort(), all.sort())
  assert.match(await p.textContent('#arena-summary'), /Spillway/)
  if (captures) await p.screenshot({ path: captures + '/filtered.jpg' })
  await p.click('#maps [data-map=oilrig]')
  await filter(1)
  assert.match(await p.textContent('#arena-summary'), /Oil Rig/)
  assert.equal(new URL(p.url()).search, '?map=oilrig')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1100, 680],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    const clipped = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll('#arena-guide, #arena-filter, #arena-reset, #maps button'),
      )
        .filter(
          (b) =>
            b.offsetWidth &&
            (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth + 1),
        )
        .map((x) => x.id || x.textContent),
    )
    assert.deepEqual(clipped, [], 'clipped controls at ' + width)
    if (captures) await p.screenshot({ path: captures + '/filtered-' + width + '.jpg' })
  }
  await p.click('#action')
  await p.waitForSelector('#link:visible')
  assert.equal(state.map, 'oilrig')
  assert.equal(state.teamSize, 1)
  const invite = p.url(),
    epoch = state.epoch
  const start = sent.length
  await filter(2)
  await filter(4)
  await p.click('#arena-reset')
  assert.equal(await p.locator('#maps button:visible').count(), all.length)
  assert.equal(await p.locator('#arena-filter').inputValue(), '')
  assert.equal(invite, p.url())
  assert.equal(state.epoch, epoch)
  assert.ok(!sent.slice(start).some((m) => ['map', 'teamSize', 'mode'].includes(m.type)))
  await p.click('#team-size [data-size="4"]')
  await p.waitForSelector('#team-size [data-size="4"][aria-pressed=true]')
  await filter(1)
  await p.click('#maps [data-map=vault]')
  await p.waitForSelector('#world[data-map=vault]')
  assert.equal(state.map, 'vault')
  assert.equal(state.teamSize, 4)
  assert.equal(p.url(), invite)
  assert.equal(state.players.length, 8)
  console.log(
    'Advisory filters cover all ' +
      all.length +
      ' maps. 1v1 Oil Rig and 4v4 Vault confirmed in the same room.',
  )
} finally {
  await done()
}
