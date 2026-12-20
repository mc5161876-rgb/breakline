import { setup } from './browser.js'
import { Game } from '../game.js'
import { ladder } from '../public/gun-game.js'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
const { url, tab, done } = await setup({ friends: true })
const original = Game.prototype.tick
let game, hostId
Game.prototype.tick = function () {
  if (this.gun) game = this
  original.call(this)
  if (this.gun && this.phase === 'countdown')
    Object.assign(this.players[2], { x: 0, y: 0, z: 16, yaw: 0, pitch: -0.16 })
}
async function until(test) {
  const end = Date.now() + 8500
  while (!test()) {
    assert(Date.now() < end, 'Timed out waiting for ' + test)
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
const peers = []
function join(message) {
  const ws = new WebSocket(url.replace(/^http/, 'ws') + 'play')
  peers.push(ws)
  ws.on('open', () => ws.send(JSON.stringify(message)))
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString())
    if (msg.type === 'welcome') hostId = msg.id
    if (msg.type === 'state' && msg.phase === 'ready' && !msg.ready[peers.indexOf(ws)])
      ws.send(JSON.stringify({ type: 'ready', epoch: msg.epoch }))
  })
}
try {
  join({ type: 'create', mode: 'gun', map: 'spillway', teamSize: 1.5 })
  await until(() => hostId)
  join({ type: 'join', id: hostId })
  await until(() => game?.online[1])
  const p = await tab(1180, 740)
  p.setDefaultTimeout(11000)
  await p.goto(url + '?free#' + hostId)
  await until(() => game.phase === 'ready')
  await p.click('#action')
  await until(() => game.ready[2] || game.phase === 'countdown')
  await p.waitForSelector('#hud:visible')
  assert(await p.isHidden('#round-picker'))
  await until(() => game.phase === 'live')
  await p.waitForFunction(() => document.getElementById('time').textContent === 'AK')
  // Put a low-health rival directly in front of seat 3. All attacks are
  // sent by the real client. Skip the idle parts between the stages.
  for (const [i, key] of ladder.entries()) {
    await p.waitForFunction((v) => document.getElementById('world').dataset.look === v, key)
    if (!i) {
      await p.keyboard.press('2')
      assert.equal(await p.getAttribute('#world', 'data-look'), 'Ember')
    }
    const me = game.players[2]
    const x = me.x - Math.sin(me.yaw) * 1.15
    const z = me.z - Math.cos(me.yaw) * 1.15
    Object.assign(game.players[0], { x, z, y: me.y, hp: 1 })
    if (key === 'Ridge' || key === 'Quarry') {
      await p.keyboard.press('z')
      await p.waitForTimeout(390)
    }
    await p.keyboard.press('j')
    await until(() => game.gun.levels[2] === i + 1)
    await p.waitForTimeout(210)
  }
  await until(() => game.phase === 'match')
  assert.equal(game.winner, 2)
  await p.waitForSelector('#match-finale:visible')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#menu:visible')
  assert.equal(await p.textContent('#title'), 'You won')
  console.log('Gun Game browser race and odd-seat knife finish passed.')
} finally {
  Game.prototype.tick = original
  for (const ws of peers) ws.close()
  await done()
}
