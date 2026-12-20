import assert from 'node:assert/strict'
import { TeamPractice } from '../team-practice.js'
import { setup } from './browser.js'
import { until } from './match-fixture.js'

const { tab, done, url } = await setup({ friends: true })
let game
const tick = TeamPractice.prototype.tick
TeamPractice.prototype.tick = function () {
  game = this
  if (this.phase === 'live') this.agents = []
  tick.call(this)
}
try {
  for (const touch of [false, true]) {
    const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1366, 768)
    const click = (s) => (touch ? p.tap(s) : p.click(s))
    const shot = async (n) => {
      if (process.env.FLAG_REVIEW)
        await p.screenshot({
          path: process.env.FLAG_REVIEW + '/screen16-' + (touch ? 'm' : 'd') + '-' + n + '.jpg',
          quality: 94,
        })
    }
    await p.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText
      window.cues = []
      CanvasRenderingContext2D.prototype.fillText = function (label, ...params) {
        if (this.canvas.id === 'aim' && label.startsWith('Ally ')) cues.push(label)
        return draw.call(this, label, ...params)
      }
    })
    game = null
    const issues = []
    p.on('pageerror', (err) => issues.push(err.message))
    await p.goto(url + '?map=spillway&training=team&free')
    await click('[data-team="2"]')
    await click('[data-series="1"]')
    await click('#train-go')
    await click('#pick-confirm')
    await until(() => game?.phase === 'live')
    await p.waitForSelector('#hud:visible')
    const [me, enemy, ally] = game.players
    for (const [seat, z] of [
      [me, 7.5],
      [enemy, 5.01],
      [ally, 6.78],
    ])
      Object.assign(seat, { x: 0, y: 0, z, vx: 0, vz: 0 })
    await p.waitForFunction(() => cues.includes('Ally in line'), {}, { timeout: 4500 })
    await shot('line')
    ally.z = 7.22
    await p.waitForTimeout(155)
    await shot('cross')
    if (!touch) {
      await p.keyboard.down('ArrowDown')
      await until(() => me.pitch < -0.38)
      await p.keyboard.up('ArrowDown')
      await p.keyboard.press('j')
      await until(() => me.shot > 0)
      assert.equal(me.impact.blockedBy, 2)
      await p.waitForFunction(() => cues.includes('Ally blocked shot'), {}, { timeout: 2200 })
      await shot('fire')
      assert.equal(ally.hp, 100)
      assert.equal(enemy.hp, 100)
    }
    ally.x = 2.33
    await p.waitForTimeout(640)
    await p.evaluate(() => (cues.length = 0))
    await p.waitForTimeout(220)
    assert.deepEqual(await p.evaluate(() => cues), [])
    await shot('clear')
    assert.deepEqual(issues, [])
    console.log(
      touch ? 'Touch' : 'Desktop',
      'ally in line, pass through, clear, and no signal for a rival',
    )
    await p.close()
  }
} finally {
  await done()
}
