import assert from 'node:assert/strict'
import test from 'node:test'
import { ground, move, spawn, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { walkTo } from './route-controls.js'

// Aim at one column from floor level. Its intact neighbour continues to
// stop rounds, even when a player slips through the newly opened half.
function openColumn(p, dx) {
  const { boards } = maps[p.map]
  const health = boards.map(() => 3)
  const aim = () => trace(p, null, [dx, 0, 0], health)
  const closed = aim()
  const slat = boards[closed.board]
  assert.ok(slat)
  for (const [i, b] of boards.entries()) {
    if (b.x === slat.x && b.z === slat.z) health[i] = 0
  }
  assert.equal(health.filter((x) => x === 0).length, 3)
  assert.ok(aim().distance > closed.distance + 0.35)
  const other = boards.findIndex(
    (b) => b.x === slat.x && b.y === slat.y && Math.abs(Math.abs(b.z - slat.z) - slat.d) < 0.001,
  )
  assert.ok(other >= 0)
  const adjacent = trace({ ...p, z: boards[other].z }, null, [dx, 0, 0], health)
  assert.equal(adjacent.board, other)
  return health
}

test('Hollow library doors meet the slope in either direction through a single shutter column', () => {
  for (const s of [-1, 1])
    for (const z of [5.525, 6.835])
      for (const speed of [2.52, 5.6, 8]) {
        const p = { ...spawn(0, 'hollow'), x: 4.57 * s, z: z * s }
        const health = openColumn(p, s)
        for (const dir of [1, -1]) {
          p.yaw = (-s * dir * Math.PI) / 2
          for (let n = 0; n < 140 && dir * (p.x * s - 6.48) < 1.44; n++) {
            move(p, 1, speed, health)
            assert.ok(p.on)
          }
          assert.ok(dir * (p.x * s - 6.48) >= 1.44)
          assert.equal(p.y, ground(p.x, p.z, 0, 'hollow'))
          for (let n = 0; n < 14; n++) move(p, 0, speed, health)
        }
      }
})

test('The Blackout cold store has a service entrance and a separate sightline over its counter', () => {
  for (const z of [9.455, 10.645]) {
    const p = { ...spawn(0, 'blackout'), x: 6.84, z }
    const health = openColumn(p, 1)
    walkTo(p, 11.11, z, 0, health)
    walkTo(p, 6.84, z, 0, health)
  }
  const p = { ...spawn(1, 'blackout'), x: 6.84, z: -9.075, yaw: -Math.PI / 2 }
  const health = openColumn(p, 1)
  for (let n = 0; n < 55; n++) move(p, 1, 5.6, health)
  assert.ok(p.x < 8.64 && p.x > 8.21 && p.y === 0)
})

test('Both Noël shop doors lead behind the counter and the shutter protects the square', () => {
  for (const s of [-1, 1]) {
    const p = { ...spawn(0, 'noel'), x: s > 0 ? -5.37 : -4.78, z: 2.5 * s }
    walkTo(p, p.x, s * 0.822, 0)
    walkTo(p, -4.94, 0.54 * s, 0)
    const health = openColumn(p, 1)
    const q = trace(p, null, [1, 0, 0], health)
    assert.ok(q.point[0] > 3)
    walkTo(p, -4.94, -0.811 * s, 0, health)
    walkTo(p, s > 0 ? -4.87 : -5.28, -2.51 * s, 0, health)
  }
})
