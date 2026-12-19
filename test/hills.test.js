import assert from 'node:assert/strict'
import test from 'node:test'
import { eye, ground, move, spawn, trace } from '../public/arena.js'
import { floorBelow } from '../public/utility.js'
import { ridgeHeight, ridgeTrace } from '../public/ridgeline.js'
import { maps, armorSpots } from '../public/maps.js'

const id = 'ridgeline'
const at = (x, z) => ({ ...spawn(0, id), x, z, y: ground(x, z, 0, id) })
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' differs from ' + expected)
function run(p, axis, goal, speed) {
  const sign = Math.sign(goal - p[axis])
  p.yaw = axis === 'x' ? (-Math.PI / 2) * sign : sign > 0 ? Math.PI : 0
  for (let n = 0; n < 1000 && sign * (goal - p[axis]) > 0.08; n++) {
    move(p, 1, speed)
    assert.ok(p.on, 'lost footing at ' + p.x + ', ' + p.z)
    close(p.y, ridgeHeight(p.x, p.z))
  }
  assert.ok(Math.abs(goal - p[axis]) < 0.2, 'stuck at ' + p.x + ', ' + p.z + ' trying ' + goal)
}

test('Ridgeline has two different runnable summits and an open armor saddle', () => {
  const { spawnZ, dummyZ, spawnX } = maps[id]
  for (const side of [-1, 1]) {
    const p = at(-side * spawnX, side * spawnZ)
    const dummy = at(p.x, side * dummyZ)
    assert.equal(p.y, 0)
    assert.equal(dummy.y, 0)
    assert.ok(trace(p, dummy, [0, 0, -side]).hit)
  }
  const pickup = at(0, 0)
  const { x, y, z } = armorSpots[id]
  assert.deepEqual([pickup.x, pickup.y, pickup.z], [x, y, z])
  for (const speed of [2.52, 5.6, 8]) {
    const west = at(-16.4, -22.5)
    run(west, 'z', -3, speed)
    close(west.y, 8.4)
    run(west, 'z', -22.5, speed)
    close(west.y, 0)
    const east = at(14, -22.5)
    run(east, 'z', 5, speed)
    close(east.y, 5.6)
    run(east, 'z', -22.5, speed)
    close(east.y, 0)
  }
})

test('terrain contact, shots and grenades use the same angled triangles', () => {
  for (const [x, z] of [
    [-16.5, -11.1],
    [12.1, 11.4],
    [12.6, 11.7],
    [13.999, 10.001],
    [7, -1],
    [0, 0],
  ]) {
    const h = ridgeHeight(x, z)
    close(trace(at(x, z), null, [0, -1, 0]).distance, eye)
    close(floorBelow(id, x, h + 1.3, z), h)
    close(ridgeTrace([x, h + 5, z], [0, -1, 0], 100), 5)
  }
  // Test rays across seams and along each of the two diagonal directions.
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
    [-1, 1],
    [1, 1],
    [-0.4, -1],
    [1, 0.4],
  ]) {
    const d = Math.hypot(dx, dz)
    const distance = ridgeTrace([0, 8, 0], [dx / d, -0.4, dz / d], 60)
    assert(distance > 0 && distance <= 20.0001)
    close(ridgeHeight((distance * dx) / d, (distance * dz) / d), 8 - 0.4 * distance)
  }
  const west = at(-15, -2)
  assert.ok(trace({ ...west, x: -24, y: 0 }, null, [1, 0, 0]).distance < 8)
  const start = at(-6, -2)
  const shot = trace(start, null, [-1, 0, 0])
  assert(shot.distance < 6)
  close(shot.point[1], ridgeHeight(shot.point[0], shot.point[2]))
})
