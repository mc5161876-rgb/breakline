import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { TeamPractice } from '../team-practice.js'
import { flagHome } from '../public/flag-home.js'
import { armorSpots } from '../public/maps.js'
import { until } from './match-fixture.js'

const { url, tab, done } = await setup({ friends: true })
let game
const tick = TeamPractice.prototype.tick
TeamPractice.prototype.tick = function () {
  game = this
  return tick.call(this)
}
try {
  for (const touch of [false, true]) {
    const p = touch ? await tab(390, 844, { hasTouch: true, isMobile: true }) : await tab(1366, 768)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    p.setDefaultTimeout(16000)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log('Page issue', e.message.slice(0, 140))
    })
    const shot = async (name) => {
      if (process.env.FLAG_REVIEW)
        await p.screenshot({
          path: process.env.FLAG_REVIEW + '/finish16-' + (touch ? 'm' : 'd') + '-' + name + '.jpg',
          quality: 94,
        })
    }
    const click = (s) => (touch ? p.tap(s) : p.click(s))
    const size = touch ? 4 : 1
    game = null
    await p.goto(url + '?map=flare&training=flag&free')
    await click('[data-team="' + size + '"]')
    await click('[data-series="1"]')
    await click('#train-go')
    await click('#pick-confirm')
    await until(() => game?.phase === 'live')
    game.agents = []
    for (const p of game.players) {
      p.vx = p.vz = 0
      p.input = null
    }
    await p.waitForSelector('#flag-status:visible')
    await p.evaluate(async () => {
      const { Scene } = await import('./three.js')
      const before = Scene.prototype.onAfterRender
      Scene.prototype.onAfterRender = function (...args) {
        const [renderer, _, camera] = args
        if (renderer.domElement.id === 'world' && this.fog) {
          window.cameraPosition = camera.position.toArray()
          window.standard = !!this.getObjectByName('Flag objective')?.children[0]?.visible
        }
        before.apply(this, args)
      }
    })
    // Reproduce a turnover with a defender who respawns during the clip.
    const runner = touch ? 6 : 0
    const challenger = 1
    await until(() => game.roundTick >= 58)
    Object.assign(game.players[challenger], armorSpots.flare)
    await until(() => game.flag.carrier === challenger)
    await until(() => game.roundTick >= 73)
    game.damage(challenger, 100, false, runner)
    const down = game.roundTick
    await until(() => game.flag.carrier === null && game.roundTick > down + 12)
    Object.assign(game.players[runner], armorSpots.flare)
    await until(() => game.flag.carrier === runner)
    await until(() => game.players[challenger].life === 1)
    // Make the selected defender one who was actually looking at the carrier.
    const home = flagHome(runner)
    Object.assign(game.players[runner], home, { z: home.z - 3.4 })
    Object.assign(game.players[challenger], home, { z: home.z - 5.5, yaw: Math.PI, pitch: 0 })
    await until(() => game.roundTick > down + 202)
    Object.assign(game.players[runner], home)
    await until(() => game.phase === 'match')
    assert.equal(game.flag.carrier, runner)
    await p.waitForSelector('#open-replay:visible')
    await click('#open-replay')
    await p.waitForSelector('#replay-objective:visible')
    assert.equal(await p.getAttribute('#replay-view', 'aria-label'), 'Flag finish')
    assert.equal(await p.getAttribute('#replay-bot', 'aria-pressed'), 'true')
    assert.match(await p.textContent('#replay-bot'), touch ? /Alpha 4/ : /Your POV/)
    assert.equal(await p.getAttribute('#replay-play', 'aria-label'), 'Play')
    const time = Number(await p.getAttribute('#replay-seek', 'max'))
    assert.equal(time, 240)
    assert((await p.locator('#replay-marks .possession').count()) >= 3)
    const seek = (t) =>
      p.locator('#replay-seek').evaluate((el, x) => {
        el.value = x
        el.dispatchEvent(new Event('input'))
      }, t)
    await seek(time)
    assert.equal(await p.textContent('#replay-objective'), 'Alpha scores · Pad A')
    assert.equal(await p.evaluate(() => window.standard), false)
    await shot('score')
    await click('#replay-you')
    assert.equal(await p.evaluate(() => window.standard), true)
    assert.equal(Number(await p.inputValue('#replay-seek')), time)
    assert.match(await p.textContent('#replay-you'), touch ? /Bravo 1/ : /Rival POV/)
    await seek(time - 12)
    assert.match(await p.textContent('#replay-objective'), /Alpha carries/)
    await shot('defender')
    if (!touch) {
      await seek(time - 68)
      assert.match(await p.textContent('#replay-who'), /Respawn/)
      const position = await p.evaluate(() => window.cameraPosition)
      assert(Math.abs(position[0] - armorSpots.flare.x) < 0.12)
      await shot('respawn')
      await p.keyboard.press('Shift+ArrowLeft')
      assert(Number(await p.inputValue('#replay-seek')) < time - 68)
      await p.keyboard.press('Shift+ArrowLeft')
      assert.match(await p.textContent('#replay-objective'), /Dropped flag/)
    }
    await click('#replay-bot')
    await seek(time - 46)
    assert.match(await p.textContent('#replay-objective'), /Carrying/)
    await p.waitForFunction(() => !document.querySelector('#replay-save').disabled)
    await click('#replay-speed')
    await click('#replay-play')
    await p.waitForFunction(() =>
      document.querySelector('#replay-objective').textContent.includes('scores'),
    )
    await click('#replay-close')
    await p.waitForSelector('#menu:visible')
    await click('#open-replay')
    await seek(time)
    assert.match(await p.textContent('#replay-objective'), /Alpha scores/)
    await click('#replay-close')
    await click('#leave')
    await p.waitForSelector('#training-panel[open]')
    assert.deepEqual(errors, [])
    await p.close()
    console.log(
      size + 'v' + size,
      'final run, flag state, scrubbing, POV switch, reopen and exit passed',
    )
  }
} finally {
  await done()
}
