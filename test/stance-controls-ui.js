import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { crouchBit } from '../public/stance.js'
import { walkBit } from '../public/gait.js'

// Exercise the real editor, live room, player prediction and physical inputs.
const { url, tab, done } = await setup()
try {
  const page = await tab(1366, 768)
  page.setDefaultTimeout(9000)
  let player
  const sent = []
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') player = m.players[0]
    })
    ws.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'move') sent.push(m)
    })
  })
  const wait = async (test) => {
    const end = Date.now() + 9000
    while (!test()) {
      assert(Date.now() < end, String(test))
      await page.waitForTimeout(16)
    }
  }
  const key = page.keyboard
  const look = (text) => page.locator('#look').filter({ hasText: text }).waitFor()
  const low = () => wait(() => player.crouch === 1 && player.crouchHeld)
  const up = () => wait(() => player.crouch === 0 && !player.crouchHeld)
  const menu = async () => {
    await key.press('Escape')
    await page.waitForSelector('#menu:visible')
  }
  const resume = async () => {
    await page.click('#action')
    await page.waitForSelector('#look:visible')
  }
  const bind = async (action, slot, code) => {
    await page.click('[data-bind="' + action + '"][data-bind-slot="' + slot + '"]')
    await page.waitForSelector('#bind-capture[open]')
    await key.press(code)
    if (code === 'h') {
      const dialog = page.locator('#bind-capture')
      assert.match(await dialog.innerText(), /Mark for team/i)
      await dialog.getByText('Move here', { exact: true }).click()
    }
    await page.waitForSelector('#bind-capture[open]', { state: 'hidden' })
  }
  // Keep a previous page in history so an accidental Back is observable.
  await page.goto('data:text/html,<title>Previous page</title>')
  await page.goto(url + '/?map=spillway&free&grenades')
  await page.click('#practice')
  await look('E Crouch')
  await wait(() => player && sent.length)
  await key.down('e')
  await key.down('e')
  await key.up('e')
  await low()
  await look('Crouched')
  await look('E Stand to emote')
  await key.press('g')
  await key.down('Shift')
  await key.down('w')
  await wait(() => sent.at(-1).k === (1 | walkBit | crouchBit))
  await key.up('w')
  await key.up('Shift')
  assert(!sent.some((m) => m.emote === 'griddy'), 'a dance pulled a player out of cover')
  await key.press('Space')
  await wait(() => !player.on && !player.crouch && player.crouchHeld)
  await low()
  await key.press('6')
  await look('Karambit')
  await look('E Stand to emote')
  await key.press('4')
  await look('Grenade')
  await wait(() => player.utility)
  await menu()
  await wait(() => !player.utility)
  assert.equal(sent.at(-1).k, crouchBit)
  assert.equal(player.crouch, 1)
  await resume()
  await look('Crouched')
  await key.press('b')
  await page.waitForSelector('#round-picker:visible')
  await key.press('Enter')
  await look('E Stand to emote')
  await low()
  await key.press('e')
  await up()
  await key.press('g')
  await wait(() => player.emote === 'griddy')
  await key.press('e')
  await low()
  assert(!player.emote)
  // A fast toggle followed by Escape may occur between simulation ticks.
  await page.evaluate(() => {
    for (const code of ['KeyE', 'Escape'])
      window.dispatchEvent(
        new KeyboardEvent('keydown', { code, key: code === 'KeyE' ? 'e' : code }),
      )
  })
  await page.waitForSelector('#menu:visible')
  await up()
  await resume()
  await key.press('k')
  await page.getByRole('button', { name: 'Movement', exact: true }).click()
  await bind('crouch', 0, 'Backspace')
  await bind('holdCrouch', 0, 'h')
  await bind('holdCrouch', 1, 'y')
  await key.press('Escape')
  await resume()
  await look('H Hold to crouch')
  await key.down('h')
  await low()
  await key.down('y')
  await key.up('h')
  await look('Release Y to emote')
  await menu()
  await resume()
  await look('Release Y to emote')
  await low()
  await menu()
  await key.up('y')
  await resume()
  await up()
  await key.down('h')
  await low()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await up()
  await key.up('h')
  await key.press('k')
  const cdp = await page.context().newCDPSession(page)
  const side = (down) =>
    cdp.send('Input.dispatchMouseEvent', {
      type: down ? 'mousePressed' : 'mouseReleased',
      button: 'back',
      buttons: down ? 8 : 0,
      x: 590,
      y: 280,
      clickCount: 1,
    })
  await page.click('[data-bind=holdCrouch][data-bind-slot="1"]')
  await side(true)
  await side(false)
  await page.waitForSelector('#bind-capture[open]', { state: 'hidden' })
  await key.press('Escape')
  await resume()
  const room = page.url()
  await side(true)
  await low()
  await look('Release Mouse 4 to emote')
  await menu()
  await side(false)
  await resume()
  await up()
  assert.equal(page.url(), room, 'releasing a side button inside Menu triggered Back')
  await key.press('k')
  await page.click('#bind-panel [data-defaults]')
  await key.press('Escape')
  await resume()
  await look('E Crouch')
  await key.press('e')
  await low()
  console.log('Toggle, hold, repeat, remaps, jump, menu, loadout, emote, blur and defaults passed.')
} finally {
  await done()
}
