import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { cosmetics } from '../public/cosmetics.js'

const { url, tab, done } = await setup()
const choices = {
  Ember: 'AK',
  Delta: 'M4',
  Ridge: 'Ballista',
  Quarry: 'DSR',
  Surge: 'FAMAS',
  Swift: 'MPX',
  Spas: 'SPAS-12',
}

async function player() {
  const page = await tab(960, 600)
  page.setDefaultTimeout(10000)
  page.on('websocket', (socket) => {
    socket.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') page.seat = m.i
      if (m.type === 'state') page.state = m
    })
  })
  return page
}

async function until(check, description = check) {
  const deadline = Date.now() + 10000
  while (!check()) {
    if (Date.now() > deadline) throw Error('Timed out waiting for ' + description)
    await new Promise((resolve) => setTimeout(resolve, 15))
  }
}

async function hud(page, look, ammo, status = 'Ammo') {
  await page.waitForFunction(
    ([look, ammo, status]) => {
      const get = (id) => document.getElementById(id)
      return (
        !get('hud').hidden &&
        get('world').dataset.look === look &&
        (look === 'Knife'
          ? get('ammo').hidden
          : !get('ammo').hidden &&
            get('ammo-count').textContent === ammo &&
            get('reload-status').textContent === status)
      )
    },
    [look, ammo, status],
  )
  const label = look === 'Cove' ? 'Glock' : (choices[look] ?? look)
  assert.equal((await page.textContent('#look')).split('/')[0].trim(), label)
}

