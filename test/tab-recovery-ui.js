import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { setup } from './browser.js'

const { url, tab, done } = await setup({ friends: true })
const title = (p, text) => p.locator('#title').getByText(text, { exact: true }).waitFor()
const wait = async (fn, label) => {
  const end = performance.now() + 12000
  while (!fn()) {
    assert(performance.now() < end, label)
    await delay(16)
  }
}
async function open(browser, link, cookies = []) {
  const context = await browser.newContext({ viewport: { width: 1060, height: 660 } })
  await context.addCookies(cookies)
  const p = await context.newPage()
  p.setDefaultTimeout(13000)
  await p.addInitScript(() => {
    if (window.AudioContext)
      window.AudioContext = class extends AudioContext {
        constructor(o) {
          super({ ...o, sinkId: { type: 'none' } })
        }
      }
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(s) {
          window.copied = s
        },
      },
    })
  })
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') p.seat = m.i
      if (m.type === 'state') p.s = m
    }),
  )
  await p.goto(link)
  return p
}
async function play(a, b) {
  for (const p of [a, b]) {
    await title(p, 'Two connected')
    await p.check('#free-cursor')
  }
  for (const p of [a, b]) await p.click('#action')
  for (const p of [a, b]) {
    await p.waitForSelector('#round-picker:visible')
    await p.keyboard.press('2')
    await p.keyboard.press('Enter')
  }
  await wait(() => a.s.phase === 'live' && b.s.phase === 'live', 'round did not go live')
}
async function closing(p, accept) {
  const d = p.waitForEvent('dialog')
  await p.close({ runBeforeUnload: true })
  const dialog = await d
  assert.equal(dialog.type(), 'beforeunload')
  if (accept) {
    await dialog.accept()
    await wait(() => p.isClosed(), 'did not close')
  } else {
    await dialog.dismiss()
    assert(!p.isClosed())
  }
}
try {
  const spectator = await tab()
  const browser = spectator.context().browser()
  const a = await open(browser, url + '?host-room')
  await title(a, 'Room open')
  const link = await a.inputValue('#link')
  const b = await open(browser, link)
  await play(a, b)
  for (const page of [a, b]) {
    assert(await page.isVisible('#health'))
    assert(await page.isHidden('#recap'))
  }
  await closing(b, false)
  assert.equal(a.s.phase, 'live')
  console.log('Cancelled close kept both players in the live match')
  // Earn a point using ordinary input so that rejoining a new match would fail.
  for (let n = 0; n < 5; n++) {
    const x = a.s.players[0].x
    if (x > 4.93 && x < 5.9) break
    const k = x < 5.4 ? 'd' : 'a'
    await a.keyboard.down(k)
    await delay((Math.abs(5.4 - x) * 1000) / 5.6)
    await a.keyboard.up(k)
    await delay(405)
  }
  const [self, other] = a.s.players
  const dx = Math.round((self.yaw - Math.atan2(self.x - other.x, self.z - other.z)) / 0.002)
  await a.evaluate((dx) => window.dispatchEvent(new MouseEvent('mousemove', { movementX: dx })), dx)
  await delay(120)
  await a.keyboard.press('j')
  await wait(() => a.s.scores[0] === 1 && b.s.scores[0] === 1, 'score on both screens')
  for (const [page, outcome] of [[a, 'Round won'], [b, 'Round lost']]) {
    await page.waitForSelector('#recap:visible')
    assert.equal(await page.textContent('#outcome'), outcome)
    assert.match(await page.textContent('#finisher'), /M4.*Headshot.*m/)
    assert(await page.isHidden('#health'))
  }
  assert(await b.isHidden('#aim'))
  await wait(() => a.s.phase === 'live' && b.s.phase === 'live', 'second round')
  for (const page of [a, b]) {
    await page.waitForSelector('#health:visible')
    assert(await page.isHidden('#recap'))
    assert(await page.isVisible('#aim'))
    assert(page.s.players.every((player) => !player.fatal && player.hp === 100))
  }
  console.log('Both perspectives showed the final hit and restored the live HUD on respawn')
  const cookies = await Promise.all([a, b].map((p) => p.context().cookies()))
  for (const jar of cookies) {
    const c = jar.find((c) => c.name === 'bl_return')
    assert(c?.httpOnly && c.sameSite === 'Strict' && c.path === new URL(url).pathname + 'play')
    assert(!link.includes(c.value))
  }
  await closing(b, true)
  await title(a, 'Friend offline')
  assert(await a.isVisible('#copy'))
  await a.click('#copy')
  assert(await a.evaluate((link) => window.copied === link, link))
  await a.close()
  await Promise.all([a.context().close(), b.context().close()])
  // A third browser with just the invitation must not displace either player.
  await spectator.goto(link)
  await title(spectator, 'Room full')
  console.log('Unrelated browser stayed out while both players were absent')
  const host = await open(browser, url + '?host-room', cookies[0])
  await title(host, 'Friend offline')
  assert.equal(host.seat, 0)
  assert.equal(host.url(), link)
  const guest = await open(browser, link, cookies[1])
  await title(guest, 'Two connected')
  assert.equal(guest.seat, 1)
  for (const p of [host, guest]) assert.deepEqual(p.s.scores, [1, 0])
  await play(host, guest)
  for (const p of [host, guest]) assert.deepEqual(p.s.scores, [1, 0])
  console.log(
    'Both browsers returned to the same 1–0 game using only the host launcher and guest invite',
  )
  // Simulate the browser dropping its WebGL device. Both seats should
  // return to the ready screen and keep their score when it comes back.
  await guest.setViewportSize({ width: 2800, height: 1620 })
  assert(await guest.evaluate(() => world.width * world.height <= 2560 * 1440))
  assert(
    await guest.evaluate(() => {
      window.testLoss = document
        .getElementById('world')
        .getContext('webgl2')
        .getExtension('WEBGL_lose_context')
      if (!window.testLoss) return false
      window.testLoss.loseContext()
      return true
    }),
  )
  await guest.waitForSelector('#graphics-recovery:visible')
  await title(host, 'Friend offline')
  await guest.evaluate(() => window.testLoss.restoreContext())
  await guest.waitForSelector('#graphics-recovery', { state: 'hidden' })
  await title(guest, 'Two connected')
  assert(await guest.evaluate(() => world.width * world.height <= 1920 * 1080))
  await guest.setViewportSize({ width: 1060, height: 660 })
  await play(host, guest)
  assert.deepEqual(guest.s.scores, [1, 0])
  await guest.keyboard.press('Space')
  await wait(() => host.s.players[1].y > 0.1, 'movement after graphics recovery')
  console.log('WebGL loss paused both seats. Rendering, score and movement recovered.')
  await guest.keyboard.press('Escape')
  await guest.click('#leave')
  await guest.waitForSelector('#menu[data-home]')
  await title(host, 'Room open')
  await host.click('#leave')
  await host.waitForSelector('#menu[data-home]')
  console.log('Intentional Leave room released seats and bypassed the guard')
} finally {
  await done()
}
