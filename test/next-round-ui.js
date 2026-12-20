import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const host = await tab(960, 600)
  const guest = await tab(960, 600)
  const pages = [host, guest]
  for (const page of pages) {
    page.setDefaultTimeout(10000)
    page.connections = 0
    page.on('websocket', (ws) => {
      page.connections++
      ws.on('framereceived', ({ payload }) => {
        const message = JSON.parse(payload)
        if (message.type === 'state') page.state = message
      })
    })
  }
  // Both sockets must report the transition, independent of client prediction.
  async function both(test, label) {
    const deadline = Date.now() + 10000
    while (!pages.every((page) => page.state && test(page.state))) {
      if (Date.now() > deadline)
        assert.fail(label + ' ' + pages.map((p) => p.state?.phase + '/' + p.state?.round))
      await sleep(20)
    }
  }
  const keys = (method, key) => Promise.all(pages.map((p) => p.keyboard[method](key)))
  async function choose(round, numbers, styles) {
    await both((s) => s.round === round && s.phase === 'countdown', 'Expected countdown')
    for (const [i, page] of pages.entries()) {
      await page.waitForSelector('#round-picker:visible')
      assert.match(await page.textContent('#round-picker .eyebrow'), new RegExp('Round ' + round))
      assert(await page.isHidden('#hud'))
      await page.waitForFunction(() => !document.pointerLockElement)
      await page.keyboard.press(numbers[i])
      assert.equal(
        await page.getAttribute('[data-pick][aria-pressed=true]', 'data-pick'),
        styles[i],
      )
    }
    await both(
      (s) =>
        s.phase === 'countdown' && styles.every((style, i) => s.appearance[i]?.style === style),
      'Both choices accepted before the deadline',
    )
    // Hold movement on the picker itself. No repeat or fresh press at round start.
    if (round === 2) await keys('down', 'w')
    for (const page of [guest, host]) {
      await page.keyboard.press('Enter')
      await page.waitForSelector('#hud:visible')
      await page.waitForFunction(
        () => document.pointerLockElement === document.getElementById('world'),
      )
    }
    await both((s) => s.phase === 'live' && s.round === round, 'Expected live round')
    // A received frame can precede the client dispatching its live state.
    // Held movement starts above. A one-frame trigger tap needs the live HUD.
    for (const page of pages) {
      await page
        .locator('#hud #time')
        .getByText(/^\d+:\d{2}$/)
        .waitFor()
      assert.deepEqual(
        page.state.appearance.map((a) => a.style),
        styles,
      )
    }
  }

  await host.goto(url)
  await host.click('#action')
  await host.waitForSelector('#invite:visible')
  await guest.goto(await host.inputValue('#link'))
  for (const page of [guest, host]) {
    await page.bringToFront()
    await page.waitForFunction(
      () => document.querySelector('#title').textContent === 'Two connected',
    )
    await page.click('#action')
    if (page === guest) await page.waitForSelector('#menu[data-waiting]:visible')
  }
  await choose(1, ['2', '1'], ['Delta', 'Ember'])
  await keys('press', 'j')
  await both((s) => s.players.every((p) => p.ammo === 24), 'Primary counters decremented')
  await keys('press', '2')
  await both((s) => s.players.every((p) => p.sidearm), 'Both secondary slots selected')
  await keys('press', 'j')
  await both((s) => s.players.every((p) => p.handgunAmmo === 11), 'Secondary counters decremented')
  await host.keyboard.press('1')

  // Use normal movement and mouse input in the same open lane as play.js.
  await host.keyboard.down('d')
  await both((s) => s.players[0].x > 5, 'Host reached the lane')
  await host.keyboard.up('d')
  await both((s) => s.players[0].bloom === 0 && Math.abs(s.players[0].vx) < 0.01, 'Settled')
  const [p, q] = host.state.players
  const dx = Math.round((p.yaw - Math.atan2(p.x - q.x, p.z - q.z)) / 0.002)
  await host.evaluate(
    (movementX) => window.dispatchEvent(new MouseEvent('mousemove', { movementX })),
    dx,
  )
  await host.keyboard.press('j')
  await both((s) => s.phase === 'result' && s.round === 1, 'Round 1 result')
  const epoch = host.state.epoch
  for (const { state } of pages) {
    assert.deepEqual(state.scores, [1, 0])
    assert.equal(state.players[1].hp, 0)
    assert.equal(state.players[1].sidearm, true)
    assert.deepEqual(
      state.players.map((p) => p.ammo),
      [23, 24],
    )
    assert.deepEqual(
      state.players.map((p) => p.handgunAmmo),
      [11, 11],
    )
  }
  console.log('Round 1 scored through normal play. Both seats spent ammo in both slots.')

  // No reconnect, ready vote or menu action between result and the next picker.
  await choose(2, ['3', '2'], ['Ridge', 'Delta'])
  await both(
    (s) => s.players[0].vz < -1 && s.players[1].vz > 1,
    'Held movement carried into round 2',
  )
  await keys('up', 'w')
  for (const [i, page] of pages.entries()) {
    const { state } = page
    assert.equal(page.connections, 1)
    assert.equal(state.epoch, epoch + 1)
    assert.deepEqual(state.scores, [1, 0])
    assert.deepEqual(
      state.players.map((p) => p.ammo),
      [5, 25],
    )
    assert(state.players.every((p) => p.hp === 100 && p.shot === 0 && !p.sidearm && !p.knife))
    assert(state.players.every((p) => p.handgunAmmo === 12 && !p.reload && !p.handgunReload))
    assert.equal(await page.textContent('#ammo-count'), i ? '25 / 25' : '5 / 5')
  }
  await keys('down', 'a')
  await both((s) => s.players[0].vx < -1 && s.players[1].vx > 1, 'Fresh movement in both seats')
  await keys('up', 'a')
  await keys('press', 'b')
  await keys('press', '2')
  await both((s) => s.players.every((p) => p.sidearm), 'New primaries locked during play')
  for (const page of pages) {
    assert(await page.isHidden('#round-picker'))
    await page.waitForFunction(
      () => document.querySelector('#ammo-count').textContent === '12 / 12',
    )
  }
  await keys('press', '1')
  await both((s) => s.players.every((p) => !p.sidearm), 'Both primaries restored')
  for (const [i, page] of pages.entries())
    assert.equal(await page.getAttribute('#world', 'data-look'), i ? 'Delta' : 'Ridge')
  console.log(
    'Automatic round 2 picker, primary lock, pointer lock, ammo reset and both players moving passed.',
  )
} finally {
  await done()
}
