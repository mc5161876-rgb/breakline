import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const touch = process.argv[2] === 'touch'
  const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1366, 768)
  p.setDefaultTimeout(15000)
  const go = (s) => (touch ? p.tap(s) : p.click(s))
  const open = async (query = '') => {
    await p.goto(url + '/' + query)
    if (!query.includes('training')) await go('#training')
    await p.waitForSelector('#training-panel[open]')
  }
  const drill = async (name) =>
    assert(await p.isVisible('[data-drill=' + name + '][aria-pressed=true]'))
  const match = async (arena) => {
    await drill('team')
    assert.equal(await p.inputValue('#training-map'), arena)
    for (const key of ['team="4"', 'series="5"', 'level=easy'])
      assert(await p.isVisible('[data-' + key + '][aria-pressed=true]'))
  }
  const capture = async (name) => {
    await p.waitForTimeout(260)
    if (process.env.FLOW_PREVIEW_DIR)
      await p.screenshot({
        path: process.env.FLOW_PREVIEW_DIR + '/' + name + '-' + p.viewportSize().width + '.png',
      })
  }

  await open()
  await drill('flick')
  await go('[data-drill=track]')
  await go('#train-bots')
  await drill('hunt')
  await go('[data-drill=team]')
  await go('[data-team="4"]')
  await go('[data-series="5"]')
  await go('[data-level=easy]')
  await p.selectOption('#training-map', 'flare')
  await go('#train-bots')
  await match('flare')
  await go('#train-aim')
  await drill('track')
  await go('#train-bots')
  await match('flare')
  await capture('training-tabs')
  await go('#train-go')
  await p.waitForSelector('#round-picker:visible')
  await p.evaluate(async () => {
    // Another synced setting can replace the legacy mode. The remembered
    // arena and team drill stay device-only and should still open together.
    localStorage.setItem('breakline.training.mode', 'flick')
    const { snapshot } = await import('/profile-settings.js')
    const settings = snapshot()
    for (const key of ['botDrill', 'aimDrill', 'arena', 'lastTab', 'teamSeries', 'teamSize'])
      if ('breakline.training.' + key in settings) throw Error('Unexpected profile field: ' + key)
  })
  await open()
  await match('flare')
  await capture('training-return')
  await go('#train-close')
  assert.equal(await p.getAttribute('#world', 'data-map'), 'spillway')
  await go('#maps [data-map=spillway]')
  await go('#training')
  await match('spillway')
  await go('#train-close')
  await go('#maps [data-map=oilrig]')
  await go('#training')
  await match('oilrig')
  await open('?map=vault&training=sweep')
  await drill('sweep')
  assert.equal(await p.inputValue('#training-map'), 'vault')
  await open('?training=track')
  await drill('track')
  await go('#train-bots')
  await match('flare')
  await p.evaluate(() => {
    for (const key of ['arena', 'aimDrill', 'botDrill', 'lastTab'])
      localStorage.setItem('breakline.training.' + key, 'constructor')
  })
  await open('?training=team')
  await match('spillway')
  console.log(
    'Training retains each tab, local map, team and series. Explicit clicks and links override memory.',
  )
} finally {
  await done()
}
