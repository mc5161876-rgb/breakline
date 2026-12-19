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
    assert.equal(p.y, 0)
    assert(p.on)
  }
  assert.fail('stuck at ' + p.x + ', ' + p.z + ' going to ' + x + ', ' + z)
}

const routes = {
  archive: [
    [-10.8, 13],
    [-10.8, 8],
    [-8.88, 8],
    [-8.88, 2.74],
    [-11.96, 2.74],
    [-11.96, -3],
    [-10.28, -3],
    [-10.28, -8],
    [-11.55, -8],
    [-11.55, -13],
  ],
  deposits: [
    [11.5, 13],
    [11.5, 4],
    [13.2, 4],
    [13.2, -3.65],
    [9.62, -3.65],
    [9.62, -8.7],
    [12.5, -8.7],
    [12.5, -13],
  ],
  west: [
    [-6, 13],
    [-6, -13],
  ],
  east: [
    [6, 13],
    [6, -13],
  ],
  court: [
    [-6, 13],
    [-6, 0],
    [0, 0],
    [6, 0],
    [6, -13],
  ],
}

for (const [name, path] of Object.entries(routes)) {
  test('Vault connects both spawns through ' + name + ' in either direction', () => {
    for (const seat of [0, 1]) {
      const p = spawn(seat, 'vault'),
        end = spawn(1 - seat, 'vault')
      const turns = seat ? [...path].reverse() : path
      walk(p, p.x, turns[0][1])
      for (const [x, z] of turns) walk(p, x, z)
      walk(p, end.x, turns.at(-1)[1])
      walk(p, end.x, end.z)
    }
  })
}

test('Vault has a solid ceiling, a solid safe and an open court for armor', () => {
  const p = { ...spawn(0, 'vault'), x: 0, z: 0 }
  assert.equal(trace(p, null, [0, 1, 0]).point[1], 6.4)
  assert(Math.abs(trace(p, null, [1, 0, 0]).point[0] - 7.7) < 1e-7)
  const game = new Game('vault', 3)
  game.connect(0)
  Object.assign(game.players[0], p)
  game.takeArmor()
  assert(game.players[0].armor > 0)
})

test('Vault moving practice target has clear tracking from both spawns', () => {
  for (const seat of [0, 1]) {
    const g = new Game('vault')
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
