import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  // Observe accepted gestures while still running the real practice client.
  await page.route('**/client.js', async (route) => {
    const response = await route.fetch()
    const body =
      (await response.text()) +
      `
      window.gearTest = { controls, calls: [] }
      for (const name of ['inspect', 'redraw']) {
        const original = scene.view[name]
        scene.view[name] = function (...args) {
          const result = original.apply(this, args)
          if (result !== false) window.gearTest.calls.push([name, world.dataset.look])
          return result
        }
      }
    `
    await route.fulfill({ response, body })
  })
  await page.goto(url)
  await observeWardrobe(page)
  await page.click('#practice')
  await page.waitForSelector('#hud:visible')
  const primary = await page.getAttribute('#world', 'data-look')
  const held = (name) => page.waitForFunction((id) => window.hands?.item === id, name)
  await held(primary)
  // Reverse before the outgoing gun has left the screen. The latest choice wins.
  const burst = (steps) =>
    page.evaluate(
      (steps) =>
        steps.map((deltaY) => {
          window.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }))
          return document.querySelector('#world').dataset.look
        }),
      steps,
    )
  assert.deepEqual(await burst([100, -100, 100]), ['Cove', primary, 'Cove'])
  await held('Cove')
  await page.mouse.wheel(0, -100)
  await held(primary)
  await page.mouse.wheel(0, 100)
  await held('Cove')
  await page.evaluate(() => window.gearTest.controls.assign('inspect', 1, 'WheelDown'))
  await burst([100, 100, 100])
  await page.keyboard.press('2')
  await page.keyboard.press('2')
  assert.deepEqual(await burst([-100]), [primary])
  await held(primary)
  await page.keyboard.press('i')
  await page.keyboard.press('1')
  await page.evaluate(() => window.gearTest.controls.assign('primary', 1, 'WheelDown'))
  await burst([100, 100])
  assert.deepEqual(await page.evaluate(() => window.gearTest.calls), [
    ['inspect', 'Cove'],
    ['inspect', 'Cove'],
    ['inspect', 'Cove'],
    ['redraw', 'Cove'],
    ['redraw', 'Cove'],
    ['inspect', primary],
    ['redraw', primary],
    ['redraw', primary],
    ['redraw', primary],
  ])
  console.log('Verified rapid wheel swaps, repeated bound inspections and both gun slot redraws')
} finally {
  await done()
}
