import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, dt, move, radius, ground } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { footSurface } from '../public/footing.js'
import { viewPosition, interpolateBody } from '../public/jump.js'
import { stepPlayer, duelDefaults } from '../public/duel.js'
import { headCenter } from '../public/pose.js'
import { walkBit } from '../public/gait.js'

// Only an approach level with the crate is a valid start. Some lids sit
// against the arena wall, the end of the bridge or a ramp.
function approaches(map, b) {
  const result = []
  for (const [dx, dz, forward, back] of [
    [0, 1, 1, 2],
    [0, -1, 2, 1],
    [-1, 0, 8, 4],
    [1, 0, 4, 8],
  ]) {
    const p = {
      ...spawn(0, map),
      x: b.x + dx * (b.w / 2 + radius + 0.21),
      z: b.z + dz * (b.d / 2 + radius + 0.21),
      y: b.y,
      bloom: 0,
    }
    move(p, 0)
    if (p.on && p.y === b.y) result.push({ p, forward, back })
  }
  return result
}

for (const map of Object.values(maps)) {
  test(
    map.name + ' low boxes support a jump, a quiet walk and a clean dismount on both halves',
    () => {
      const lids = map.boxes.filter((b) => b.material === 'pale')
      assert.equal(lids.length, ['mercato', 'noel'].includes(map.id) ? 8 : 6)
      for (const b of lids) {
        const label = map.id + ' at ' + b.x + ', ' + b.z
        const lanes = approaches(map.id, b)
        assert.ok(lanes.length, label)
        for (const { p: start, forward, back } of lanes) {
          for (const speed of [3, 5.6, 8])
            for (const walk of [0, walkBit]) {
              const config = { ...duelDefaults, speed }
              const p = { ...start }
              const step = (keys) => stepPlayer(p, keys | walk, config)
              for (let i = 0; i < 18; i++) step(forward)
              assert.equal(p.y, b.y, label + ' should still block walking')
              step(forward | 16)
              let peak = p.y
              for (let i = 0; i < 45 && !p.on; i++) {
                const v = p.vy
                step(forward)
                if (!p.on) assert.ok(p.vy < v, label + ' has one arc')
                peak = Math.max(peak, p.y)
              }
              assert.ok(p.on, label)
              assert.equal(p.y, b.y + b.h, label)
              assert.ok(peak > p.y && peak - p.y < 0.105, label)
              assert.equal(
                footSurface(map.id, p).material,
                map.id === 'spillway' ? 'metal' : 'wood',
              )
              for (let i = 0; i < 15; i++) step(0)
              assert.equal(p.y, b.y + b.h)
              assert.equal(p.air, 0)
              assert.equal(p.bloom, 0)
              let steppedOff = false
              for (let i = 0; i < 120; i++) {
                step(back)
                if (!p.on) steppedOff = true
                if (steppedOff && p.on) break
              }
              // Stacked real decks can occupy the same x/z. Dismount
              // onto the level from which this approach began.
              const support = map.sea ? start.y : ground(p.x, p.z, radius, map.id)
              assert.ok(
                steppedOff && p.on && Math.abs(p.y - support) < 1e-6,
                label + ' should land on the approach, including slopes',
              )
            }
        }
      }
    },
  )
}

test('the normal arc stays low beside a box without input toward it, including a fall', () => {
  const start = { ...spawn(0), x: -5.2, z: 8 }
  for (const keys of [0, 2, 4, 8]) {
    const p = { ...start }
    let high = 0
    for (let i = 0; i < 42; i++) {
      move(p, keys | (!i ? 16 : 0))
      high = Math.max(high, p.y)
    }
    assert(high > 0.69 && high < 0.71)
  }
  const p = { ...start, on: false, vy: -1, y: 0.65 }
  for (let i = 0; i < 25; i++) {
    const y = p.y
    move(p, 1)
    assert.ok(p.y <= y)
  }
  assert.equal(p.y, 0)
})

