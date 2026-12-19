import { setup } from './browser.js'
import { Game } from '../game.js'
import assert from 'node:assert/strict'

// Stage one clear line directly through an archive board. Both clients still
// use the live server, choose their weapons and send normal gameplay input.
const { tab, url, done } = await setup({ friends: true })
const reset = Game.prototype.reset
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let game
Game.prototype.reset = function (phase) {
  reset.call(this, phase)
  game = this
  if (phase === 'countdown') {
    this.random = () => 0
    Object.assign(this.players[0], { x: -4.8, z: -8.925, yaw: Math.PI / 2, pitch: -0.038 })
    Object.assign(this.players[1], { x: -11.6, z: -8.925, yaw: -Math.PI / 2, pitch: 0 })
  }
}
async function until(test) {
  const end = Date.now() + 12000
  while (!test()) {
    assert(Date.now() < end, String(test))
    await wait(25)
  }
}
async function join(link) {
  const p = await tab(1280, 720)
  p.setDefaultTimeout(14000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const s = JSON.parse(payload)
      if (s.type === 'state') p.s = s
    }),
  )
  await p.goto(link)
  await p.waitForSelector('#menu:visible')
  await p.check('#free-cursor')
  return p
}
try {
  const p = await join(url + '?map=vault&free')
  await p.click('#action')
  await p.waitForSelector('#copy:visible')
  const other = await join(p.url())
  await until(() => p.s.phase === 'ready' && other.s?.phase === 'ready')
  await p.click('#action')
  await other.click('#action')
  await p.click('[data-pick=Quarry]')
  await p.click('#pick-confirm')
  await other.click('#pick-confirm')
  game.ticks = 5
  await until(() => p.s.phase === 'live' && other.s.phase === 'live')
  assert(p.s.boards.every((n) => n === 3))
  await p.keyboard.press('j')
  await until(() => other.s.boards[1] === 0 && p.s.boards[1] === 0)
  assert.equal(other.s.players[1].hp, 35)
  assert.deepEqual(other.s.boards, p.s.boards)
  assert(other.s.players[0].impact.entry)
  await p.keyboard.press('2')
  await until(() => p.s.players[0].sidearm)
  // Stage a parallel line through the adjacent plank. Wait for the
  // previous recoil to settle before exercising the three damage stages.
  game.players[0].z += 1.2
  await until(() => p.s.players[0].cycle === 0)
  for (let i = 2; i >= 0; i--) {
    await p.keyboard.press('j')
    await until(() => p.s.boards[4] === i && other.s.boards[4] === i)
    await wait(380)
  }
  assert.equal(other.s.players[1].hp, 35)
  assert.equal(other.s.boards.filter((h) => h === 0).length, 2)
  console.log('Vault penetration, damage and progressive board damage matched in both browsers')
} finally {
  Game.prototype.reset = reset
  await done()
}
