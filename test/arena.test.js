import test from 'node:test'
import assert from 'node:assert/strict'
import { move, spawn, trace, boxes, radius, bodyHeight } from '../public/arena.js'
function walk(p, n, k = 1) {
  for (let j = 0; j < n; j++) move(p, k)
  return p
}
test('both spawns protected, unobstructed crosshair registers, walls and decks block', () => {
  assert(!trace({ ...spawn(0), x: 0 }, { ...spawn(1), x: 0 }).hit)
  assert(trace({ ...spawn(0), x: -7.3, z: 12 }, { ...spawn(1), x: -7.3, z: -12 }).hit)
  assert(!trace({ ...spawn(0), x: 9 }, { ...spawn(1), x: 9 }).hit)
})
test('ramps climb and descend both ways, smooth grounded motion', () => {
  for (let i of [0, 1]) {
    const p = { ...spawn(i), x: i ? -9 : 9, z: i ? -12 : 12 }
    for (let j = 0; j < 85; j++) {
      move(p, 1)
      assert(p.on)
    }
    assert.equal(p.y, 2)
    assert.equal(walk(p, 185).y, 0)
  }
})
test('small step and low crate accept a jump while high walls and deck edges reject it', () => {
  const p = { ...spawn(0), z: 10.5, x: -2.55 }
  move(p, 17)
  walk(p, 23)
  assert.equal(p.y, 0.52)
  p.x = -5.2
  p.z = 8
  p.y = 0
  move(p, 17)
  walk(p, 31)
  assert.equal(p.y, 1.06)
  assert.equal(p.on, true)
  const wall = { ...spawn(0), x: 2, z: 10.5 }
  walk(wall, 46, 17)
  assert(wall.z >= 9.775 + radius)
  assert(wall.y < 0.71)
  const q = { ...spawn(0), x: 7, z: 0 }
  move(q, 24)
  walk(q, 45, 8)
  assert(q.x <= 8 - radius)
})
test('random traversal never penetrates a solid or leaves arena', () => {
  let seed = 421
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const p = spawn(0)
  for (let i = 0; i < 2000; i++) {
    p.yaw = random() * Math.PI * 2
    walk(p, 30, random() < 0.3 ? 17 : 1)
    assert(Math.abs(p.x) <= 14 - radius && Math.abs(p.z) <= 19 - radius)
    // Cabs and pipework can clear a runner, including the top of a jump.
    for (const b of boxes)
      if (p.y < b.y + b.h - 1e-7 && p.y + bodyHeight > b.y + 1e-7)
        assert(
          Math.hypot(
            Math.max(0, Math.abs(p.x - b.x) - b.w / 2),
            Math.max(0, Math.abs(p.z - b.z) - b.d / 2),
          ) >=
            radius - 1e-7,
        )
  }
})

test('the rounded head leaves space above the shoulders, and the body starts at the neck', () => {
  const p = { ...spawn(0), x: 0, z: 6 }
  const target = { ...spawn(1), x: 0, z: 3 }
  assert.ok(trace(p, target).headshot)
  assert.equal(trace({ ...p, x: 0.22 }, target).hit, false)
  assert.equal(trace({ ...p, y: 0.23 }, target).hit, false)
  const shoulder = trace({ ...p, y: -0.2, x: 0.22 }, target)
  assert.ok(shoulder.hit && !shoulder.headshot)
  assert.equal(trace(p, null).headshot, false)
  const blocked = trace(p, { ...target, z: -3 })
  assert.equal(blocked.hit, false)
  assert.equal(blocked.headshot, false)
  assert.equal(blocked.point[2], 1.5)
})
