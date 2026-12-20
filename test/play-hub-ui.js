import { setup } from './browser.js'
import assert from 'node:assert/strict'
const q = await setup({ friends: true })
const act = async (p, a) =>
  p
    .locator('[data-act="' + a + '"]:visible')
    .last()
    .click()
const steps = async (p, seq) => {
  for (const a of seq.split(' ')) await act(p, a)
}
const shot = async (p, n) => {
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + '/' + n + '.jpg', quality: 86 })
}
const ready = async (p) => p.waitForSelector('#play-hub .config #action:enabled')
const check = async (p, x) => await p.waitForFunction(x)
const room = async (p) => p.waitForSelector('#play-hub .lobby')
const guest = await q.tab(1060, 720)
const host = await q.tab(1366, 768)
try {
  for (const page of [guest, host]) page.setDefaultTimeout(12500)
  await host.goto(q.url)
  await ready(host)
  assert(!/bots?/i.test(await host.innerText('#play-hub .gallery')))
  await shot(host, 'home')
  await steps(host, 'maps next choose')
  await host.waitForSelector('#world[data-map=mercato]')
  await steps(host, 'size cap:1 rules')
  assert.equal(await host.locator('[data-act="fill:0"]').getAttribute('aria-pressed'), 'true')
  await steps(host, 'grenades:1 regen:1 apply')
  await host.click('#action')
  await room(host)
  assert.equal(await host.locator('.seat.empty').count(), 3)
  await shot(host, 'wait')
  await act(host, 'party')
  const link = await host.inputValue('#hub-link')
  assert.equal(link, host.url())
  await act(host, 'close')
  await guest.goto(link)
  await room(guest)
  await check(host, () => document.querySelectorAll('.seat.empty').length === 2)
  await steps(host, 'slot:1 move swap:2')
  await check(guest, () => document.querySelector('[data-seat="2"]')?.innerText === 'You')
  await steps(host, 'maps next choose')
  await guest.waitForSelector('#world[data-map=highline]')
  await steps(host, 'slot:1 manual')
  await check(guest, () => document.querySelector('[data-seat="1"]')?.innerText === 'Bot 2')
  await steps(host, 'slot:3 manual')
  await ready(host)
  await ready(guest)
  await shot(host, 'room')
  await steps(host, 'rules fill:1 apply')
  await check(host, () => document.querySelectorAll('.seat:not(.empty)').length === 4)
  await host.waitForTimeout(350)
  await steps(host, 'rules fill:0 apply')
  await check(host, () => document.querySelectorAll('.seat.empty').length === 2)
  await steps(host, 'size cap:0')
  await ready(host)
  await ready(guest)
  await check(guest, () => document.querySelector('[data-seat="1"]')?.innerText === 'You')
  await host.click('#action')
  await guest.click('#action')
  for (const page of [host, guest]) {
    await page.waitForSelector('#pick-confirm:visible')
    await page.click('#pick-confirm')
    await page.waitForSelector('#hud:visible')
  }
  console.log(
    'Real host and guest, invite, guest seat, maps, individual bots, fill, clear, resize, human-only match passed',
  )
  await guest.close()
  await host.close()
  for (const mode of [1, 2, 3, 0]) {
    const p = await q.tab(mode === 1 ? 390 : 1200, mode === 1 ? 844 : 720)
    p.setDefaultTimeout(11000)
    await p.goto(q.url)
    await ready(p)
    if (mode === 1) await shot(p, 'phone')
    await steps(p, 'mode:' + mode + ' rules fill:1 apply')
    await p.click('#action')
    await ready(p)
    await check(p, () => document.querySelector('[data-seat="1"]')?.innerText === 'Bot 2')
    await p.click('#action')
    await p.waitForSelector('#hud:visible, #pick-confirm:visible')
    if (await p.isVisible('#pick-confirm')) await p.click('#pick-confirm')
    await p.waitForTimeout(1000)
    await p.waitForSelector('#hud:visible')
    assert(await p.isHidden('#play-hub'))
    console.log('Mode ' + mode + ' opt-in bot lobby and countdown passed')
    await p.close()
  }
} catch (e) {
  if (!host.isClosed()) {
    await shot(host, 'failed')
    console.error((await host.innerText('#play-hub .gallery')).slice(0, 490))
  }
  throw e
} finally {
  await q.done()
}
