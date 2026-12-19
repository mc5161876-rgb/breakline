import { setup } from './browser.js'
import { Game } from '../game.js'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import assert from 'node:assert/strict'

// Test the first and last players in Chrome. Intermediate seats use
// protocol peers. Stage pickups and a knockout on the server. Verify
// that the guest can move through real keyboard input after respawn.
const size = Number(process.argv[2] ?? 1)
assert([1, 2, 3, 4].includes(size))
const count = 2 * size
const { url, tab, done } = await setup({ friends: true })
const peers = []
const original = Game.prototype.tick
let game
Game.prototype.tick = function () {
  if (this.teamSize === size) game = this
  return original.call(this)
}
const wait = async (condition) => {
  const end = Date.now() + 25000
  while (!condition()) {
    assert(Date.now() < end, String(condition))
    await new Promise((r) => setTimeout(r, 35))
  }
}
async function browser(link) {
  const p = await tab(1100, 720)
  p.setDefaultTimeout(20000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') p.roomState = m
      if (m.type === 'welcome') p.seat = m.i
    }),
  )
  await p.goto(link)
  await p.waitForSelector('#menu:visible')
  return p
}
try {
  const map = 'flare'
  const host = await browser(url + (size === 1 ? '?map=flare' : '?host-room'))
  if (size === 1) {
    assert.equal(await host.getAttribute('#flag-mode', 'aria-pressed'), 'false')
    await host.click('#flag-mode')
    assert(await host.isHidden('#practice'))
    await host.click('[data-map="noel"]')
    assert(await host.isHidden('#flag-mode'))
    await host.click('[data-map="flare"]')
    assert.equal(await host.getAttribute('#flag-mode', 'aria-pressed'), 'false')
    await host.click('#flag-mode')
    await host.click('#action')
  } else {
    await host.click('[data-map=flare]')
    await wait(() => host.roomState?.map === map)
    await host.click('#flag-mode')
    await wait(() => host.roomState.mode === 'flag')
    await host.click('[data-size="' + size + '"]')
  }
  await wait(() => host.roomState?.teamSize === size && host.roomState?.mode === 'flag')
  assert.equal(host.roomState.armorSpot, null)
  const invite = await host.inputValue('#link')
  const id = new URL(invite).hash.slice(1)
  assert(id)
  for (let i = 1; i < count - 1; i++) {
    const ws = new WebSocket(new URL('play', url).href.replace('http:', 'ws:'))
    peers.push(ws)
    await once(ws, 'open')
    ws.send(JSON.stringify({ type: 'join', id }))
    await wait(() => game.online[i])
  }
  const guest = await browser(invite)
  await wait(() => guest.roomState?.phase === 'ready' && host.roomState.phase === 'ready')
  assert.equal(guest.seat, count - 1)
  assert.equal(guest.roomState.map, map)
  assert.equal(guest.roomState.players.length, count)
  for (const p of [host, guest]) {
    assert(await p.isHidden('#team-size'))
    await p.check('#free-cursor')
    await p.click('#action')
  }
  for (const ws of peers) ws.send(JSON.stringify({ type: 'ready', epoch: game.epoch }))
  for (const p of [host, guest]) {
    await p.waitForSelector('#round-picker:visible')
    await p.keyboard.press('Enter')
  }
  await wait(() => guest.roomState.phase === 'live' && host.roomState.phase === 'live')
  await guest.keyboard.press('Space')
  await wait(() => host.roomState.players[count - 1].y > 0.1)
  console.log('Verified', size + 'v' + size, map, 'final seat and replicated jump')

  assert.equal(guest.roomState.mode, 'flag')
  assert(await guest.isHidden('#flag-mode'))
  const seat = count - 1
  const target = game.players[seat]
  Object.assign(target, { x: 0, y: 5.55, z: 0, vy: 0, on: true })
  await wait(() => host.roomState.flag?.carrier === seat)
  await guest.waitForFunction(() =>
    document.getElementById('flag-status').textContent.includes('Return to B'),
  )
  game.damage(seat, 100)
  await wait(() => host.roomState.flag?.carrier === null && host.roomState.flag.returnTicks > 0)
  await guest.waitForFunction(() =>
    document.getElementById('flag-status').textContent.includes('Respawn in'),
  )
  await wait(() => guest.roomState.players[seat].life === 1)
  await guest.keyboard.down('w')
  await wait(() => host.roomState.players[seat].z > -18)
  await guest.keyboard.up('w')
  assert.deepEqual(game.scores, [0, 0])
  Object.assign(game.players[0], { x: 0, y: 5.55, z: 0, vy: 0, on: true })
  await wait(() => guest.roomState.flag?.carrier === 0)
  Object.assign(game.players[0], { x: -0.55, y: 0, z: 19, vy: 0, on: true })
  await wait(() => guest.roomState.scores[0] === 1 && host.roomState.phase === 'result')
  assert.equal(host.roomState.winner, 0)
  await wait(() => guest.roomState.phase === 'countdown')
  assert.equal(guest.roomState.flag.carrier, null)
  assert.equal(guest.roomState.flag.y, 5.55)
  console.log('Verified flag selection, drop, respawn movement, capture and round reset')
} finally {
  Game.prototype.tick = original
  for (const ws of peers) ws.close()
  await done()
}
