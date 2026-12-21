import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { frameReader } from './read-frame.js'

function track(p) {
  p.setDefaultTimeout(20000)
  p.on('websocket', (socket) => {
    const read = frameReader()
    socket.on('framereceived', ({ payload }) => {
      const state = read(payload)
      if (state.type === 'state') p.s = state
    })
  })
}
async function pick(p, key, style) {
  await p.waitForSelector('#round-picker:visible')
  await p.keyboard.press(key)
  assert.equal(await p.getAttribute('[data-pick=' + style + ']', 'aria-pressed'), 'true')
  assert(await p.isHidden('#pick-silencer'))
  await p.click('#pick-confirm')
}
{
  const { url, tab, done } = await setup()
  try {
    const p = await tab(1280, 720)
    track(p)
    const me = () => p.s?.players[0]
    await p.goto(url + '?practice&free&map=flare')
    await p.waitForSelector('#practice:visible')
    await p.keyboard.press('b')
    await pick(p, '9', 'Belt')
    await p.click('#practice')
    await until(() => p.s?.practice && me().ammo === 75)
    await p.keyboard.down('j')
    await until(() => me().ammo === 0 && me().reload)
    await p.keyboard.up('j')
    assert.equal(me().reloadTotal, 378)
    for (const label of ['Changing box', 'Charging'])
      await p.waitForFunction(
        (text) => document.getElementById('reload-status').textContent === text,
        label,
      )
    await until(() => me().ammo === 75)
    console.log('Practice LMG empty reload and HUD passed')
  } finally {
    await done()
  }
}
{
  const { url, tab, done } = await setup({ friends: true })
  const reset = Game.prototype.reset
  // Keep both reloads in view, and let the players survive the test shots.
  Game.prototype.reset = function (phase) {
    reset.call(this, phase)
    if (phase === 'countdown')
      this.players.forEach((p, i) =>
        Object.assign(p, {
          x: -7.6,
          y: 0,
          z: i ? -1.2 : 1.2,
          yaw: i * Math.PI,
          pitch: -0.18,
          hp: 2000,
        }),
      )
  }
  try {
    const h = await tab(1280, 720)
    const g = await tab(1280, 720)
    const pair = [h, g]
    pair.forEach(track)
    await h.goto(url + '?map=spillway&free')
    await h.click('#play-hub .config #action:enabled')
    await h.waitForSelector('#play-hub .lobby')
    await g.goto(h.url())
    await until(() => pair.every((p) => p.s?.phase === 'ready'))
    for (const p of pair) await p.click('#action')
    await Promise.all([pick(h, '8', 'Lever'), pick(g, '9', 'Belt')])
    await until(() => pair.every((p) => p.s.phase === 'live'))
    const lever = () => g.s.players[0]
    const belt = () => h.s.players[1]
    assert.equal(g.s.appearance[0].style, 'Lever')
    assert.equal(h.s.appearance[1].style, 'Belt')
    for (const ammo of [7, 6, 5]) {
      await h.keyboard.press('j')
      await until(() => lever().ammo === ammo && !lever().cycle)
    }
    await h.keyboard.press('r')
    await until(() => lever().reload)
    assert.equal(lever().reloadTotal, 45)
    await until(() => lever().ammo === 6 && lever().reload)
    assert.equal(lever().reloadTotal, 36)
    await h.keyboard.press('j')
    await until(() => lever().shot === 4 && !lever().reload)
    await g.keyboard.press('j')
    await until(() => belt().ammo < 75)
    await g.keyboard.press('r')
    await until(() => belt().reload)
    assert.equal(belt().reloadTotal, 330)
    await until(() => belt().ammo === 75 && !belt().reload)
    console.log(
      'Both picker shortcuts, networked Lever inserts, interrupt and LMG box change passed',
    )
  } finally {
    Game.prototype.reset = reset
    await done()
  }
}
