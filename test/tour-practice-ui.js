import assert from 'node:assert/strict'
import { frameReader } from './read-frame.js'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { spawn, eye } from '../public/arena.js'
import { viewsFor } from '../public/views.js'

const { tab, url, done } = await setup({ friends: true })
async function open(link, mobile = false) {
  const p = mobile ? await tab(390, 844, { hasTouch: true, isMobile: true }) : await tab(1232, 720)
  p.setDefaultTimeout(14000)
  p.connections = 0
  p.on('websocket', (ws) => {
    p.connections++
    const read = frameReader()
    ws.on('framereceived', ({ payload }) => {
      const m = read(payload)
      if (m.type === 'state') p.state = m
    })
    ws.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'practice' && m.start) p.start = m.start
    })
  })
  await p.goto(link)
  return p
}
async function landing(p, map, number) {
  await p.waitForSelector('#hud:visible')
  await until(() => p.state?.practice?.stop === number)
  const v = viewsFor(map)[number - 1]
  const player = p.state.players[0]
  assert.equal(p.state.map, map)
  assert.equal(p.connections, 1)
  assert.equal(p.state.teamSize, 1)
  assert(Math.hypot(player.x - v.x, player.y + eye - v.y, player.z - v.z) < 0.026)
  assert.equal(player.yaw, p.start.yaw ?? v.yaw)
  if (p.start.pitch != null) assert.equal(player.pitch, p.start.pitch)
  else assert(player.pitch <= v.pitch)
}
try {
  const host = await open(url + '?map=oilrig&tour=5&free')
  await host.waitForSelector('#tour-practice')
  assert.equal((await host.innerText('#tour-practice')).toLowerCase(), 'practice here')
  await host.click('#tour-aerial')
  assert(await host.isHidden('#tour-practice'))
  await host.keyboard.press('Home')
  assert(await host.isHidden('#tour-practice'))
  await host.keyboard.press('5')
  await host.keyboard.down('d')
  await host.waitForSelector('#tour-reset:visible')
  await host.keyboard.up('d')
  assert.equal(host.connections, 0)
  await host.click('#tour-practice')
  await landing(host, 'oilrig', 5)
  assert(Number.isFinite(host.start.yaw) && Number.isFinite(host.start.pitch))
  assert.notEqual(host.start.yaw, viewsFor('oilrig')[4].yaw)

  const epoch = host.state.epoch
  await host.keyboard.press('t')
  await until(() => host.state.practice.mode === 'moving')
  await host.keyboard.press('Escape')
  await host.waitForSelector('#menu[data-practice]:visible')
  await host.click('#open-tour')
  await host.waitForSelector('#tour-practice')
  assert.equal((await host.innerText('#tour-practice')).toLowerCase(), 'restart here')
  assert.equal(await host.innerText('#tour-stops [aria-current]'), '5')
  await host.click('#tour-next')
  await host.click('#tour-practice')
  await landing(host, 'oilrig', 6)
  assert.equal(host.state.practice.mode, 'moving')
  assert.equal(host.state.epoch, epoch + 1)
  await host.keyboard.press('Escape')
  await host.click('#open-tour')
  await host.waitForSelector('#tour-practice')
  const guest = await open(host.url())
  await until(() => host.state.phase === 'ready' && guest.state?.phase === 'ready')
  await host.waitForSelector('#arena-tour', { state: 'hidden' })
  for (const page of [host, guest]) {
    assert(await page.isHidden('#open-tour'))
    assert(!page.state.practice)
    for (const p of page.state.players) {
      const initial = spawn(p.seat, 'oilrig')
      assert.deepEqual([p.x, p.y, p.z], [initial.x, initial.y, initial.z])
    }
    await page.close()
  }
  console.log(
    'Tour stays offline, keeps aim, restarts on the crane, and yields to normal match spawns.',
  )

  const mobile = await open(url + '?map=flare&tour=6', true)
  await mobile.tap('#tour-practice')
  await mobile.waitForSelector('#touch-menu')
  await landing(mobile, 'flare', 6)
  const mobileEpoch = mobile.state.epoch
  assert.equal(mobile.state.players[0].y, 14)
  await mobile.tap('#touch-menu')
  await mobile.waitForSelector('#menu[data-practice]:visible')
  await mobile.tap('#open-tour')
  await mobile.tap('#tour-practice')
  await until(() => mobile.state.epoch > mobileEpoch)
  await mobile.waitForSelector('#touch-menu')
  await landing(mobile, 'flare', 6)
  await mobile.tap('#touch-menu')
  await mobile.tap('#open-tour')
  await mobile.tap('#tour-exit')
  await mobile.waitForSelector('#menu[data-practice]:visible')
  assert.equal(mobile.state.epoch, mobileEpoch + 1)
  assert(await mobile.isHidden('#hud'))
  console.log('Touch can restart the same stop, or close the tour and stay paused.')
} finally {
  await done()
}
