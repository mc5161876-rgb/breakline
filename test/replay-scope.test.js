import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { dt } from '../public/arena.js'
import { magnification, scopeView } from '../public/focus.js'
import { replayZoom } from '../public/replay-focus.js'

function start(g) {
  for (const i of g.players.keys()) g.input(i, { type: 'ready', epoch: g.epoch })
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'live')
}
function duel(style) {
  const g = new Game('spillway', 1, 'elimination', 1)
  g.next.grenades = true
  for (const i of g.players.keys()) g.connect(i)
  g.input(0, { type: 'appearance', style })
  start(g)
  Object.assign(g.players[0], { x: -3.45, z: 7, yaw: 0, pitch: 0 })
  Object.assign(g.players[1], { x: -3.45, z: -7, yaw: Math.PI, pitch: 0 })
  const move = (command) => {
    g.input(0, {
      type: 'move',
      epoch: g.epoch,
      seq: g.players[0].seq + 1,
      k: 0,
      yaw: 0,
      pitch: 0,
      scoped: true,
      ...command,
    })
    g.tick()
    return g.state().players[0]
  }
  return { g, move }
}
const absent = (p) => assert(!Object.hasOwn(p, 'scoped'))

test('only fully focused, wielded sniper rifles carry the optional replay flag', () => {
  for (const style of ['Delta', 'Spas', 'Ember']) absent(duel(style).move({}))
  for (const style of ['Quarry', 'Ridge']) {
    const { g, move } = duel(style)
    const focused = move({})
    assert.equal(focused.scoped, true)
    const { scoped, ...plain } = focused
    assert.equal(JSON.stringify(focused).length - JSON.stringify(plain).length, 14)
    g.tick()
    assert.equal(g.state().players[0].scoped, true)
    for (const m of [
      { scoped: false },
      { scoped: 1 },
      { knife: true },
      { sidearm: true },
      { utilitySlot: 0 },
    ]) {
      absent(move(m))
      assert.equal(move({}).scoped, true)
    }
    g.players[0].ammo--
    absent(move({ reload: true }))
    absent(move({}))
    absent(duel(style).move({ throwSlot: 0 }))
    const dancer = duel(style)
    assert(dancer.move({}).scoped)
    absent(dancer.move({ emote: 'griddy', scoped: false }))
  }
})

test('last-tick sniper focus records the scoring shot even when the last round starts a reload', () => {
  for (const style of ['Quarry', 'Ridge']) {
    const { g, move } = duel(style)
    g.players[0].ammo = 1
    const self = move({ fire: true })
    assert.equal(g.phase, 'match')
    assert.equal(self.scoped, true)
    assert.equal(self.shot, 1)
    assert(self.impact.headshot && self.reload > 0 && self.recoil > 0)
    g.tick()
    assert.equal(g.state().players[0].scoped, true)
    start(g)
    absent(g.state().players[0])
  }
})

function frames() {
  return Array.from({ length: 14 }, (_, i) => {
    const tick = 2 * i
    const focused = tick >= 10 && tick <= 16
    return {
      tick,
      appearance: [{ style: 'Ridge' }, { style: 'Quarry' }],
      players: [focused ? { scoped: true } : {}, {}],
      shots: [tick >= 10 ? 9 : -Infinity, -Infinity],
    }
  })
}
function at(history, tick, seat = 0) {
  return replayZoom(
    history,
    history.findLastIndex((frame) => frame.tick <= tick),
    tick,
    seat,
  )
}

test('a flick is fully up on the inter-snapshot shot, and seeks reproduce live easing in both directions', () => {
  const h = frames()
  const view = scopeView()
  view.toggle()
  let previous = 0
  for (const t of [1.5, 3.25, 5.25, 7.875, 9, 12, 16, 18, 19, 21.25, 22, 24]) {
    if (previous === 16) view.close()
    view.step((t - Math.max(1.5, previous)) * dt)
    assert(Math.abs(at(h, t) - view.zoom) < 1e-9)
    assert.equal(at(h, t, 1), 1)
    previous = t
  }
  for (const t of [9, 16, 11.4, 9]) assert.equal(at(h, t), magnification)
  assert.equal(at(h.slice(6), 12), magnification)
  assert.equal(at(h.slice(0, 6), 10), magnification)
})

test('an inter-report shot stays fully magnified through a fast release', () => {
  const h = frames()
  for (const frame of h) {
    frame.shots[0] = frame.tick > 16 ? 17 : -Infinity
    if (frame.tick > 16) frame.players[0].lastStyle = 'Ridge'
  }
  assert.equal(at(h, 17), magnification)
  assert.equal(at(h, 20), 2)
  assert.equal(at(h, 23), 1)
  assert.equal(at(h, 17), magnification)
})

test('equipment changes interrupt partial focus and older clips never guess a zoom', () => {
  for (const change of [
    { knife: true },
    { sidearm: true },
    { utility: 'smoke' },
    { throwRecovery: 1 },
    { emote: 'griddy' },
    { reload: 1 },
  ]) {
    const h = frames()
    Object.assign(h[4].players[0], change)
    assert.equal(at(h, 6), 1)
    assert.equal(at(h, 8), 1)
    assert.equal(at(h, 10), magnification)
  }
  const h = frames()
  for (const frame of h) delete frame.players[0].scoped
  for (const t of [0, 7.5, 9, 10, 12, 16, 18]) assert.equal(at(h, t), 1)
})
