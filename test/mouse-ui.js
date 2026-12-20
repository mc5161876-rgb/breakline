import assert from 'node:assert/strict'
import { storageKey } from '../public/aim.js'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const p = await tab(960, 600)
  p.setDefaultTimeout(9000)
  const dialog = p.locator('#bl-prefs[open]')
  const finish = () => dialog.getByRole('button', { name: 'Done', exact: true }).click()
  const stored = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey)
  const number = (name) => dialog.locator('[data-number="' + name + '"]:visible')
  const set = async (name, value) => {
    await number(name).fill(String(value))
    await number(name).press('Enter')
  }
  const check = async (sensitivity, verticalScale, invertY) => {
    for (const [name, value] of Object.entries({ sensitivity, verticalScale })) {
      assert.equal(Number(await number(name).inputValue()), value)
      assert.equal(
        Number(await dialog.locator('[name="' + name + '"]:visible').inputValue()),
        value,
      )
    }
    assert.equal(await dialog.locator('[name=invertY]').isChecked(), invertY)
  }

  await p.goto(url + '/?mouse')
  await dialog.waitFor()
  assert.equal(p.url(), url + '/')
  await check(1, 1, false)
  await p.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [390, 844],
    [960, 600],
  ]) {
    await p.setViewportSize({ width, height })
    assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth), 'Mouse panel overflow')
  }
  await dialog.locator('[name=sensitivity]').press('ArrowRight')
  await check(1.01, 1, false)
  await set('sensitivity', 1.37)
  await set('verticalScale', 0.63)
  assert.equal(await p.innerText('[data-horizontal]'), '1.37×')
  assert.equal(await p.innerText('[data-vertical]'), '0.8631×')
  await p.check('[name=invertY]')
  await set('sensitivity', 99)
  await set('verticalScale', 0)
  await check(1.37, 0.63, true)
  await finish()
  await p.reload()
  await p.click('#settings')
  await p.click('[data-slot="1"]')
  await p.click('[data-preset=Diagonal]')
  const design = await stored()
  await finish()
  await p.click('#mouse')
  await check(1.37, 0.63, true)
  await dialog.locator('[data-reset]').click()
  await check(1, 1, false)
  assert.deepEqual((await stored()).slots, design.slots)
  await dialog.locator('[data-revert]').click()
  await check(1.37, 0.63, true)
  assert.deepEqual(await stored(), design)
  await p.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  console.log(
    'Mouse menu, exact entry, invalid values, persistence, undo and profile isolation passed',
  )

  const connected = p.waitForEvent('websocket')
  await p.click('#action')
  const socket = await connected
  await p.waitForSelector('#invite:visible')
  assert.equal(new URL(await p.inputValue('#link')).search, '')
  await p.click('#action')
  await p.waitForSelector('#hud:visible')
  assert(await p.evaluate(() => document.pointerLockElement === document.querySelector('#world')))

  // Verify what the server actually sees, independent of the settings display.
  async function turn(buttons, expectedYaw, expectedPitch) {
    const result = socket.waitForEvent('framereceived', {
      predicate: ({ payload }) => {
        const state = JSON.parse(payload)
        return state.phase === 'warmup' && Math.abs(state.players[0].yaw - expectedYaw) < 1e-6
      },
    })
    await p.evaluate((buttons) => {
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 40, buttons }))
    }, buttons)
    const [me] = JSON.parse((await result).payload).players
    assert(Math.abs(me.pitch - expectedPitch) < 1e-6, 'Unexpected pitch ' + me.pitch)
    assert.equal(me.shot, 0)
  }
  const pitch = 40 * 0.002 * 1.37 * 0.63
  // Coordinates can jump when the browser captures the mouse. Locked
  // movement must use only native deltas, even when both are zero.
  await p.evaluate(() => {
    for (const clientX of [80, 510])
      window.dispatchEvent(new MouseEvent('mousemove', { buttons: 2, clientX }))
  })
  await turn(0, -0.274, pitch)
  await p.keyboard.press('m')
  await dialog.waitFor()
  await p.waitForFunction(() => !document.pointerLockElement)
  await check(1.37, 0.63, true)
  await dialog.locator('[data-reset]').click()
  await finish()
  await p.evaluate(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('no lock'))
  })
  await p.click('#action')
  await p.waitForSelector('#hud:visible')
  assert(await p.evaluate(() => !document.pointerLockElement))
  await turn(2, -0.474, pitch - 0.08)
  console.log('Verified locked and right-drag camera motion, inversion, M shortcut and live reset')

  // Some WebKit mouse events carry only cursor coordinates. A right
  // press anchors the very first delta. Unheld movements cannot turn.
  await p.evaluate(() => {
    const mouse = (type, clientX, clientY, buttons) =>
      window.dispatchEvent(new MouseEvent(type, { clientX, clientY, buttons, button: 2 }))
    mouse('mousemove', 140, 60, 0)
    mouse('mousemove', 360, 80, 0)
    mouse('mousedown', 410, 230, 2)
    mouse('mousemove', 440, 240, 2)
    mouse('mouseup', 440, 240, 0)
  })
  await turn(2, -0.734, pitch - 0.18)
  await p.keyboard.press('Escape')
  await p.check('#free-cursor')
  await p.click('#action')
  await p.waitForSelector('#hud:visible')
  await p.evaluate(() => {
    const move = (clientX, clientY, movementY = 0) =>
      window.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY, movementY }))
    move(200, 130)
    move(240, 120)
    // One moving axis makes the native pair authoritative.
    move(520, 320, 5)
    window.dispatchEvent(new Event('blur'))
    move(195, 140)
    document.dispatchEvent(new MouseEvent('mouseleave'))
    move(410, 300)
    move(420, 310)
  })
  await turn(0, -1.034, pitch - 0.27)
  console.log('Verified client-coordinate drag, free look, raw delta priority and cursor resets')

  // Join through the invitation using an independent profile with no storage access.
  const guest = await tab(960, 600)
  guest.setDefaultTimeout(9000)
  await guest.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage) throw Error('Local storage unavailable')
      return originalSetItem.call(this, key, value)
    }
  })
  await guest.goto(await p.inputValue('#link'))
  await guest.waitForFunction(
    () => document.querySelector('#title').textContent === 'Two connected',
  )
  await guest.keyboard.press('m')
  await guest.waitForSelector('#bl-prefs.bl-mouse[open]')
  await guest.locator('[name=sensitivity]').press('End')
  await guest.locator('[name=verticalScale]').press('Home')
  assert.equal(await guest.inputValue('[data-number=sensitivity]'), '5.00')
  assert.equal(await guest.inputValue('[data-number=verticalScale]'), '0.25')
  assert.match(await guest.innerText('[data-save]'), /tab only/i)
  await guest.keyboard.press('Escape')
  await guest.click('#mouse')
  assert.equal(await guest.inputValue('[data-number=sensitivity]'), '5.00')
  assert.equal((await stored()).sensitivity, 1)
  console.log('Guest controls, range limits, tab-only fallback and player independence passed')
} finally {
  await done()
}
