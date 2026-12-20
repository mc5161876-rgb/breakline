import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { TeamPractice } from '../team-practice.js'

// Use a real training match. Freeze only the bots' decisions while
// staging score changes and exercising the pause / results controls.
const tick = TeamPractice.prototype.tick
let room
TeamPractice.prototype.tick = function () {
  room = this
  if (this.phase === 'live') this.agents = []
  tick.call(this)
}
const { url, tab, done } = await setup()
try {
  const size = Number(process.argv[2] ?? 4)
  const touch = process.argv[3] === 'touch'
  const page = touch
    ? await tab(390, 844, { isMobile: true, hasTouch: true })
    : await tab(1366, 768)
  page.setDefaultTimeout(12000)
  const key = page.keyboard
  const select = (selector) => (touch ? page.tap(selector) : page.click(selector))
  const capture = async (label) => {
    if (!process.env.SCORES_PREVIEW_DIR) return
    await page.waitForTimeout(150)
    await page.screenshot({
      path:
        process.env.SCORES_PREVIEW_DIR +
        '/' +
        label +
        '-' +
        size +
        '-' +
        page.viewportSize().width +
        '.png',
    })
  }
  const check = async (width, height, label) => {
    await page.setViewportSize({ width, height })
    await capture(label)
    const bad = await page.evaluate(() => {
      const board = document.querySelector('#match-scores')
      const menu = document.getElementById('menu')
      const nodes = menu.hidden
        ? ['#look', '#shortcuts', '#score'].map((s) => document.querySelector(s))
        : [...menu.querySelectorAll('nav button, .actions button')]
      const visible = nodes.filter((x) => x.getClientRects().length)
      const issues = []
      for (const [i, node] of visible.entries()) {
        const rect = node.getBoundingClientRect()
        if (rect.left < 0 || rect.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1)
          issues.push(node.id + ' overflows')
        for (const other of visible.slice(i + 1)) {
          const r = other.getBoundingClientRect()
          if (
            Math.min(rect.right, r.right) - Math.max(rect.left, r.left) > 1 &&
            Math.min(rect.bottom, r.bottom) - Math.max(rect.top, r.top) > 1
          )
            issues.push(node.id + ' overlaps ' + other.id)
        }
      }
      if (board?.getClientRects().length) {
        if (
          board.scrollWidth > board.clientWidth + 1 ||
          board.scrollHeight > board.clientHeight + 1
        )
          issues.push('Scoreboard overflows')
        for (const n of board.querySelectorAll('th,td,.score-name,.score-tags'))
          if (n.scrollWidth > n.clientWidth + 1) issues.push('Clipped ' + n.textContent)
      }
      return issues
    })
    assert.deepEqual(bad, [], label + ' ' + width + '×' + height + ' ' + bad.join(', '))
  }
  const until = async (fn) => {
    const end = Date.now() + 12000
    while (!fn()) {
      assert(Date.now() < end, String(fn))
      await page.waitForTimeout(20)
    }
  }
  const row = (seat) => page.locator('#match-scores [data-seat="' + seat + '"]')
  const stat = (seat, index) => row(seat).locator('td').nth(index)
  const live = () =>
    page
      .locator('#hud #time')
      .getByText(/^\d+:\d{2}$/)
      .waitFor()
  const menu = () => select('#open-scores')
  const navSizes = touch
    ? [
        [390, 844],
        [568, 320],
        [320, 568],
        [667, 375],
      ]
    : [
        [1366, 768],
        [1024, 630],
        [900, 600],
        [820, 480],
      ]
  await page.goto(url + '/?map=spillway&free')
  await page.waitForSelector('#menu[data-home]')
  assert(await page.isHidden('#open-scores'))
  await select('#training')
  await select('#train-bots')
  await select('[data-drill=team]')
  await select('#train-size [data-team="' + size + '"]')
  await select('#train-series [data-series="1"]')
  await select('#train-go')
  await page.waitForSelector('#round-picker:visible')
  await key.press('Tab')
  assert(await page.isHidden('#scores-peek'))
  await select('#pick-confirm')
  await live()
  assert(await page.isHidden('#scores-dialog'))
  if (!touch) {
    await check(1366, 768, 'hud')
    await key.down('Tab')
    await page.waitForSelector('#scores-peek:visible')
    assert.equal(await page.locator('#match-scores tbody tr:visible').count(), size * 2)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'world')
    assert.match(await row(0).innerText(), /YOU/i)
    assert.match(await row(1).innerText(), /Bot Rook/i)
    const start = room.players[0].z
    await key.down('w')
    await until(() => room.players[0].z < start - 0.2)
    await key.up('w')
    await key.up('Tab')
    assert(await page.isHidden('#scores-peek'))
    await key.down('Tab')
    await key.press('Escape')
    assert(await page.isHidden('#scores-peek'))
    assert(await page.isHidden('#menu'))
    await key.up('Tab')
    await key.down('Tab')
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert(await page.isHidden('#scores-peek'))
    await key.up('Tab')
    await key.down('Tab')
  }
  function eliminate(i, by, assist = false) {
    if (assist) room.stats.hit(i, 2, 25, false, false)
    room.stats.hit(i, by, assist ? 75 : 100, true, true)
    room.players[i].hp = 0
    room.players[i].fatal = { owner: by, weapon: 'Delta', zone: 'head', distance: 13 }
  }
  if (size > 1) eliminate(1, 0, true)
  if (!touch) {
    if (size > 1) {
      await stat(0, 0).filter({ hasText: '1' }).waitFor()
      assert.equal(await stat(2, 1).innerText(), '1')
      assert.equal(await stat(1, 2).innerText(), '1')
      assert.equal(await stat(0, 3).innerText(), '1')
      assert.equal(await stat(0, 4).innerText(), '0')
      assert.match(await row(1).innerText(), /OUT/i)
    }
    await capture('tab')
    await key.up('Tab')
    await key.press('Escape')
  } else await select('#touch-menu')
  await page.waitForSelector('#menu:visible')
  for (const [w, h] of navSizes) await check(w, h, 'pause')
  await menu()
  await page.waitForSelector('#scores-dialog[open]')
  assert.equal(await page.locator('#match-scores tbody tr:visible').count(), size * 2)
  await key.press('Tab')
  assert(await page.isHidden('#scores-peek'))
  await key.press('Escape')
  await page.waitForSelector('#scores-dialog', { state: 'hidden' })
  assert(await page.isVisible('#menu'))
  await menu()
  for (const [w, h] of navSizes) await check(w, h, 'scores')
  await select('#match-scores button')
  await select('#action')
  await live()
  if (!touch) await key.down('Tab')
  for (let i = size === 1 ? 1 : 3; i < size * 2; i += 2) eliminate(i, 0)
  await page.waitForSelector('#match-finale:visible')
  assert(await page.isHidden('#scores-peek'))
  assert(await page.isHidden('#scores-dialog'))
  if (!touch) await key.up('Tab')
  await select('#match-finale button')
  await page.waitForSelector('#menu:visible')
  for (const [w, h] of navSizes) await check(w, h, 'recap')
  await menu()
  await page.locator('#scores-title').filter({ hasText: 'Final scores' }).waitFor()
  assert.equal(await stat(0, 4).innerText(), String(size * 100 - (size > 1 ? 25 : 0)))
  assert.equal(await stat(0, 0).innerText(), String(size))
  await capture('result')
  await select('#match-scores button')
  await select('#action')
  await page.waitForSelector('#round-picker:visible')
  assert(await page.isHidden('#match-scores'))
  assert(room.stats.rows.every((r) => !r.kills && !r.damage))
  console.log(
    size + 'v' + size,
    touch ? 'touch' : 'desktop',
    'verified voluntary scores, intermission, finale and rematch',
  )
} finally {
  TeamPractice.prototype.tick = tick
  await done()
}
