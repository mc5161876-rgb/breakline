import { setup } from './browser.js'
import { Game } from '../game.js'
import { crouchBit } from '../public/stance.js'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import assert from 'node:assert/strict'

// A real host and the last guest in Chrome. Fill intervening seats with
// protocol peers to keep the test usable on a small machine. Stage the
// elimination only after a real countdown and a replicated jump.
const size = Number(process.argv[2] ?? 4)
assert([2, 3, 4].includes(size))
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
async function browser(link, touch = false) {
  const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1100, 720)
  p.setDefaultTimeout(20000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') {
        p.roomState = m
        // A burst of snapshots can contain the entire arc between polls.
        if (m.phase === 'live' && m.players[count - 1]?.y > 0.1) p.jumpSeen = true
      }
      if (m.type === 'welcome') p.seat = m.i
    }),
  )
  await p.goto(link)
  await p.waitForSelector('#menu:visible')
  return p
}
try {
  const host = await browser(url + '?host-room', true)
  await host.click('[data-size="' + size + '"]')
  await wait(() => host.roomState?.teamSize === size)
  const map = process.argv[3] || 'canopy'
  await host.click('[data-map="' + map + '"]')
  await wait(() => host.roomState.map === map)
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
    if (p === guest) await p.check('#free-cursor')
    await p.click('#action')
  }
  for (const ws of peers) ws.send(JSON.stringify({ type: 'ready', epoch: game.epoch }))
  for (const p of [host, guest]) {
    await p.waitForSelector('#round-picker:visible')
    await p.keyboard.press('Enter')
  }
  await wait(() => guest.roomState.phase === 'live' && host.roomState.phase === 'live')
  // Playwright sees the socket before the renderer consumes the packet.
  // Wait for the live clock before tapping jump, which cannot be buffered.
  await guest
    .locator('#hud #time')
    .getByText(/^\d+:\d{2}$/)
    .waitFor()
  host.jumpSeen = false
  await guest.keyboard.press('Space')
  await wait(() => host.jumpSeen)
  console.log('Verified', size + 'v' + size, map, 'final seat and replicated jump')
  assert.equal(await guest.textContent('#round'), 'Bravo ' + size)
  await guest.keyboard.press('6')
  await guest.waitForSelector('#world[data-look=Karambit]')
  await guest.keyboard.press('e')
  await host.tap('#touch-crouch')
  await wait(
    () => host.roomState.players.at(-1).crouch === 1 && guest.roomState.players[0].crouch === 1,
  )
  const victim = game.players.at(-1)
  victim.hp = 0
  victim.fatal = { owner: 0, weapon: 'Delta', zone: 'head', distance: 19 }
  await guest.waitForFunction(() =>
    document.getElementById('spectating').textContent.includes('Bravo 1'),
  )
  assert.equal(game.phase, 'live')
  assert.equal(await guest.isVisible('#spectating'), true)
  assert.equal(await guest.isVisible('#aim'), false)
  assert(await guest.isHidden('#look'))
  // The spectated teammate controls the displayed stance. The dead player
  // can neither change it nor carry their old stance into the next round.
  const stance = (seat, k) =>
    peers[seat - 1].send(
      JSON.stringify({
        type: 'move',
        epoch: game.epoch,
        seq: game.players[seat].seq + 1,
        k,
        yaw: game.players[seat].yaw,
        pitch: 0,
      }),
    )
  stance(1, crouchBit)
  await guest.locator('#spectating').filter({ hasText: 'Crouched' }).waitFor()
  await guest.keyboard.press('e')
  stance(1, 0)
  await guest.waitForFunction(
    () => !document.getElementById('spectating').textContent.includes('Crouched'),
  )
  await guest.keyboard.press('1')
  await guest.mouse.wheel(0, 110)
  await guest.keyboard.press('Escape')
  await guest.click('#action')
  await guest.waitForSelector('#spectating:visible')
  assert.equal(await guest.getAttribute('#world', 'data-look'), 'Karambit')

  // Menu stays usable on the other team, including after rotation.
  game.players[0].hp = 0
  game.players[0].fatal = { owner: 1, weapon: 'Delta', zone: 'head', distance: 19 }
  await host.locator('#spectating').filter({ hasText: 'Alpha 2' }).waitFor()
  stance(2, crouchBit)
  await host.locator('#spectating').filter({ hasText: 'Crouched' }).waitFor()
  for (const [width, height] of [
    [390, 844],
    [568, 320],
  ]) {
    await host.setViewportSize({ width, height })
    assert.deepEqual(
      await host
        .locator('#touch-controls [data-pad]:visible')
        .evaluateAll((buttons) => buttons.map((button) => button.id)),
      ['touch-menu'],
    )
    await host.tap('#touch-menu')
    await host.waitForSelector('#menu:visible')
    assert.match(await host.innerText('#action'), /watch team/i)
    await host.tap('#action')
    await host.waitForSelector('#spectating:visible')
  }
  for (const p of game.players) if (p.seat % 2) p.hp = 0
  await wait(() => guest.roomState.phase === 'result')
  assert.deepEqual(guest.roomState.scores, [1, 0])
  await host.waitForSelector('#hud[data-final]:not([data-lost])')
  await guest.waitForSelector('#hud[data-final][data-lost]')
  assert.equal(await host.textContent('#outcome'), 'Alpha wins')
  await wait(() => guest.roomState.phase === 'countdown')
  await guest.waitForSelector('#round-picker:visible')
  assert(guest.roomState.players.every((p) => p.hp === 100))
  assert(await guest.isHidden('#spectating'))
  await host.tap('#pick-confirm')
  await guest.keyboard.press('Enter')
  await host.waitForSelector('#touch-fire:visible')
  await guest.waitForSelector('#look:visible')
  assert(await host.isHidden('#spectating'))
  assert.equal(await guest.getAttribute('#world', 'data-look'), 'Delta')
  // Two eliminated players on teams with equal health see a neutral draw.
  await wait(() => host.roomState.phase === 'live' && guest.roomState.phase === 'live')
  await host.waitForSelector('#touch-crouch[aria-pressed=false]')
  await guest.locator('#look').filter({ hasText: 'E Crouch' }).waitFor()
  assert(!game.players[0].crouchHeld && !game.players.at(-1).crouchHeld)
  game.players[0].hp = game.players.at(-1).hp = 0
  game.ticks = 1
  for (const p of [host, guest]) {
    await p.waitForSelector('#hud[data-final]:not([data-lost])')
    assert.equal(await p.textContent('#outcome'), 'Draw')
  }
  console.log('Verified team-only spectating, team score and respawn')
} finally {
  Game.prototype.tick = original
  for (const ws of peers) ws.close()
  await done()
}
