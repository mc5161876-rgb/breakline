import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, dt, ground } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { throwUtility, advanceUtility } from '../public/utility.js'

function room(map = 'spillway') {
  return {
    phase: 'live',
    map,
    effects: [],
    players: [0, 1].map((i) => ({ ...spawn(i, map), hp: 100 })),
  }
}

function advance(g, n, damage = () => assert.fail('unexpected damage')) {
  for (let i = 0; i < n; i++) advanceUtility(g, damage)
}

test('duplicate slots travel independently, survive a snapshot, and expire on the shared clock', () => {
  const g = room()
  throwUtility(g, 0, 'smoke')
  advance(g, 12)
  throwUtility(g, 0, 'smoke')
  assert.equal(g.effects.length, 2)
  assert.ok(g.effects[0].z < g.effects[1].z)
  assert.ok(g.effects.every((e) => !e.active))
  const copy = JSON.parse(JSON.stringify(g))
  for (const game of [g, copy]) advance(game, 60)
  assert.deepEqual(copy.effects, g.effects)
  const [first, second] = g.effects
  assert.ok(first.active && second.active)
  assert.equal(first.age - second.age, 12)
  assert.equal(first.y, 0)
  advance(g, first.life - first.age)
  assert.deepEqual(g.effects, [second])
  advance(g, 12)
  assert.deepEqual(g.effects, [])
})

test('flash captures each view once and respects solid cover', () => {
  function pulse(x, z, yaw) {
    const g = room()
    Object.assign(g.players[0], { x: 0, z: 5 })
    Object.assign(g.players[1], { x, z, yaw })
    throwUtility(g, 0, 'flash')
    advance(g, 36)
    const [e] = g.effects
    assert.ok(e.active && e.z > 1.5)
    const intensity = e.exposure[1]
    g.players[1].yaw += Math.PI
    advance(g, 12)
    assert.equal(e.exposure[1], intensity)
    advance(g, 75)
    assert.deepEqual(g.effects, [])
    return intensity
  }
  assert.ok(pulse(0, 4, 0) > 0.85)
  assert.ok(pulse(0, 4, Math.PI) < 0.2)
  assert.equal(pulse(0, -2, Math.PI), 0)
  assert.equal(pulse(0, 18, 0), 0)
})

test('the market bridge and its underpass keep effects on separate levels', () => {
  const top = maps.mercato.deck.top
  for (const y of [0, top]) {
    const g = room('mercato')
    Object.assign(g.players[0], { x: 0, y, z: 0, pitch: 1.48 })
    Object.assign(g.players[1], { x: 0, y: top - y, z: 0 })
    for (const kind of ['smoke', 'flash', 'molotov']) throwUtility(g, 0, kind)
    const calls = []
    advance(g, 72, (...args) => calls.push(args))
    const [smoke, flash, fire] = g.effects
    assert.ok(fire.active && smoke.active && flash.active)
    assert.equal(smoke.y, y)
    assert.equal(fire.y, y)
    assert.equal(flash.exposure[1], 0)
    assert.ok(flash.exposure[0] > 0.8)
    assert.deepEqual(calls, [[0, 6, 0]])
  }
})

test('a wall blocks a nearby patch, and overlapping patches stop affecting a downed player', () => {
  const g = room()
  Object.assign(g.players[0], { x: 2, z: 7.85, hp: 1 })
  Object.assign(g.players[1], { x: 2, z: 10.15, pitch: -1.5, yaw: 0, hp: 1 })
  for (let i = 0; i < 2; i++) throwUtility(g, 1, 'molotov')
  const victims = []
  function damage(seat, amount, owner) {
    assert.equal(owner, 1)
    victims.push(seat)
    g.players[seat].hp = Math.max(0, g.players[seat].hp - amount)
  }
  advance(g, 45, damage)
  // Without the wall at z=9 both players would be in the patch.
  assert.ok(g.effects[0].z - g.players[0].z < g.effects[0].radius)
  assert.deepEqual(victims, [1])
  g.players[0].z = 10.1
  advance(g, 60, damage)
  assert.deepEqual(victims, [1, 0])
  advance(g, 300, damage)
  assert.deepEqual(g.effects, [])
})

test('practice affects only the living dummy, mirrored on each map', () => {
  for (const map of Object.keys(maps))
    for (const seat of [0, 1]) {
      const g = room(map)
      g.phase = 'warmup'
      const p = g.players[seat]
      const target = { x: p.x, y: 0, z: (seat ? -1 : 1) * maps[map].dummyZ, hp: 100 }
      g.practice = { target, respawn: 0 }
      throwUtility(g, seat, 'molotov')
      const calls = []
      advance(g, 80, (...args) => calls.push(args))
      assert.deepEqual(calls, [
        ['dummy', 6, seat],
        ['dummy', 6, seat],
      ])
      g.practice.respawn = 20
      advance(g, 20)
      g.practice.respawn = 0
      target.hp = 0
      advance(g, 20)
    }
})

test('arcs land on sloped terrain and stay in bounds even above the walls', () => {
  const g = room()
  Object.assign(g.players[0], { x: 10, z: 10, pitch: -1.5 })
  throwUtility(g, 0, 'smoke')
  advance(g, 40)
  const [e] = g.effects
  assert.ok(e.active && e.y > 0)
  assert.ok(Math.abs(e.y - ground(e.x, e.z)) < 1e-6)
  for (const map of Object.keys(maps)) {
    const h = room(map)
    for (const pitch of [-1.5, 0, 0.8, 1.5])
      for (let i = 0; i < 16; i++) {
        Object.assign(h.players[0], { pitch, yaw: (i * Math.PI) / 8 })
        throwUtility(h, 0, 'smoke')
      }
    advance(h, Math.ceil(3 / dt))
    for (const item of h.effects) {
      assert.ok(item.active && item.y >= (maps[map].sea?.level ?? 0) - 1e-6, map + ' at ' + item.y)
      assert.ok(Math.abs(item.x) <= maps[map].width / 2 && Math.abs(item.z) <= maps[map].depth / 2)
    }
  }
})
