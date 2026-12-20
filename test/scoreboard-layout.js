import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1366, 768)
  await page.route('**/client.js', (route) =>
    route.fulfill({ body: '', contentType: 'text/javascript' }),
  )
  await page.goto(url)
  await page.waitForSelector('#startup', { state: 'detached' })
  await page.evaluate(async () => {
    const { matchScores } = await import('/scoreboard.js')
    await document.fonts.load('700 16px Barlow')
    window.board = matchScores(document.getElementById('world'))
    const name = 'W'.repeat(16)
    window.match = {
      names: Array(8).fill(name),
      mode: 'elimination',
      phase: 'live',
      teamSize: 4,
      round: 29,
      left: 67,
      config: { goal: 15 },
      online: Array(8).fill(true),
      scores: [14, 14],
      players: Array.from({ length: 8 }, (_, i) => ({ hp: i % 3 ? 57 : 0, style: 'Tempest' })),
      scoreboard: Array.from({ length: 8 }, () => ({
        kills: 107,
        assists: 108,
        deaths: 25,
        headshots: 97,
        damage: 10643,
      })),
    }
    board.update(match, 6, false, true)
  })
  await page.click('#open-scores')
  const panel = page.locator('#match-scores')
  assert.deepEqual(
    await panel.locator('.score-name').allTextContents(),
    [1, 3, 5, 7, 2, 4, 6, 8].map((n) => 'W'.repeat(16) + ' · ' + n),
  )
  assert.doesNotMatch(await panel.innerHTML(), /Tempest|\b57\b|\bHP\b|Health/i)
  assert.match(await panel.locator('time').textContent(), /1:07/)
  for (const [width, height] of [
    [320, 300],
    [320, 568],
    [375, 667],
    [390, 844],
    [440, 320],
    [480, 320],
    [568, 320],
    [667, 375],
    [820, 1180],
    [900, 550],
    [901, 530],
    [1024, 600],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const issues = await panel.evaluate((el) =>
      [el, ...el.querySelectorAll('header,footer,td,th,.score-name,.score-tags')]
        .filter((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)
        .map((n) => n.id || n.className || n.tagName),
    )
    assert.deepEqual(issues, [], width + '×' + height)
  }
  await page.evaluate(() => board.refresh({ ...match, left: 56 }, 6))
  assert.match(await panel.locator('time').textContent(), /0:56/)
  await page.evaluate(() => board.refresh({ ...match, phase: 'result' }, 6))
  assert(await page.isHidden('#scores-dialog'))
  assert(await page.isHidden('#open-scores'))
  for (const patch of [
    { mode: 'flag' },
    { mode: 'infected' },
    { phase: 'warmup' },
    { phase: 'ready' },
    { phase: 'countdown' },
    { scoreboard: null },
  ]) {
    await page.evaluate((change) => board.update({ ...match, ...change }, 6, true, true), patch)
    assert(await page.isHidden('#open-scores'))
    assert(await page.isHidden('#scores-hint'))
  }
  console.log(
    'Full duplicate names, narrow windows, no live loadouts or HP, and inactive modes passed.',
  )
} finally {
  await done()
}
