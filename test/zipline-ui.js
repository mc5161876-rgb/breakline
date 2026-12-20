import assert from 'node:assert/strict'
import { groups, storageKey } from '../public/bindings.js'
import { setup } from './browser.js'
import { frameReader } from './read-frame.js'
import { until } from './match-fixture.js'
import { maps } from '../public/maps.js'

// Real inputs, prediction, wire snapshots and the rendered prompt need
// to agree. Use the two authored practice starts on the crown itself.
const { tab, url, done } = await setup({ friends: true })
try {
  for (const touch of [false, true]) {
    const page = touch
      ? await tab(842, 390, { isMobile: true, hasTouch: true })
      : await tab(1280, 720)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const bindings = Object.fromEntries(
      Object.values(groups)
        .flat()
        .map(([id, , a, b]) => [id, [a, b ?? null]]),
    )
    bindings.jump = ['KeyU', null]
    await page.addInitScript(
      ([key, map]) => {
        localStorage.setItem(key, JSON.stringify(map))
        window.tips = new Set()
        const original = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          if (/Zip to|to drop/.test(text)) tips.add(text)
          original.call(this, text, ...args)
        }
      },
      [storageKey, bindings],
    )
    let p
    page.on('websocket', (ws) => {
      const read = frameReader()
      ws.on('framereceived', ({ payload }) => {
        const state = read(payload)
        if (state.type === 'state') p = state.players[0]
      })
    })
    const line = maps.flare.cables[+touch]
    await page.goto(url + '?map=flare&tour=' + (7 + line.id) + '&free')
    if (touch) await page.tap('#tour-practice')
    else await page.click('#tour-practice')
    await page.waitForSelector(touch ? '#touch-jump:visible' : '#hud:visible')
    await until(() => p?.y === 14)
    await page.waitForFunction(() => [...tips].some((v) => v.includes('Zip to')))
    const capture = async (tag) => {
      if (process.env.CABLE_REVIEW)
        await page.screenshot({
          path: process.env.CABLE_REVIEW + '/ride-' + line.id + '-' + tag + '.jpg',
        })
    }
    await capture('entry')
    if (touch) await page.tap('#touch-jump')
    else await page.keyboard.down('u')
    await until(() => p.ride?.tick >= 8)
    assert.equal(p.ride.id, line.id)
    await page.waitForFunction(() => [...tips].some((v) => v.includes('to drop')))
    await capture('travel')
    if (touch) {
      await until(() => p.ride?.armed && p.ride.tick >= 31)
      await page.tap('#touch-jump')
      await until(() => !p.ride)
      assert(p.y > line.end.y + 0.4, 'release happens early')
      await until(() => p.on)
      assert(Math.hypot(p.x - line.end.x, p.z - line.end.z) > 1)
    } else {
      await page.keyboard.press('6')
      await until(() => p.knife && p.ride)
      await page.mouse.click(640, 360)
      await until(() => p.swing > 0 && p.ride)
      await until(() => !p.ride)
      await page.keyboard.up('u')
      assert(p.on && p.y === line.end.y)
      assert(Math.hypot(p.x - line.end.x, p.z - line.end.z) < 0.15)
    }
    await capture('landing')
    const tips = await page.evaluate(() => [...window.tips])
    for (const q of ['Zip to', 'to drop']) {
      assert(
        tips.some(
          (t) => t.includes(line.name) && t.includes(touch ? 'Jump' : 'U') && t.includes(q),
        ),
        tips,
      )
    }
    assert.deepEqual(errors, [])
    console.log(touch ? 'Touch' : 'Remapped jump', line.name, tips, 'ended at', p.x, p.y, p.z)
    await page.close()
  }
} finally {
  await done()
}
