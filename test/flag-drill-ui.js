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
    const p = touch ? await tab(390, 844, { hasTouch: true, isMobile: true }) : await tab(1334, 750)
    const click = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const shot = async (label) => {
      if (process.env.FLAG_REVIEW)
        await p.screenshot({
          path: process.env.FLAG_REVIEW + '/flag15-' + (touch ? 'm' : 'd') + '-' + label + '.jpg',
          quality: 92,
        })
    }
    const errors = []
    const marks = []
    p.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => {
        if (typeof payload !== 'string' || !payload.includes('"mark"')) return
        const m = JSON.parse(payload)
        if (m.type === 'mark') marks.push(m)
      }),
    )
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(20000)
    game = null
    await p.goto(url + '?map=blackout&training=team&free')
    await click('[data-series="5"]')
    await p.selectOption('#training-map', 'freighter')
    await click('[data-drill=flag]')
    assert(await p.isDisabled('#training-map'))
    assert.equal(await p.inputValue('#training-map'), 'flare')
    await click('[data-team="4"]')
    await click('[data-series="3"]')
    await click('[data-drill=team]')
    assert(await p.isEnabled('#training-map'))
    assert.equal(await p.inputValue('#training-map'), 'freighter')
    assert(await p.isVisible('[data-series="5"][aria-pressed=true]'))
    await click('[data-drill=flag]')
    assert(await p.isVisible('[data-series="3"][aria-pressed=true]'))
    await shot('setup')
    await click('#train-go')
    await click('#pick-confirm')
    await until(() => game?.phase === 'live')
    await p.waitForSelector('#flag-status:visible')
    assert.equal(game.mode, 'flag')
    assert.equal(game.config.goal, 2)
    assert.equal(game.map, 'flare')
    assert.equal(game.agents.length, 7)
    await until(() => game.agents.every((a) => a.p.seq > 10))
    await shot('start')
    if (touch) await click('#touch-mark')
    else await p.keyboard.press('h')
    await until(() => marks.length > 0)
    assert.equal(marks[0].seat, 0)
    assert(!marks[0].miss)
    await shot('mark')
    // Stage a clean pass, steal and return after all bots have taken
    // control. These transitions should not put a dead player in spectator mode.
    game.agents = []
    Object.assign(game.players[1], armorSpots.flare)
    await until(() => game.flag.carrier === 1)
    await p.waitForFunction(() =>
      document.querySelector('#flag-status').textContent.includes('Enemy'),
    )
    game.damage(1, 100, false, 0)
    await until(() => game.flag.carrier === null)
    Object.assign(game.players[0], armorSpots.flare)
    await p.waitForFunction(() =>
      document.querySelector('#flag-status').textContent.includes('Return to A'),
    )
    await shot('carry')
    if (touch) {
      await click('#touch-menu')
      await click('#open-scores')
    } else await p.keyboard.down('Tab')
    await p.waitForSelector('#match-scores:visible')
    const score = p.locator('#match-scores')
    const mine = score.locator('tr[data-seat="0"]')
    assert.deepEqual(await score.locator('thead').first().locator('th').allTextContents(), [
      'Player',
      'CAP',
      'GET',
      'STP',
      'K',
      'D',
    ])
    assert.deepEqual(await mine.locator('td').allTextContents(), ['0', '1', '1', '1', '0'])
    assert.match(await mine.innerText(), /flag/i)
    assert.equal(await score.locator('footer:visible').count(), 1)
    assert.match(await score.locator('footer:visible').innerText(), /pickups/i)
    await shot('board')
    if (touch) {
      await click('#match-scores button')
      await click('#action')
    } else await p.keyboard.up('Tab')
    game.damage(0, 100, false, 3)
    await p.waitForFunction(() =>
      document.querySelector('#flag-status').textContent.includes('Respawn'),
    )
    assert(await p.isHidden('#spectating'))
    assert(await p.isHidden('#touch-mark'))
    await shot('out')
    await until(() => game.players[0].life === 1)
    Object.assign(game.players[0], armorSpots.flare)
    await until(() => game.flag.carrier === 0)
    Object.assign(game.players[0], flagHome(0))
    await until(() => game.phase === 'result')
    assert.equal(game.state().flagBoard[0].captures, 1)
    await until(() => game.phase === 'countdown')
    assert.equal(game.agents.length, 7)
    assert.deepEqual(game.scores, [1, 0])
    await click('#pick-confirm')
    await until(() => game.phase === 'live')
    await p.waitForSelector('#hud:visible')
    if (touch) await click('#touch-menu')
    else await p.keyboard.press('Escape')
    await p.waitForSelector('#menu:visible')
    await shot('menu')
    await click('#leave')
    await p.waitForSelector('#training-panel[open] [data-drill=flag][aria-pressed=true]')
    assert(await p.isVisible('[data-team="4"][aria-pressed=true]'))
    assert.equal(await p.inputValue('#training-map'), 'flare')
    assert.deepEqual(errors, [])
    console.log(
      touch ? 'Touch' : 'Desktop',
      '4v4, carrier changes, stop, board, return, respawn and series passed',
    )
    await p.close()
  }
} finally {
  await done()
}
