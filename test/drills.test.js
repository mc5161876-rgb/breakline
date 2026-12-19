import test from 'node:test'
import assert from 'node:assert/strict'
import { eye, direction } from '../public/arena.js'
import { fov } from '../public/views.js'
import { Drill } from '../public/drills.js'

const aim = (t) => [t.x, t.y - eye, t.z]
const misses = [0, 0, 1]
function random() {
  let seed = 173
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

function visible(targets, aspect) {
  const slope = Math.tan((Math.PI * fov) / 360)
  for (const [i, t] of targets.entries()) {
    const [x, y, z] = aim(t)
    // Check distances to both pairs of frustum planes, not just the centers.
    assert(Math.abs(x) + t.r * Math.hypot(1, slope * aspect) < -z * slope * aspect)
    assert(Math.abs(y) + t.r * Math.hypot(1, slope) < -z * slope)
    assert(t.x >= -5.5 && t.x <= 5.5 && t.y >= 0.45 && t.y <= 5.7)
    const d = Math.hypot(x, y, z)
    for (const other of targets.slice(i + 1)) {
      const [a, b, c] = aim(other)
      const e = Math.hypot(a, b, c)
      const angle = Math.acos((a * x + b * y + c * z) / (d * e))
      assert(angle > Math.asin(t.r / d) + Math.asin(other.r / e))
    }
  }
}

test('all aim drills keep silhouettes separate and entirely visible, even with repeated random values', () => {
  for (const mode of ['flick', 'micro', 'switch', 'track']) {
    for (const difficulty of ['easy', 'normal', 'hard']) {
      for (const aspect of [0.32, 9 / 16, 16 / 9]) {
        for (const rng of [random(), () => 0.5]) {
          const d = new Drill(mode, difficulty, aspect, rng)
          for (let i = 0; i < 150; i++) {
            visible(d.targets, aspect)
            const t = d.targets[i % d.targets.length]
            if (mode !== 'track') {
              assert(d.fire(aim(t)))
              if (t.hp === 0) visible([...d.targets, t], aspect)
            }
            d.step(0.2, aim(t), true)
          }
          assert(d.done)
        }
      }
    }
  }
})

test('flick and micro use the camera ray and count exactly one hit per pop', () => {
  for (const mode of ['flick', 'micro']) {
    const d = new Drill(mode, 'normal', 16 / 9, random())
    const t = d.targets[0]
    const ray = direction({
      yaw: Math.atan2(-t.x, -t.z),
      pitch: Math.atan2(t.y - eye, Math.hypot(t.x, t.z)),
    })
    assert(!d.fire(ray.map((v) => -v)))
    assert.equal(d.score, 0)
    assert(d.fire(ray))
    assert.equal(d.bursts.length, 1)
    assert.notEqual(t.id, d.targets[0].id)
    assert(d.fire(aim(d.targets[0])))
    assert.equal(d.score, 205)
    assert(!d.fire(misses))
    assert.equal(d.score, 180)
    assert.equal(d.hits, 2)
    assert.equal(d.kills, 2)
    assert.equal(d.accuracy, 50)
    assert.equal(d.combo, 0)
    assert.equal(d.bestCombo, 2)
    d.step(0.36)
    assert.equal(d.bursts.length, 0)
  }
})

test('switch keeps each moving target damaged until its third hit, including across window resizes', () => {
  const d = new Drill('switch', 'normal', 16 / 9, random())
  const t = d.targets[1]
  const x = t.x
  assert(d.fire(aim(t)))
  assert.equal(t.hp, 2)
  d.step(0.5)
  assert.notEqual(t.x, x)
  d.resize(0.5)
  visible(d.targets, 0.5)
  assert.equal(t, d.targets[1])
  assert.equal(t.hp, 2)
  assert(d.fire(aim(t)))
  assert.equal(d.bursts.length, 0)
  assert.equal(d.score, 50)
  assert(d.fire(aim(t)))
  assert.equal(d.score, 125)
  assert.equal(d.kills, 1)
  assert.equal(d.targets[1].hp, 3)
  assert.equal(d.bursts.length, 1)
  assert(!d.fire(aim(t)))
})

test('tracking requires trigger and contact, and scores dwell independently of display refresh rate', () => {
  for (const fps of [30, 60, 144]) {
    const d = new Drill('track', 'easy', 16 / 9, random())
    assert(!d.fire(aim(d.targets[0])))
    assert.equal(d.shots, 0)
    for (let i = 0; i < 30 * fps; i++) {
      const tracking = d.step(1 / fps, i < 25 * fps ? aim(d.targets[0]) : misses, i >= 5 * fps)
      assert.equal(tracking, i >= 5 * fps && i < 25 * fps)
    }
    assert(d.done)
    assert.equal(d.score, 1200)
    assert.equal(d.hits, 1200)
    assert.equal(d.shots, 1800)
    assert.equal(d.accuracy, 67)
    assert.equal(d.bestCombo, 1200)
    assert.equal(d.combo, 0)
  }
})

test('a late frame closes the clock at 30 seconds and leaves the result frozen', () => {
  const d = new Drill('flick', 'normal', 16 / 9, random())
  d.step(29.999)
  assert(d.fire(aim(d.targets[0])))
  d.step(4)
  const frozen = JSON.stringify(d)
  assert.equal(d.elapsed, 30)
  assert(d.done)
  assert(!d.fire(aim(d.targets[0])))
  d.step(4)
  d.resize(0.2)
  assert.equal(JSON.stringify(d), frozen)
})

test('an edge shot respects the 3D sphere rather than a flat ring on the back wall', () => {
  const d = new Drill('micro', 'hard', 16 / 9, random())
  const t = d.targets[0]
  const [x, y, z] = aim(t)
  const h = Math.hypot(x, z)
  const length = Math.hypot(x, y, z)
  const tangent = Math.asin(t.r / length)
  const shot = (theta) => [
    (Math.cos(theta) * x) / length - (Math.sin(theta) * z) / h,
    (Math.cos(theta) * y) / length,
    (Math.cos(theta) * z) / length + (Math.sin(theta) * x) / h,
  ]
  assert(!d.fire(shot(tangent + 0.00001)))
  assert(d.fire(shot(tangent - 0.00001)))
})
