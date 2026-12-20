import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { trace } from '../public/arena.js'
import { crouchBit, crouchTicks, eyeHeight } from '../public/stance.js'
import { headCenter } from '../public/pose.js'
import { maps } from '../public/maps.js'
import { coverHeight } from '../public/structures.js'

// Each pair looks across the fixture from the opposite lane. Use the
// existing walkable floor on either side, including the rig's transfer deck.
const positions = {
  vault: [
    [-3, -8, -1.5, -2],
    [3, 8, 1.5, 2],
  ],
  blackout: [
    [-3, -0.5, -1.5, 5.5],
    [2.5, 1, 1, -5],
  ],
  breakwater: [
    [-11.5, 10, -10.5, 15],
    [11.5, -10, 10.5, -15],
  ],
  solstice: [
    [-8.46, 1.35, -8.46, 5.88],
    [8.46, -1.35, 8.46, -5.88],
    [-1.78, 5.05, -1.78, 9.65],
    [1.78, -5.05, 1.78, -9.65],
  ],
  oilrig: [
    [4.5, 3.5, 3, 9.5],
    [-4.5, -3.5, -3, -9.5],
  ],
  flare: [
    [-21.5, -16.5, -20, -10.5],
    [21.5, 16.5, 20, 10.5],
  ],
}

function sight(g, p, q, y = 0) {
  const head = headCenter(q)
  const direction = [head.x - p.x, head.y + y - p.y - eyeHeight(p), head.z - p.z]
  const length = Math.hypot(...direction)
  return trace(
    p,
    q,
    direction.map((v) => v / length),
    g.boards,
  )
}

function hold(g, p, k) {
  for (let i = 0; i < crouchTicks; i++) {
    g.input(p.seat, {
      type: 'move',
      epoch: g.epoch,
      seq: p.seq + 1,
      yaw: p.yaw,
      pitch: 0,
      k,
    })
    g.tick()
  }
}

for (const [map, lanes] of Object.entries(positions)) {
  test(map + ' · both reinforced counters protect a crouch and allow a standing peek', () => {
    const game = new Game(map)
    for (const p of game.players) game.connect(p.seat)
    for (const p of game.players) game.input(p.seat, { type: 'ready' })
    while (game.phase === 'countdown') game.tick()
    assert.equal(game.phase, 'live')
    const [a, b] = game.players
    const y = map === 'oilrig' ? 3.91 : (maps[map].lowerDeck ?? 0)
    for (const [x, z, u, v] of lanes) {
      Object.assign(a, { x, y, z, yaw: Math.atan2(x - u, z - v) })
      Object.assign(b, { x: u, y, z: v, yaw: a.yaw + Math.PI })
      assert(sight(game, a, b).headshot)
      assert(sight(game, b, a).headshot)

      hold(game, b, crouchBit)
      assert(b.on && b.crouch === 1)
      assert.equal(b.y, y)
      const crown = sight(game, a, b, 0.12)
      assert(!crown.hit)
      assert(!sight(game, a, b).hit)
      assert(!sight(game, b, a).hit)
      const [ix, iy, iz] = crown.point
      assert(
        maps[map].boxes.some(
          (c) =>
            Math.abs(c.h - coverHeight) < 0.001 &&
            c.y === y &&
            Math.abs(ix - c.x) <= c.w / 2 + 0.001 &&
            Math.abs(iz - c.z) <= c.d / 2 + 0.001 &&
            iy <= y + c.h + 0.001,
        ),
        'the crown must be behind the actual reinforced fixture',
      )

      hold(game, b, 0)
      assert.equal(b.crouch, 0)
      assert(sight(game, a, b).headshot)
      assert(sight(game, b, a).headshot)
    }
  })
}
