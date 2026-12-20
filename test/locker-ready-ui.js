import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { cosmetics, cosmeticsKey } from '../public/cosmetics.js'
import { finishSheet, wardrobeOptions } from '../public/wardrobe.js'

// Keep this offline even when run from a shell with deployment variables.
delete process.env.SUPABASE_URL
delete process.env.SUPABASE_PUBLISHABLE_KEY
const { url, tab, done } = await setup({ friends: process.env.BREAKLINE_HOSTED_TEST === '1' })
const paints = wardrobeOptions.paint.filter((name) => name !== 'Standard')
const selected = (finish) => '#locker [data-field=paint][data-option="' + finish + '"]'
const delta = '[data-pick=Delta]'
const card = delta + ' .pick-art[data-painted]'
const saved = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), cosmeticsKey)
const image = (p) => p.locator(card + ' canvas').evaluate((canvas) => canvas.toDataURL())

async function player(mobile) {
  const p = mobile ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1366, 768)
  p.setDefaultTimeout(12000)
  await p.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        window.dropSeat = () => this.close()
      }
    }
  })
  p.kits = []
  p.on('websocket', (socket) => {
    socket.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') p.state = m
    })
    socket.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'cosmetics') p.kits.push(m)
    })
  })
  p.pick = (selector) => (mobile ? p.tap(selector) : p.click(selector))
  p.paint = async (paint) => {
    await p.pick('#customize')
    await p.pick('#locker [data-tab=Guns]')
    await p.pick(selected(paint))
  }
  return p
}

try {
  const host = await player(false)
  const friend = await player(true)
  const pair = [host, friend]
  // Only a scoped local profile key. Neither local kit slots nor a profile ID
  // belong in room messages. This test never signs in to a remote service.
  await friend.addInitScript(() => localStorage.setItem('breakline.profile.active', 'test-seat'))
  await host.goto(url + '?free')
  await host.click('#action')
  await host.waitForSelector('#play-hub .lobby:visible')
  await host.paint('Koi')
  await friend.goto(host.url())
  const ready = () => until(() => pair.every((p) => p.state?.phase === 'ready'))
  await ready()
  assert.equal(await host.getAttribute(selected('Koi'), 'aria-pressed'), 'true')
  await host.click('#locker-equip')
  await until(() => friend.state.appearance[0]?.wardrobe?.paintDelta === 'Koi')
  for (const p of pair) {
    assert(await p.isVisible('#customize'))
    assert(await p.isHidden('#watch'))
  }

  // Neither a stale button nor a dropped seat can commit a draft.
  await host.paint('Polar')
  await friend.evaluate(() => window.dropSeat())
  await until(() => host.state.phase === 'paused')
  await host.waitForSelector('#menu:visible')
  assert(await host.isHidden('#customize'))
  assert(await host.isHidden('#locker'))
  assert.equal((await saved(host)).wardrobe.paintDelta, 'Koi')
  await ready()
  for (const p of pair) await p.waitForSelector('#customize:visible')

  // A quota failure scoped to local kits must not cover Ready, imply a
  // failed network equip, or carry the message into the countdown.
  await host.evaluate(() => {
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'breakline.kits.guest')
        throw new DOMException('Storage full', 'QuotaExceededError')
      return save.call(this, key, value)
    }
  })
  await host.click('#customize')
  await host.click('#locker [data-tab=Kits]')
  await host.click('#locker [data-kit="1"] [data-save]')
  await host.click('#locker-equip')
  assert.match(await host.innerText('#hub-notice'), /save kits/)

  // The other seat can commit a new look while the first is waiting.
  await friend.paint('Death Knell')
  await friend.pick('#locker [data-tab=Kits]')
  await friend.pick('#locker [data-kit="1"] [data-save]')
  await host.click('#action')
  await host.waitForSelector('#menu[data-waiting]', {state:'attached'})
  assert(await host.isHidden('#local[data-notice]'))
  assert(await host.isHidden('#customize'))
  assert(await host.isVisible('#open-loadout'))
  await host.evaluate(() => document.getElementById('customize').click())
  assert(await host.isHidden('#locker'))
  await friend.pick('#locker-equip')
  await until(() => host.state.appearance[1]?.wardrobe?.paintDelta === 'Death Knell')
  const local = await saved(friend)
  assert.deepEqual(friend.kits.at(-1), { type: 'cosmetics', ...cosmetics(local) })
  assert.deepEqual(
    await friend.evaluate(
      () => JSON.parse(localStorage.getItem('breakline.kits.user.test-seat'))[0],
    ),
    local,
  )
  assert.equal(await friend.evaluate(() => localStorage.getItem('breakline.kits.guest')), null)
  assert.equal((await saved(host)).wardrobe.paintDelta, 'Koi')

  await friend.pick('#open-loadout')
  await friend.waitForSelector(card)
  assert.equal(await friend.textContent(delta + ' .pick-finish'), 'Death Knell')
  const loud = await image(friend)
  await friend.pick('#pick-silencer')
  assert((await image(friend)) !== loud)
  await friend.pick('[data-pick=Spas]')
  assert((await image(friend)) === loud)
  await friend.pick(delta)
  assert.equal(await friend.getAttribute('#pick-silencer', 'aria-pressed'), 'false')
  await friend.pick('#pick-silencer')
  await friend.pick('#pick-confirm')
  await friend.pick('#action')
  for (const p of pair) {
    await p.waitForSelector('.pick-clock:visible')
    await p.waitForSelector(card)
    assert(await p.isHidden('#customize'))
    assert(await p.isHidden('#local[data-notice]'))
    assert.equal(await p.textContent(delta + ' .pick-finish'), p === host ? 'Koi' : 'Death Knell')
    await p.pick('#pick-confirm')
  }
  await until(() => pair.every((p) => p.state.phase === 'live'))
  assert.equal(host.state.appearance[1].suppressed, true)
  assert.equal(host.state.appearance[1].wardrobe.paintDelta, 'Death Knell')
  assert.equal(friend.state.appearance[0].wardrobe.paintDelta, 'Koi')

  for (const paint of paints) {
    const res = await fetch(new URL('./' + finishSheet(paint), url))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'image/webp')
    const bytes = Buffer.from(await res.arrayBuffer())
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  }
  console.log(
    'Locker drafts, Ready votes, reconnect, private kits and per-seat Loadout finishes passed.',
  )
} finally {
  await done()
}