test('running jump weight transfer preserves a continuous head pose and smooth camera travel up to 240 Hz', () => {
  const p = { ...spawn(0), x: 4.8, z: 15, bloom: 0 }
  const config = { ...duelDefaults, speed: 5.6 }
  for (let i = 0; i < 24; i++) stepPlayer(p, 1, config)
  const frames = [{ ...p }]
  for (let i = 0; i < 56; i++) {
    stepPlayer(p, i === 0 ? 17 : 1, config)
    frames.push({ ...p })
  }
  for (const hz of [60, 90, 120, 144, 240]) {
    let head,
      eye,
      travel,
      staticFrames = 0
    for (let frame = 0; frame < (frames.length - 1) * dt * hz; frame++) {
      const time = frame / (dt * hz),
        i = Math.floor(time),
        t = time - i
      const a = frames[i],
        b = frames[i + 1]
      const pose = interpolateBody({ ...a }, a, b, t)
      const { y, z } = viewPosition(a, b, t)
      if (travel != null)
        assert.ok(Math.abs(travel - z - config.speed / hz) < 1e-5, 'uneven travel at ' + hz + ' Hz')
      travel = z
      const offset = headCenter(pose).y - pose.y
      if (head != null)
        assert(Math.abs(offset - head) < 3.5 / hz, 'abrupt head offset at ' + hz + ' Hz')
      if (!a.on && !b.on && y === eye) staticFrames++
      head = offset
      eye = y
    }
    assert.equal(staticFrames, 0)
  }
})

test('a late reversal cannot pull the avatar through either side of the Mercato bridge', () => {
  for (const seat of [0, 1])
    for (const speed of [5.6, 6.72, 8, 11.2]) {
      const sign = seat === 0 ? 1 : -1
      for (const z of [4.614, 4.94, 5.12])
        for (const late of [0, 1, 2, 3]) {
          const p = { ...spawn(seat, 'mercato'), x: sign * 4, z: sign * z }
          for (let i = 0; i < 11; i++) move(p, 1, speed)
          for (let tick = 0; tick < 47; tick++) {
            const y = p.y
            move(p, (tick === late ? 2 : 1) | (tick === 0 ? 16 : 0), speed)
            assert.ok(p.y - y < 0.14)
            if (Math.abs(p.z) < 2.6 + radius) assert.ok(p.y + 1.86 <= 2.92 + 1e-8)
          }
          assert.equal(p.on, true)
          assert.equal(p.y, 0)
        }
    }
})

test('an ascending body touches a low ceiling and falls on the side it came from', () => {
  for (const [base, ceiling] of [
    [0, 2.92],
    [3.35, 6.5],
  ]) {
    const p = { ...spawn(0, 'mercato'), x: 0, z: 0, y: base, on: false, vy: 8.6 }
    let peak = 0
    for (let i = 0; i < 55; i++) {
      move(p, 0)
      peak = Math.max(peak, p.y)
      assert.ok(p.y <= ceiling - 1.86 + 1e-8)
    }
    assert.equal(peak, ceiling - 1.86)
    assert.equal(p.y, base)
    assert.equal(p.on, true)
  }
})

test('a running jump carries over a close lip on release and lets the player turn back', () => {
  const edge = 6.35 + 2.35 / 2 + radius
  for (const speed of [2.52, 5.6, 6.72, 8, 11.2]) {
    for (const distance of [0.02, 0.25, 0.5]) {
      for (const release of [0, 1, 3, 6, 9, 12, 14]) {
        for (const steerBack of [false, true]) {
          if (!release && (steerBack || (distance > 0.25 && speed < 3))) continue
          const p = { ...spawn(0), x: -5.2, z: edge + distance, vz: -speed }
          for (let i = 0; i < 45; i++) {
            const intent = i < release ? 1 : steerBack ? 2 : 0
            move(p, intent | (!i ? 16 : 0), speed)
            if (p.on) break
          }
          assert.equal(p.on, true)
          assert.equal(p.y, steerBack ? 0 : 1.06)
        }
      }
    }
  }
})

test('camera samples follow slopes and corners, clamp to each tick and snap after a reset', () => {
  const a = { x: 1, y: 0.1, z: 3, on: true }
  const b = { x: 1.06, y: 0.14, z: 2.92, on: true, yaw: 1 }
  for (const [time, expected] of [
    [-1, a],
    [0.5, { x: 1.03, y: 0.12, z: 2.96 }],
    [2, b],
  ]) {
    const sample = viewPosition(a, b, time)
    for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs(sample[axis] - expected[axis]) < 1e-10)
  }
  assert.equal(viewPosition(null, b, 0), b)
  for (const axis of ['x', 'y', 'z']) {
    const next = { ...b, [axis]: 9 }
    assert.equal(viewPosition(a, next, 0.5), next)
  }
  assert.equal(a.x, 1)
  assert.equal(b.yaw, 1)
})
