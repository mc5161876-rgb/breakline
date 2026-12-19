import test from 'node:test'
import assert from 'node:assert/strict'
import { move, spawn, trace } from '../public/arena.js'
import { Game } from '../game.js'

function walk(p, x, z) {
  for (let i = 0; i < 700; i++) {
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
  cranes: [
    [4.82, 24.25],
    [4.82, 5.1],
    [0, 5.1],
    [0, -5.1],
    [-4.82, -5.1],
    [-4.82, -24.25],
  ],
}

for (const [name, path] of Object.entries(routes)) {
  test('Freighter connects both spawns through ' + name + ' in either direction', () => {
    for (const seat of [0, 1]) {
      const p = spawn(seat, 'freighter'),
        end = spawn(1 - seat, 'freighter')
      const turns = seat ? [...path].reverse() : path
      walk(p, p.x, turns[0][1])
      for (const [x, z] of turns) walk(p, x, z)
      walk(p, end.x, turns.at(-1)[1])
      walk(p, end.x, end.z)
    }
  })
}

test('Freighter has a protected spawn and accessible armor', () => {
  const p = { ...spawn(0, 'freighter'), x: 0, z: 0 }
  assert(Math.abs(trace(p, null, [0, 0, 1]).point[2] - 13.01) < 1e-7)
  const game = new Game('freighter', 3)
  game.connect(0)
  Object.assign(game.players[0], p)
  game.takeArmor()
  assert(game.players[0].armor > 0)
})

test('Freighter moving practice target has clear tracking from both spawns', () => {
  for (const seat of [0, 1]) {
    const g = new Game('freighter')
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
