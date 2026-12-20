import { setup } from './browser.js'
import { inputLimit } from '../public/duel.js'
import assert from 'node:assert/strict'

// Advance the actual client in one browser task so network deliveries cannot
// race the sampled frames. Only the test clock changes. Three renders each view.
const { url, tab, done } = await setup()
try {
  const page = await tab(640, 400)
  page.setDefaultTimeout(12000)
  await page.addInitScript(() => {
    const schedule = requestAnimationFrame
    window.requestAnimationFrame = function (cb) {
      if (cb.name !== 'frame') return schedule(cb)
      if (window.sampling) return 0
      return schedule((t) => {
        window.frameSample = cb
        window.frameStamp = t
        cb(t)
      })
    }
  })
  await page.goto(url + '/?free&practice')
  await page.waitForSelector('#practice:visible')
  await page.keyboard.press('p')
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(() => window.frameStamp != null)
  const { frames: result, batches } = await page.evaluate(async () => {
    const { Scene } = await import('/three.js')
    const { verticalField } = await import('/focus.js')
    const after = Scene.prototype.onAfterRender
    let position
    Scene.prototype.onAfterRender = function (renderer, s, camera, ...args) {
      if (camera.fov === verticalField(1)) position = camera.position.toArray()
      after.call(this, renderer, s, camera, ...args)
    }
    const key = (code, key) =>
      document
        .querySelector('#world')
        .dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }))
    const frames = []
    let now = window.frameStamp
    window.sampling = true
    // Reach a stable speed across the clear part of spawn, then jump.
    key('KeyD', 'd')
    for (let i = 1; i <= 25; i++) window.frameSample((now += 1000 / 60))
    key('Space', ' ')
    for (let i = 0; i < 88; i++) {
      position = null
      window.frameSample((now += 1000 / 120))
      frames.push(position)
    }
    // Exercise bursts of slower input frames without transmitting several
    // simulated seconds to a live room in one browser task.
    const send = WebSocket.prototype.send
    let commands
    const batches = []
    try {
      WebSocket.prototype.send = function (raw) {
        if (JSON.parse(raw).type === 'move') commands++
        else send.call(this, raw)
      }
      for (const delays of [
        Array(5).fill(100),
        Array(4).fill(125),
        [6.1, 11.1, 93.8, 121, 17.75, 102.25, 74.5, 73.5],
        [3200],
      ]) {
        batches.push(
          delays.map((ms) => {
            commands = 0
            window.frameSample((now += ms))
            return commands
          }),
        )
      }
    } finally {
      WebSocket.prototype.send = send
    }
    return { frames, batches }
  })
  for (const batch of batches.slice(0, 3)) {
    const total = batch.reduce((n, count) => n + count, 0)
    assert(Math.abs(30 - total) <= 1, 'Lost movement during slow frames: ' + batch)
    assert(batch.every((n) => n <= inputLimit))
  }
  assert.equal(batches.at(-1)[0], inputLimit, 'A long stall exceeded the server input window')
  assert(result.every(Boolean), 'Camera missing')
  const travel = result.slice(1).map(([x], i) => x - result[i][0])
  const heights = result.map((p) => p[1])
  console.log(
    travel.length,
    'simulated 120 Hz camera intervals,',
    travel.filter((n) => n === 0).length,
    'held positions',
  )
  assert(Math.max(...heights) > 2.3 && Math.max(...heights) < 2.33)
  assert(Math.abs(heights.at(-1) - 1.62) < 1e-8)
  assert(travel.every((step) => Math.abs(step - 5.6 / 120) < 0.00001))
} finally {
  await done()
}
