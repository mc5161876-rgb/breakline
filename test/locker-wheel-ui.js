import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { frameReader } from './read-frame.js'
import { until } from './match-fixture.js'
import { emoteList } from '../public/emotes.js'
import { cosmeticsKey } from '../public/cosmetics.js'
import { paintFor } from '../public/wardrobe.js'

const q = await setup({ friends: process.env.BREAKLINE_HOSTED_TEST === '1' })
const salsa = emoteList.find((d) => d.name === 'Salsa Salute')
try {
  for (const touch of [false, true]) {
    const p = touch
      ? await q.tab(390, 844, { isMobile: true, hasTouch: true })
      : await q.tab(1366, 768)
    p.setDefaultTimeout(12000)
    const go = (selector) => (touch ? p.tap(selector) : p.click(selector))
    const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), cosmeticsKey)
    let match
    p.on('websocket', (socket) => {
      const read = frameReader()
      socket.on('framereceived', ({ payload }) => {
        const m = read(payload)
        if (m.type === 'state') match = m
      })
    })
    await p.goto(q.url + '?map=mercato&free')
    await go('#play-hub #customize')
    await go('#locker [data-field="role"][data-option="Samurai"]')
    await go('#locker [data-tab="Guns"]')
    await p.selectOption('#locker-gun', 'Swift')
    await go('#locker [data-field="paint"][data-option="Riptide"]')
    await go('#locker-primary')
    await go('#locker-emotes')
    await p.fill('#dance-search', 'Salsa')
    await p.waitForSelector('#dance-stage[aria-busy=false]')
    await go('#dance-wheel')
    if (touch) await go('#wheel-editor [data-slot="6"]')
    else await p.keyboard.press('7')
    assert.equal(await p.textContent('#wheel-pin'), 'Pin to slot 7')
    await go('#wheel-pin')
    assert.match(await p.textContent('#dance-wheel'), /7/)
    await go('#dance-wheel')
    await go('#wheel-unpin')
    assert.equal(await p.textContent('#dance-wheel'), 'Edit wheel')
    await go('#dance-wheel')
    await go('#wheel-editor [data-slot="6"]')
    await go('#wheel-pin')
    await go('#dance-back')
    assert.equal(await p.inputValue('#locker-gun'), 'Swift')
    assert.equal(
      await p.getAttribute('#locker [data-field="paint"][data-option="Riptide"]', 'aria-pressed'),
      'true',
    )
    assert.equal(await saved(), null)
    await go('#locker-equip')
    assert.equal((await saved()).wardrobe.role, 'Samurai')
    assert.equal(paintFor((await saved()).wardrobe, 'Swift'), 'Riptide')
    await p.goto(q.url + '?practice&map=mercato&free')
    await p.waitForSelector('#world[data-primary=Swift]')
    await go('#practice')
    await p.waitForSelector('#hud:visible')
    if (touch) await go('#touch-emote')
    else await p.keyboard.down('g')
    const slot = '#emote-wheel [data-slot="6"]'
    await p.waitForSelector(slot + ':visible')
    assert.equal(await p.getAttribute(slot, 'aria-label'), '7. Salsa Salute')
    if (touch) await go(slot)
    else {
      await p.keyboard.press('7')
      await p.keyboard.up('g')
    }
    await until(() => match?.players[0].emote === salsa.id)
    assert.equal(match.appearance[0].style, 'Swift')
    assert.equal(match.appearance[0].wardrobe.role, 'Samurai')
    assert.equal(paintFor(match.appearance[0].wardrobe, 'Swift'), 'Riptide')
    console.log(
      touch ? 'Touch' : 'Desktop',
      'Locker draft, skin, primary, slot 7, reload and real server playback passed',
    )
    await p.close()
  }
} finally {
  await q.done()
}
