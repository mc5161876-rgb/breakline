import test from 'node:test'
import assert from 'node:assert/strict'
import { move, spawn, trace } from '../public/arena.js'
import { Game } from '../game.js'

function walk(p, x, z) {
  for (let i = 0; i < 480; i++) {
    if (Math.hypot(x - p.x, z - p.z) < 0.06) {
      // Stop at the turn before changing direction in the narrow aisles.
      for (let j = 0; j < 12; j++) move(p, 0)
      return
    }
    p.yaw = Math.atan2(p.x - x, p.z - z)
    move(p, 1)
    assert.ok(p.y >= 0 && p.y <= 1.75)
    assert(p.on)
  }
  assert.fail('stuck at ' + p.x + ', ' + p.z + ' going to ' + x + ', ' + z)
}

const routes = {
  ballroom: [
    [4.5, 10],
    [4.5, 2.25],
    [0, 2.25],
    [0, -2.25],
    [-4.5, -2.25],
    [-4.5, -10],
  ],
  gallery: [
    [8.2, 10],
    [8.2, 0],
    [8.2, -10],
  ],
  library: [
    [-8.2, 10],
    [-8.2, 0],
    [-8.2, -10],
  ],
  passage: [
    [10.35, 10],
    [10.35, 4.1],
    [10.93, 2.75],
    [10.93, -2.75],
    [11.2, -4.5],
    [11.2, -10],
  ],
}

for (const [name, path] of Object.entries(routes)) {
  test('Hollow connects both spawns through ' + name + ' in either direction', () => {
    for (const seat of [0, 1]) {
      const p = spawn(seat, 'hollow'),
        end = spawn(1 - seat, 'hollow')
      const turns = seat ? [...path].reverse() : path
      walk(p, p.x, turns[0][1])
      for (const [x, z] of turns) {
        walk(p, x, z)
        if (!z) assert.equal(p.y, 1.75)
      }
      walk(p, end.x, turns.at(-1)[1])
      walk(p, end.x, end.z)
    }
  })
}

test('Hollow has a solid ceiling, solid pillars and an open court for armor', () => {
  const p = { ...spawn(0, 'hollow'), x: 0, z: 0 }
  assert.equal(trace(p, null, [0, 1, 0]).point[1], 7.2)
  assert(Math.abs(trace(p, null, [1, 0, 0]).point[0] - 6.1) < 1e-7)
  const game = new Game('hollow', 3)
  game.connect(0)
  Object.assign(game.players[0], p)
  game.takeArmor()
  assert(game.players[0].armor > 0)
})

test('Hollow moving practice target has clear tracking from both spawns', () => {
  for (const seat of [0, 1]) {
    const g = new Game('hollow')
    g.connect(seat)
    g.input(seat, { type: 'practice', mode: 'moving', epoch: g.epoch })
    const p = g.players[seat]
    for (let i = 0; i < 240; i++) {
      g.tick()
      const q = g.practice.target
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz)
      assert(trace(p, q, [dx / d, 0, dz / d]).hit)
      const check = { ...q, vx: 0 }
      move(check, 0)
      assert.equal(check.y, 0)
    }
  }
})
