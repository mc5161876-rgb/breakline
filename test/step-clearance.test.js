import assert from 'node:assert/strict'
import test from 'node:test'
import { ground, move, spawn } from '../public/arena.js'

// At a seam the old head position can fit while the next tread would put
// the player through the underside of the slab. Use ordinary walking input
// from rest, with the same starting height as the actual deck or hillside.
function walk(map, x, z, yaw, ticks) {
  const p = { ...spawn(0, map), x, z, yaw, y: ground(x, z, 0, map) }
  for (let i = 0; i < ticks; i++) {
    const previous = p.y
    move(p, 1)
    assert.ok(p.y - previous <= 0.26001, map + ' unexpected rise ' + (p.y - previous))
  }
  return p
}

test('the edge of the Customs stair blocks an obstructed rise but leaves the flight usable', () => {
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? 0 : Math.PI
    const wall = walk('breakwater', -13.012 * side, 21.8 * side, yaw, 55)
    assert.ok(wall.y > 0.8 && wall.y < 1)
    assert.ok(wall.z * side > 20.65)
    const clear = walk('breakwater', -13.1 * side, 21.8 * side, yaw, 55)
    assert.equal(clear.y, 3.1)
    assert.ok(clear.z * side < 17)
  }
})

test('rising terrain beneath the Ridgeline stairs cannot lift a player through the treads', () => {
  const wall = walk('ridgeline', 16.6, 2, Math.PI / 2, 32)
  assert.ok(wall.x > 16.2 && wall.x < 16.4)
  assert.ok(wall.y >= 5 && wall.y < 5.07)
  assert.equal(wall.y, ground(wall.x, wall.z, 0, wall.map))
})
