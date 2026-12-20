import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { spasPellets } from '../public/duel.js'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const until = async (test) => {
  const end = Date.now() + 14000
  while (!test()) {
    assert(Date.now() < end, String(test))
    await delay(20)
  }
}
function track(page) {
  page.setDefaultTimeout(16000)
  page.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => {
      const state = JSON.parse(payload)
      if (state.type !== 'state') return
      page.state = state
      if (state.players[0]?.impact?.pellets) page.contacts = state.players[0].impact.pellets
    }),
  )
}
async function pick(p) {
  await p.waitForSelector('#round-picker:visible')
  await p.keyboard.press('7')
  const card = p.locator('[data-pick=Spas]')
  assert.equal(await card.getAttribute('aria-pressed'), 'true')
  assert.equal(await card.locator('strong').innerText(), 'SPAS-12')
  await card.locator('img').evaluate((img) => img.decode())
  assert.deepEqual(await card.locator('.pick-stats span').allTextContents(), [
    '8 shells',
    '9 pellets',
  ])
  await p.keyboard.press('x')
  assert(await p.isHidden('#pick-silencer'))
  assert.equal(await p.getAttribute('#world', 'data-end'), '0')
  await p.click('#pick-confirm')
}
{
  const { tab, url, done } = await setup()
  try {
    const p = await tab(1280, 720)
    track(p)
    await p.goto(url + '/?practice&free&map=flare')
    await p.waitForSelector('#practice:visible')
    await p.keyboard.press('b')
    await pick(p)
    await p.click('#practice')
    const me = () => p.state?.players[0]
    await until(() => p.state?.practice && p.state.appearance[0]?.style === 'Spas')
    assert(!p.state.appearance[0].suppressed)
    await p.waitForFunction(() => document.querySelector('#ammo-count').textContent === '8 / 8')
    assert.match(await p.textContent('#look'), /SPAS-12.*Pump action/)
    await p.waitForFunction(() =>
      /[0-9]+\.[0-9] m$/.test(document.getElementById('round').textContent),
    )
    await p.keyboard.down('j')
    await until(() => me()?.cycle && me().ammo === 7)
    assert.equal(p.contacts.length, spasPellets - 1)
    const hit = p.state.practice.lastHit
    assert.equal(hit.landed, 1 + p.contacts.filter((c) => c.hit).length)
    assert.equal(hit.damage, 100 - p.state.practice.target.hp)
    await p.waitForFunction(
      (h) =>
        document.getElementById('time').textContent === h.damage + ' DMG' &&
        document.getElementById('round').textContent === h.landed + '/9 hit',
      hit,
    )
    await p.waitForFunction(
      () => document.querySelector('#reload-status').textContent === 'Pumping',
    )
    await until(() => !me().cycle)
    await delay(130)
    await p.keyboard.up('j')
    assert.equal(me().ammo, 7)
    await delay(80)
    await p.keyboard.press('j')
    await until(() => me().ammo === 6 && !me().cycle)
    await p.keyboard.press('r')
    await until(() => me().reload > 0 && me().ammo === 7)
    await p.keyboard.press('j')
    await until(() => !me().reload && me().ammo === 6 && me().cycle > 0)
    await p.keyboard.press('2')
    await p.waitForFunction(() => document.querySelector('#ammo-count').textContent === '12 / 12')
    await p.keyboard.press('1')
    await p.waitForFunction(() => document.querySelector('#ammo-count').textContent === '6 / 8')
    await p.keyboard.press('r')
    await until(() => me().ammo === 8 && !me().reload)
    console.log('SPAS-12 picker, suppression guard, pump, interrupts, sidearm and refill passed')
  } finally {
    await done()
  }
}
{
  const { tab, url, done } = await setup({ friends: true })
  try {
    const host = await tab(1280, 720),
      guest = await tab(1100, 680)
    for (const p of [host, guest]) track(p)
    await host.goto(url + '?map=flare&free')
    await host.click('#action')
    await host.waitForSelector('#play-hub .lobby')
    await guest.goto(host.url())
    await until(() => guest.state?.phase === 'ready' && host.state?.phase === 'ready')
    await guest.waitForSelector('#play-hub .lobby')
    for (const p of [host, guest]) await p.click('#action')
    await Promise.all([pick(host), pick(guest)])
    await until(() => host.state.phase === 'live' && guest.state.phase === 'live')
    await host.keyboard.press('j')
    await until(() => guest.contacts && guest.state.players[0].ammo === 7)
    assert.equal(guest.contacts.length, spasPellets - 1)
    assert.equal(guest.state.appearance[0].style, 'Spas')
    assert.equal(host.state.appearance[1].style, 'Spas')
    console.log('SPAS-12 host and guest in a live loopback round passed')
  } finally {
    await done()
  }
}