try {
  const host = await player()
  const press = (key) => host.keyboard.press(key)
  const self = () => host.state.players[0]
  await host.goto(url + '/?free&practice')
  await host.click('#practice')
  await until(() => host.state?.practice?.mode === 'still')
  await hud(host, 'Delta', '25 / 25')
  await press('b')
  await host.waitForSelector('#round-picker:visible')
  assert.deepEqual(
    await host.locator('[data-pick] strong').allTextContents(),
    Object.values(choices),
  )
  assert.ok(await host.isHidden('.pick-clock'))
  assert.match(await host.textContent('.pick-play'), /Glock/)
  for (const [id, label] of Object.entries(choices)) {
    await host.click('[data-pick="' + id + '"]')
    assert.equal(await host.getAttribute('[data-pick][aria-pressed=true]', 'data-pick'), id)
    assert.equal(await host.textContent('#pick-confirm span'), 'Use ' + label)
    await until(() => host.state.appearance[0]?.style === id)
  }
  await press('4')
  await press('x')
  assert.equal(await host.getAttribute('#pick-silencer', 'aria-pressed'), 'true')
  await until(() => host.state.appearance[0].suppressed)
  await host.click('#pick-confirm')
  await hud(host, 'Quarry', '5 / 5')
  assert.equal(await host.getAttribute('#world', 'data-end'), '1')

  await press('j')
  await hud(host, 'Quarry', '4 / 5', 'Cycling')
  await press('2')
  await hud(host, 'Cove', '12 / 12')
  await press('j')
  await until(() => self().handgunAmmo === 11)
  assert.ok(self().cycle > 0 && self().handgunCool > 0)
  assert.equal(self().lastStyle, 'Cove')
  await hud(host, 'Cove', '11 / 12')
  await press('3')
  await hud(host, 'Knife')
  await until(() => self().knife && !self().cycle && !self().handgunCool)
  await press('1')
  await hud(host, 'Quarry', '4 / 5')
  // Each direction wraps around the three slots without spending or refilling ammo.
  for (const [dy, sequence] of [
    [100, ['Cove', 'Knife', 'Quarry']],
    [-100, ['Knife', 'Cove', 'Quarry']],
  ]) {
    for (const look of sequence) {
      await host.mouse.wheel(0, dy)
      await hud(host, look, look === 'Cove' ? '11 / 12' : '4 / 5')
      await until(() => self().knife === (look === 'Knife') && self().sidearm === (look === 'Cove'))
      assert.deepEqual([self().ammo, self().handgunAmmo, self().shot], [4, 11, 2])
    }
  }
  await press('r')
  await hud(host, 'Quarry', '4 / 5', 'Reloading')
  await press('2')
  await hud(host, 'Cove', '11 / 12')
  await press('r')
  await hud(host, 'Cove', '11 / 12', 'Reloading')
  await press('3')
  await hud(host, 'Knife')
  await until(() => self().knife && self().reload > 0 && self().handgunReload > 0)
  const { reload, handgunReload } = self()
  await until(() => self().reload < reload && self().handgunReload < handgunReload)
  assert.ok(self().knife && self().reload > 0 && self().handgunReload > 0)
  assert.deepEqual([self().ammo, self().handgunAmmo], [4, 11])
  await until(() => !self().reload && !self().handgunReload)
  assert.ok(self().knife)
  await press('2')
  await hud(host, 'Cove', '12 / 12')
  await press('1')
  await hud(host, 'Quarry', '5 / 5')
  console.log(
    'Practice passed: seven primary choices, X, number keys, wheel wrap, concurrent reloads',
  )

  const guest = await player()
  const invitation = new URL(await host.inputValue('#link'))
  invitation.searchParams.set('free', '1')
  await guest.goto(invitation.href)
  const pages = [host, guest]
  const both = (check) => until(() => pages.every((page) => page.state && check(page.state)), check)
  await both((s) => s.phase === 'ready')
  assert.deepEqual(
    pages.map((page) => page.seat),
    [0, 1],
  )
  await guest.click('#action')
  await host.bringToFront()
  await host.click('#action')
  await both((s) => s.phase === 'countdown')
  await Promise.all(
    pages.map(async (page, i) => {
      await page.waitForSelector('#round-picker .pick-clock:visible')
      assert.match(await page.textContent('.pick-clock strong'), /^[1-5]s$/)
      await page.keyboard.press(i ? '3' : '1')
      await page.keyboard.press('Enter')
    }),
  )
  await both((s) => s.phase === 'live')
  for (const page of pages) {
    assert.deepEqual(page.state.appearance, [
      { ...cosmetics(), style: 'Ember', suppressed: true },
      { ...cosmetics(), style: 'Ridge', suppressed: false },
    ])
    assert.deepEqual(
      page.state.players.map((p) => [p.ammo, p.handgunAmmo]),
      [
        [25, 12],
        [5, 12],
      ],
    )
    assert.ok(await page.isHidden('#round-picker'))
  }
  await hud(guest, 'Ridge', '5 / 5')
  await hud(host, 'Ember', '25 / 25')
  assert.equal(await host.getAttribute('#world', 'data-end'), '1')
  await press('b')
  assert.ok(await host.isHidden('#round-picker'))
  await press('4')
  assert.equal(await host.getAttribute('#world', 'data-primary'), 'Ember')
  await press('x')
  await both((s) => !s.appearance[0].suppressed)
  assert.equal(await host.getAttribute('#world', 'data-end'), '0')
  await press('2')
  await hud(host, 'Cove', '12 / 12')
  await press('j')
  await both((s) => s.players[0].sidearm && s.players[0].handgunAmmo === 11)
  await hud(host, 'Cove', '11 / 12')
  await press('3')
  await hud(host, 'Knife')
  await both((s) => s.players[0].knife && !s.players[0].sidearm)
  await press('1')
  await hud(host, 'Ember', '25 / 25')
  await both((s) => !s.players[0].knife && !s.players[0].sidearm)
  for (const page of pages) {
    assert.deepEqual(page.state.appearance[0], {
      ...cosmetics(),
      style: 'Ember',
      suppressed: false,
    })
    const [p, other] = page.state.players
    assert.deepEqual([p.lastStyle, p.ammo, p.handgunAmmo, other.handgunAmmo], ['Cove', 25, 11, 12])
  }
  console.log('Duel passed: countdown, locked primaries, replicated X, handgun, knife and return')
} finally {
  await done()
}
