import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { TeamPractice } from '../team-practice.js'
import { until } from './match-fixture.js'
const { url, tab, done } = await setup({ friends: true })
let game
const tick = TeamPractice.prototype.tick
TeamPractice.prototype.tick = function () {
  game = this
  const agents = this.agents
  if (this.phase === 'live') this.agents = []
  tick.call(this)
  if (this.phase === 'live') this.agents = agents
}
const sizes = [
  [440, 320],
  [600, 320],
  [390, 844],
  [375, 667],
  [320, 568],
  [430, 932],
  [412, 440],
  [320, 390],
  [844, 390],
  [568, 320],
  [640, 360],
  [480, 320],
  [320, 320],
  [1024, 768],
  [728, 542],
  [768, 1024],
  [915, 412],
]
async function verify(touch) {
  game = null
  const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1440, 810)
  const click = (sel) => (touch ? p.tap(sel) : p.click(sel))
  const shot = async (name) => {
    if (process.env.SIGNAL_PREVIEW)
      await p.screenshot({
        path: process.env.SIGNAL_PREVIEW + '/call-' + name + '.jpg',
        quality: 91,
      })
  }
  let records = [],
    sent = []
  p.on('websocket', (ws) => {
    for (const [event, store] of [
      ['framesent', sent],
      ['framereceived', records],
    ])
      ws.on(event, ({ payload }) => {
        if (typeof payload !== 'string' || !payload.includes('"mark"')) return
        const value = JSON.parse(payload)
        if (value.type === 'mark') store.push(value)
      })
  })
  await p.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillText
    window.cues = []
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (this.canvas.id === 'aim' && /YOU ·|Marked for|Aim at a surface/.test(label))
        window.cues.push([label, ...args])
      return fill.call(this, label, ...args)
    }
  })
  p.setDefaultTimeout(20000)
  await p.goto(url + '?map=mercato&training=team&free')
  await click('[data-team="4"]')
  await click('[data-series="1"]')
  await click('#train-go')
  await click('[data-pick="Ridge"]')
  await click('#pick-confirm')
  await until(() => game?.phase === 'live')
  const me = game.players[0]
  await p.waitForSelector('#hud:visible')
  if (touch) await click('#touch-mark')
  else await p.keyboard.press('h')
  await until(() => records.length > 0, 4500)
  assert.equal(sent.length, 1)
  assert.equal(records[0].seat, 0)
  assert.equal(records[0].responder % 2, 0)
  await p.waitForFunction(() => cues.some(([s]) => s.startsWith('YOU ·')))
  assert.equal(me.shot, 0)
  await shot(touch ? 'first-narrow' : 'first')
  if (touch) {
    let errors = []
    for (const [w, h] of sizes) {
      await p.setViewportSize({ width: w, height: h })
      await p.waitForTimeout(75)
      const bad = await p.evaluate(() => {
        const rect = (el) => el.getBoundingClientRect()
        const m = document.getElementById('touch-mark')
        const r = rect(m)
        const bad = []
        for (const b of document.querySelectorAll(
          '#touch-controls button:not([hidden]),#touch-stick,#score,#touch-controls #touch-tip',
        )) {
          if (b === m) continue
          const s = rect(b)
          if (
            s.width &&
            s.height &&
            r.left < s.right &&
            r.right > s.left &&
            r.top < s.bottom &&
            r.bottom > s.top
          )
            bad.push(b.id)
        }
        if (
          r.left < 0 ||
          r.top < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight ||
          r.height < 33 ||
          document
            .elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5)
            ?.closest('button') !== m
        )
          bad.push('unreachable')
        return bad
      })
      if (bad.length) errors.push([w, h, bad])
      await shot(w + 'x' + h)
    }
    assert.deepEqual(errors, [])
  } else {
    await p.keyboard.down('ArrowRight')
    await p.waitForTimeout(910)
    await p.keyboard.up('ArrowRight')
    await shot('bearing')
  }
  await until(() => game.roundTick > records[0].tick + 96)
  if (touch) await click('#touch-mark')
  else await p.mouse.click(630, 450, { button: 'middle' })
  await until(() => records.length > 1, 4500)
  assert.equal(sent.length, 2)
  assert.equal(me.shot, 0)
  assert.deepEqual(Object.keys(sent[1]).sort(), ['epoch', 'type'])
  const count = await p.evaluate(() => cues.length)
  await until(() => game.roundTick > records[1].tick + 280)
  await p.waitForTimeout(100)
  const finished = await p.evaluate(() => cues.length)
  assert(finished > count)
  await p.waitForTimeout(110)
  assert.equal(await p.evaluate(() => cues.length), finished)
  game.damage(0, 100, false, 1)
  await p.waitForSelector('#spectating:visible')
  assert(await p.isHidden('#touch-mark'))
  if (!touch) await p.keyboard.press('h')
  await p.waitForTimeout(120)
  assert.equal(sent.length, 2)
  console.log(
    touch ? 'Touch' : 'Desktop',
    'two team calls, teammate reply, no shots, expiration and elimination',
  )
  await p.close()
}
try {
  await verify(false)
  await verify(true)
} finally {
  TeamPractice.prototype.tick = tick
  await done()
}
