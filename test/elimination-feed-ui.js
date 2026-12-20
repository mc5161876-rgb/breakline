import assert from 'node:assert/strict'
import { TeamPractice } from '../team-practice.js'
import { setup } from './browser.js'

// Exercise the actual room, controllers and HUD. Pause bot choices only,
// so the order of the assist, trade and other confirmed kills is stable.
const tick = TeamPractice.prototype.tick
let room
TeamPractice.prototype.tick = function () {
  room = this
  if (this.phase === 'live') this.agents = []
  tick.call(this)
}
const { url, tab, done } = await setup()
try {
  const touch = process.argv[2] === 'touch'
  const page = touch
    ? await tab(390, 844, { isMobile: true, hasTouch: true })
    : await tab(1366, 768)
  page.setDefaultTimeout(15000)
  const go = (selector) => (touch ? page.tap(selector) : page.click(selector))
  const lines = page.locator('#eliminations > div')
  const labels = () => lines.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  const capture = async (name) => {
    const out = process.env.FEED_PREVIEW_DIR
    if (out) {
      await page.waitForTimeout(150)
      await page.screenshot({ path: out + '/' + name + '-' + page.viewportSize().width + '.png' })
    }
  }
  const down = (victim, owner, zone, weapon = 'Delta') => {
    room.damage(victim, 100, false, owner, zone === 'head')
    room.players[victim].fatal = { owner, zone, weapon, distance: 12 }
  }

  await page.goto(url + '/?map=spillway&free')
  await page.waitForSelector('#menu[data-home]')
  for (const selector of [
    '#training',
    '#train-bots',
    '[data-drill=team]',
    '#train-size [data-team="4"]',
    '#train-series [data-series="3"]',
    '#train-go',
    '#pick-confirm',
  ])
    await go(selector)
  await page
    .locator('#hud #time')
    .getByText(/^\d+:\d{2}$/)
    .waitFor()
  await page.waitForSelector('#round-call', { state: 'hidden' })
  if (touch) {
    await go('#touch-crouch')
    await page.waitForSelector('#touch-stick[data-low]')
  }
  room.damage(1, 25, false, 0)
  down(1, 2, 'head')
  down(3, 0, 'legs')
  await lines.nth(1).waitFor()
  assert.equal(room.stats.rows[0].assists, 1)
  assert.deepEqual(await labels(), [
    'You (A1) eliminated Bot Kite (B2). Shot.',
    'Bot Mako (A2) eliminated Bot Rook (B1). Headshot.',
  ])
  await capture('live')
  if (touch) {
    await go('#touch-crouch')
    await page.waitForSelector('#touch-stick:not([data-low])')
    await page.setViewportSize({ width: 568, height: 320 })
    await capture('compact')
    assert(await lines.nth(1).isHidden())
    await page.setViewportSize({ width: 390, height: 844 })
  } else {
    await page.keyboard.down('Tab')
    await page.waitForSelector('#scores-peek:visible')
    assert(await lines.first().isHidden())
    await page.keyboard.up('Tab')
    await lines.first().waitFor()
  }
  await lines.first().waitFor({ state: 'detached' })
  down(0, 5, 'fire')
  down(5, 0, 'body', 'Sabre')
  await page.locator('#spectating').filter({ hasText: 'Alpha 2' }).waitFor()
  assert.deepEqual(await labels(), [
    'You (A1) eliminated Bot Peregrine (B3). Blade.',
    'Bot Peregrine (B3) eliminated You (A1). Molotov.',
  ])
  await capture('trade')
  if (touch) {
    await page.setViewportSize({ width: 568, height: 320 })
    assert(await lines.nth(1).isVisible())
    await page.setViewportSize({ width: 390, height: 844 })
  }
  down(7, 2, 'body')
  await page.waitForSelector('#hud[data-final]')
  assert((await labels()).includes('Bot Mako (A2) eliminated Bot Lark (B4). Shot.'))
  await capture('recap')

  // Repeated snapshots, own fire, a reconnect, and modes without team
  // elimination cannot create spurious kills. Use a separate log.
  const checks = await page.evaluate(async () => {
    const { eliminationFeed } = await import('/elimination-feed.js')
    const log = document.createElement('div')
    const feed = eliminationFeed(log)
    const state = {
      mode: 'elimination',
      teamSize: 2,
      epoch: 2,
      round: 3,
      phase: 'live',
      scoreboard: [{}, {}, {}, {}],
      players: [{ hp: 100 }, { hp: 100 }, { hp: 100 }, { hp: 100 }],
    }
    const next = (fatal, patch = {}) => ({
      ...state,
      ...patch,
      players: [{ hp: 0, fatal }, ...state.players.slice(1)],
    })
    const hit = { owner: 1, zone: 'body' }
    const result = []
    const update = (current, old = state) => {
      feed(current, old, 0)
      result.push(log.childElementCount)
    }
    update(next(hit))
    update(next(hit))
    update(next(hit), next(hit))
    update(next(hit), null)
    update(next(hit), next(hit))
    update(next({ owner: 0, zone: 'fire' }))
    result.push(log.textContent)
    for (const patch of [
      { phase: 'paused' },
      { phase: 'match' },
      { phase: 'warmup' },
      { mode: 'flag' },
      { mode: 'infected' },
      { teamSize: 1 },
      { hunt: {} },
      { practice: {} },
      { challenge: {} },
      { scoreboard: null },
      { round: 4 },
      { epoch: 3 },
    ])
      update(next(hit, patch), { ...state, teamSize: patch.teamSize ?? 2 })
    for (const owner of [-1, 2, 0, 4, null, undefined, '1']) update(next({ owner, zone: 'body' }))
    update(next(null))
    return result
  })
  assert.deepEqual(checks.slice(0, 7), [1, 1, 1, 0, 0, 1, 'A1YouOwn fire'])
  assert(checks.slice(7).every((n) => n === 0))
  console.log(
    '4v4',
    touch ? 'touch' : 'desktop',
    'feed, assist, trade, spectator, recap, interrupts and mode guards passed.',
  )
} finally {
  TeamPractice.prototype.tick = tick
  await done()
}
