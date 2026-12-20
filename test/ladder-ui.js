import assert from 'node:assert/strict'
import { groups, storageKey } from '../public/bindings.js'
import { setup } from './browser.js'
import { until } from './match-fixture.js'

// Two consecutive ladders are reachable without turning from this spawn.
// Exercise the same client predictions, real input actions and authoritative
// snapshots as an actual climb. A private room is created for each device.
for (const touch of [false, true]) {
  const { url, tab, done } = await setup()
  try {
    const page = await tab(810, 480, touch ? { isMobile: true, hasTouch: true } : {})
    const state = []
    let player
    page.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => {
        const s = JSON.parse(payload)
        if (s.type === 'state') {
          player = s.players[0]
          state.push(player)
        }
      }),
    )
    const bindings = Object.fromEntries(
      Object.values(groups)
        .flat()
        .map(([id, , a, b]) => [id, [a, b ?? null]]),
    )
    bindings.forward = ['KeyO', null]
    bindings.back = ['KeyL', null]
    await page.addInitScript(
      ([storageKey, bindings]) => {
        localStorage.setItem(storageKey, JSON.stringify(bindings))
        window.tips = new Set()
        const text = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
          if (/Plunge pool|Sun bar/.test(label)) tips.add(label)
          text.call(this, label, ...args)
        }
      },
      [storageKey, bindings],
    )
    await page.goto(url + '/?map=solstice&free')
    if (touch) await page.tap('#practice')
    else await page.click('#practice')
    await page.waitForSelector(touch ? '#touch-controls:visible' : '#hud:visible')
    await until(() => player?.map === 'solstice' && player.z > 24)
    const session = touch && (await page.context().newCDPSession(page))
    const drag = (type, ...touchPoints) =>
      session.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
    async function look(up) {
      if (touch) {
        const point = { id: 1, x: 375, y: up ? 310 : 120 }
        await drag('Start', point)
        await drag('Move', { ...point, y: up ? 224 : 344 })
        await drag('End')
      } else {
        const code = up ? 'ArrowUp' : 'ArrowDown'
        await page.keyboard.down(code)
        await until(() => (up ? player.pitch > 0.21 : player.pitch < -0.49))
        await page.keyboard.up(code)
      }
      await until(() => (up ? player.pitch > 0.15 : player.pitch < -0.38))
    }
    async function walk(direction) {
      if (touch) {
        const stick = await page.locator('#touch-stick').boundingBox()
        const pos = {
          id: 2,
          x: stick.x + stick.width / 2,
          y: stick.y + stick.height * (0.5 - 0.39 * direction),
        }
        if (direction) await drag('Start', pos)
        else await drag('End')
      } else if (direction) await page.keyboard.down(direction > 0 ? 'o' : 'l')
      else {
        await page.keyboard.up('o')
        await page.keyboard.up('l')
      }
    }
    // Start both climbs with the camera level.
    await walk(1)
    await until(() => player.y === 3.52 && player.on, 6500)
    await walk(0)
    await look(false)
    await walk(-1)
    await until(() => player.y === 0 && player.on, 6000)
    await walk(0)
    const tips = await page.evaluate(() => [...window.tips])
    for (const segment of ['Plunge pool', 'Sun bar']) {
      const local = tips.filter((v) => v.startsWith(segment)).join(' ')
      assert.match(local, touch ? /Forward to climb/ : /O to climb/)
      assert.match(local, touch ? /Back to descend/ : /L descend/)
    }
    assert(tips.some((v) => v.includes(touch ? 'Back to descend' : 'L to descend')))
    for (const sign of [1, -1])
      for (const middle of [1, 2.8])
        assert(
          state.some(
            (p) => p.climbing && Math.sign(p.vy) === sign && Math.abs(p.y - middle) < 0.34,
          ),
        )
    assert(player.z > 19 && player.z < 23)
    console.log(
      (touch ? 'Touch' : 'Rebound keys') +
        ' climbed both ladders, backed down and received both sets of live hints',
    )
  } finally {
    await done()
  }
}
