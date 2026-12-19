import { setup } from './browser.js'
import { Hunt } from '../hunt.js'
import assert from 'node:assert/strict'

// Real Chrome keyboard + mouse and the room server. Read target positions
// inside this test tab only, then aim via default relative mouse sensitivity.
const { url, tab, done } = await setup()
const tick = Hunt.prototype.tick
let current
Hunt.prototype.tick = function () {
  current = this
  return tick.call(this)
}
try {
  const p = await tab(1280, 720)
  p.setDefaultTimeout(18000)
  await p.addInitScript(async () => {
    if (!location.pathname.startsWith('/')) return
    const { Drill } = await import('./drills.js')
    const step = Drill.prototype.step
    Drill.prototype.step = function (...args) {
      window.sample = this
      return step.apply(this, args)
    }
  })
  await p.goto(url + '/?map=vault')
  await p.click('#training')
  for (const [width, height] of [
    [390, 744],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    assert(
      await p.evaluate(() => {
        const d = document.querySelector('#training-panel')
        return d.clientWidth >= d.scrollWidth && d.clientHeight >= d.scrollHeight
      }),
    )
  }
  await p.click('[data-level=easy]')
  for (const mode of ['flick', 'micro', 'track', 'switch']) {
    await p.click('[data-drill=' + mode + ']')
    await p.click('#train-go')
    await p.waitForFunction((m) => window.sample?.mode === m && window.sample.elapsed > 0, mode)
    assert(await p.evaluate(() => document.pointerLockElement?.id === 'world'))
    await p.evaluate(() => {
      const t = window.sample.targets[0]
      const yaw = Math.atan2(-t.x, -t.z),
        pitch = Math.atan2(t.y - 1.62, Math.hypot(t.x, t.z))
      document.dispatchEvent(
        new MouseEvent('mousemove', {
          movementX: -Math.round(yaw / 0.002),
          movementY: -Math.round(pitch / 0.002),
          bubbles: true,
        }),
      )
    })
    await p.mouse.down()
    await p.waitForFunction(
      () => Number(document.querySelector('#range-score').textContent) > 0,
      null,
      { timeout: 2000 },
    )
    await p.mouse.up()
    await p.keyboard.press('Escape')
    await p.waitForSelector('#range-report[open]')
    assert.equal(await p.textContent('#range-again'), 'Resume')
    const time = await p.evaluate(() => window.sample.elapsed)
    await p.waitForTimeout(150)
    assert.equal(await p.evaluate(() => window.sample.elapsed), time)
    if (mode === 'flick') {
      await p.click('#range-again')
      await p.waitForFunction((t) => window.sample.elapsed > t, time)
      // Leave a short final interval. The simulation tests cover the full 30 s.
      await p.evaluate(() => (window.sample.elapsed = 29.75))
      await p.waitForSelector('#range-report[open]')
      assert.equal(await p.textContent('#range-again'), 'Play again')
      assert(
        Number(await p.evaluate(() => localStorage.getItem('breakline.training.flick.easy'))) > 0,
      )
      await p.click('#range-again')
      await p.waitForFunction(() => document.getElementById('range-score').textContent === '0')
      await p.keyboard.press('Escape')
      await p.waitForSelector('#range-report[open]')
    }
    await p.click('#range-back')
    console.log(mode, 'scoring, pause and drill selector passed')
  }
  await p.click('#train-bots')
  await p.click('[data-drill=sweep]')
  await p.selectOption('#training-map', 'blackout')
  for (const mode of ['sweep', 'hunt']) {
    if (mode === 'hunt') {
      await p.click('[data-drill=hunt]')
      await p.click('[data-level=hard]')
    }
    await p.click('#train-go')
    await p.click('#pick-confirm')
    await p.waitForFunction(() => document.querySelector('#time').textContent.includes(':'))
    assert.equal(current.phase, 'live')
    assert.equal(current.map, 'blackout')
    assert.equal(current.drill, mode)
    if (mode === 'hunt') assert.equal(current.difficulty, 'hard')
    assert.equal(await p.textContent('#mine'), '0/4')
    if (mode === 'sweep') {
      for (const seat of [1, 3, 5, 7]) current.damage(seat, 100)
    } else current.damage(0, 100)
    await p.waitForSelector('#action:visible')
    assert.equal(await p.textContent('#title'), mode === 'sweep' ? 'Map cleared' : 'Eliminated')
    assert.equal(await p.textContent('#action span'), 'Try again')
    assert(await p.isHidden('#invite'))
    await p.click('#action')
    await p.waitForSelector('#pick-confirm:visible')
    assert.equal(current.phase, 'countdown')
    assert.equal(current.state().hunt.kills, 0)
    await p.click('#pick-confirm')
    await p.waitForSelector('#hud:visible')
    await p.keyboard.press('Escape')
    await p.click('#leave')
    await p.waitForSelector('#training-panel[open]')
    console.log(mode, 'picker, results, retry, and drill change passed')
  }
  await p.click('#train-close')
  await p.click('#practice')
  await p.waitForSelector('#hud:visible')
  await p.waitForFunction(() => document.getElementById('time').textContent === 'PRACTICE')
  console.log('Free practice still available')
} finally {
  Hunt.prototype.tick = tick
  await done()
}
