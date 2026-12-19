import { setup } from './browser.js'
import assert from 'node:assert/strict'

const { url, tab, done } = await setup()
try {
  const p = await tab(1280, 720)
  p.setDefaultTimeout(16000)
  await p.goto(url + '/?training=flick&free')
  await p.waitForSelector('#train-series:visible')
  // Drive the real simulation from within this test tab. Skip the idle
  // remainder of each drill, leaving the live rest and restart intact.
  await p.evaluate(async () => {
    const { Drill } = await import('./drills.js')
    const step = Drill.prototype.step
    window.live = []
    Drill.prototype.step = function (...args) {
      if (window.live.at(-1) !== this) window.live.push(this)
      return step.apply(this, args)
    }
  })
  const setSize = async (width, height, selector) => {
    await p.setViewportSize({ width, height })
    const fits = await p
      .locator(selector)
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1 && d.scrollHeight <= d.clientHeight + 1)
    assert(fits, selector + ' at ' + width + '×' + height)
  }
  const label = () => p.textContent('#series-label')
  const selection = () => p.locator('#train-series [aria-pressed=true]').textContent()
  assert.equal(await selection(), '1')
  assert.equal(await label(), 'Rounds')
  await p.click('[data-series="3"]')
  await p.click('#train-bots')
  assert.equal(await label(), 'Best of')
  assert.equal(await selection(), '1')
  await p.click('[data-series="5"]')
  assert.match(await p.textContent('#train-meta'), /First to 3/)
  await p.click('[data-drill=sweep]')
  assert.equal(await selection(), '5')
  await p.click('#train-aim')
  assert.equal(await selection(), '3')
  await setSize(320, 568, '#training-panel')
  await setSize(568, 320, '#training-panel')
  await setSize(390, 744, '#training-panel')
  await setSize(1280, 720, '#training-panel')
  await p.click('#train-go')
  const waitRound = (n) => p.waitForFunction((n) => window.live.length === n, n)
  const finish = (hits, miss) =>
    p.evaluate(
      ({ hits, miss }) => {
        const d = window.live.at(-1)
        for (let i = 0; i < hits; i++) {
          const { x, y, z } = d.targets[0]
          d.fire([x, y - 1.62, z])
        }
        if (miss) d.fire([0, 1, 0])
        d.elapsed = 29.8
      },
      { hits, miss },
    )
  await waitRound(1)
  await finish(2, false)
  await p.waitForSelector('#range-intermission:visible')
  assert.match(await p.textContent('#range-intermission'), /205 pts/)
  assert.equal(await p.textContent('#range-score'), '0')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#range-report[open]')
  assert.match(await p.textContent('#range-summary'), /Round 2 of 3 · Paused/)
  assert.equal(await p.textContent('#range-total'), '205 pts')
  await p.click('#range-again')
  await waitRound(2)
  assert.equal(await p.evaluate(() => window.live[1].shots), 0)
  await finish(1, true)
  await waitRound(3)
  await finish(0, false)
  await p.waitForSelector('#range-report[open]')
  assert.equal(await p.textContent('#range-total'), '280 pts')
  assert.deepEqual(await p.locator('#range-history tbody td').allTextContents(), [
    '205',
    '100%',
    '75',
    '50%',
    '0',
    '0%',
  ])
  assert.equal(await p.textContent('#range-stats div:first-child b'), '75%')
  assert.equal(
    await p.evaluate(() => localStorage.getItem('breakline.training.flick.normal')),
    '205',
  )
  await setSize(390, 744, '#range-report')
  await p.click('#range-again')
  await waitRound(4)
  assert.match(await p.textContent('#range-label'), /Round 1 of 3/)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#range-report[open]')
  assert.equal(await p.textContent('#range-total'), '0 pts')
  assert.equal(await p.locator('#range-history tbody tr').count(), 1)
  await p.click('#range-end')
  await p.waitForSelector('#menu[data-home]:visible')
  console.log('Aim sets passed selector, mid-rest pause, scoring, history, retry and exit')
} finally {
  await done()
}
