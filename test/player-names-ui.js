import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { playerName } from '../public/player-names.js'
import { setup } from './browser.js'

const { url, tab, done } = await setup({ friends: true })
const key = 'breakline.matchName.v1'

async function player() {
  const page = await tab(1100, 680, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  await page.addInitScript(() => {
    localStorage.setItem('username', 'PrivateUser')
    localStorage.setItem('email', 'hidden@example.invalid')
    localStorage.setItem('breakline.profile.active', 'PrivateID')
  })
  page.edits = []
  page.leaked = false
  page.on('websocket', (ws) => {
    ws.on('framesent', ({ payload }) => {
      if (/PrivateUser|hidden@example\.invalid|PrivateID/.test(payload)) page.leaked = true
      const m = JSON.parse(payload)
      if (m.type === 'playerName') page.edits.push(m)
    })
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') page.latest = m
    })
  })
  page.stored = () => page.evaluate((key) => localStorage.getItem(key), key)
  return page
}

async function until(test) {
  const end = Date.now() + 12000
  while (!test()) {
    if (Date.now() > end) assert.fail(String(test))
    await delay(25)
  }
}

async function edit(page, value) {
  await page.click('#match-name')
  await page.fill('#match-name-input', value)
  await page.keyboard.press('Enter')
}

async function layout(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => document.fonts.ready)
  const visible = await page.locator('#match-name-dialog').evaluate((d) => {
    if (d.scrollWidth > d.clientWidth) return false
    return [...d.querySelectorAll('input, button')].every((el) => {
      const r = el.getBoundingClientRect()
      return (
        r.left >= 0 &&
        r.top >= 0 &&
        r.right <= innerWidth &&
        r.bottom <= innerHeight &&
        el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      )
    })
  })
  assert(visible, 'Name controls at ' + width + '×' + height)
}

try {
  const host = await player()
  await host.goto(url)
  await host.waitForSelector('#startup', { state: 'detached' })
  assert.equal(await host.stored(), null)
  await edit(host, 'God Bot')
  await host.waitForSelector('#match-name-dialog[open] [aria-invalid=true]')
  assert.match(await host.textContent('#match-name-issue'), /reserved/i)
  await layout(host, 568, 320)
  await host.fill('#match-name-input', 'me@site')
  await host.keyboard.press('Enter')
  assert.match(await host.textContent('#match-name-issue'), /special characters/i)
  assert.equal(await host.stored(), null)
  await host.keyboard.press('Escape')
  await host.click('#match-name')
  for (const pair of [
    [320, 568],
    [568, 320],
    [1100, 680],
  ])
    await layout(host, ...pair)
  await host.fill('#match-name-input', ' West   Pier ')
  await host.click('#match-name-dialog [type=submit]')
  assert.equal(await host.stored(), 'West Pier')
  await host.reload()
  await host.waitForSelector('#startup', { state: 'detached' })
  assert.match(await host.getAttribute('#match-name', 'aria-label'), /West Pier/)
  await host.click('#action')
  await host.waitForSelector('#copy:visible')
  await until(() => host.latest?.names[0] === 'West Pier')
  const invite = await host.inputValue('#link')
  assert(!invite.includes('West'))

  const guest = await player()
  await guest.goto(invite)
  await until(() => guest.latest?.phase === 'ready' && host.latest?.phase === 'ready')
  assert.deepEqual(guest.latest.names, ['West Pier', null])
  assert.equal(playerName(host.latest, 1), 'Player 2')
  assert.deepEqual(guest.edits, [])
  await edit(guest, 'Breakers-2')
  await until(() => host.latest.names[1] === 'Breakers-2')
  await host.click('#match-name')
  await host.click('#match-name-dialog [data-guest]')
  await until(() => guest.latest.names[0] === null)
  assert.equal(await host.stored(), null)
  assert.equal(await guest.stored(), 'Breakers-2')
  assert.deepEqual(host.edits, [
    { type: 'playerName', name: 'West Pier' },
    { type: 'playerName', name: '' },
  ])

  // The other seat can start the round while a draft is still open.
  for (const p of [host, guest]) await p.check('#free-cursor')
  await host.click('#action')
  await host.waitForSelector('#menu[data-waiting]')
  await host.click('#match-name')
  await host.fill('#match-name-input', 'Unsent')
  await guest.click('#action')
  await host.waitForSelector('#round-picker:visible')
  assert(await host.isHidden('#match-name-dialog'))
  assert.deepEqual(host.latest.names, [null, 'Breakers-2'])
  assert.equal(await host.stored(), null)
  assert.equal(host.leaked || guest.leaked, false)
  assert.deepEqual(guest.edits, [{ type: 'playerName', name: 'Breakers-2' }])
  console.log('Guests, local consent, clearing, two-way replication and countdown dismissal passed')
  await host.close()
  await guest.close()

  const solo = await player()
  await solo.addInitScript((key) => {
    for (const method of ['getItem', 'setItem']) {
      const original = Storage.prototype[method]
      Storage.prototype[method] = function (k, ...args) {
        if (k === key) throw new DOMException('Storage blocked', 'SecurityError')
        return original.call(this, k, ...args)
      }
    }
  }, key)
  await solo.goto(url)
  await solo.click('#match-name')
  assert.match(await solo.textContent('#match-name-dialog [data-retention]'), /this tab only/i)
  await solo.fill('#match-name-input', 'Steady')
  await solo.keyboard.press('Enter')
  await solo.click('#challenge')
  await solo.waitForSelector('#round-picker:visible')
  await until(() => solo.latest?.phase === 'countdown')
  assert.deepEqual(solo.latest.names, ['Steady', null])
  assert.equal(playerName(solo.latest, 1), 'God Bot')
  assert.equal(solo.leaked, false)
  console.log('Match name arrives before solo countdown and the bot keeps its label')
} finally {
  await done()
}
