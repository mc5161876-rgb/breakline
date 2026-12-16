import test from 'node:test'
import assert from 'node:assert/strict'
import { dt, move, spawn } from '../public/arena.js'
import { jumpMotion } from '../public/jump.js'

function sampleJump(player, keys = 0) {
  const jump = jumpMotion()
  const frames = []
  for (let i = 0; i < 48; i++) {
    if (i) move(player, keys | (i === 1 ? 16 : 0))
    const motion = jump(Object.freeze({ ...player }), i * dt * 1000)
    frames.push({ ...player, ...motion })
  }
  return frames
}

test('legs tuck gradually around the apex and the landing settles once', () => {
  const frames = sampleJump(spawn(0))
  const air = frames.filter((p) => !p.on)
  const peak = air.reduce((a, b) => (a.y > b.y ? a : b))
  assert.equal(air[0].tuck, 0)
  assert.ok(peak.tuck > 0.95 && peak.blend === 1)
  assert.ok(air.at(-1).tuck < 0.15)
  for (const [i, frame] of air.entries()) {
    assert.equal(frame.landing, 0)
    if (i) assert.ok(Math.abs(frame.tuck - air[i - 1].tuck) < 0.18)
  }
  const land = frames.slice(1 + air.length)
  assert.equal(land[0].tuck, 0)
  assert.equal(land[0].landing, 0)
  assert.ok(land[3].landing > 0.9)
  assert.ok(land.slice(11).every((p) => !p.blend && !p.tuck && !p.landing))
})

test('a raised step ends the tuck early and softens the landing', () => {
  const frames = sampleJump({ ...spawn(0), x: -2.55, z: 11.6, vz: -5.6 }, 1)
  const i = frames.findIndex((p) => p.y === 0.52 && p.on)
  assert.ok(i > 0)
  assert.ok(frames[i - 1].tuck > frames[i].tuck && frames[i].tuck > 0)
  assert.ok(frames[i + 3].landing > 0 && frames[i + 3].landing < 0.5)
  assert.equal(frames[i + 4].tuck, 0)
  assert.equal(frames[i + 7].blend, 0)
})

test('a paused preview can open midair and seek without inheriting a previous pose', () => {
  const jump = jumpMotion()
  const p = { ...spawn(1), preview: true, on: false }
  const apex = { ...jump(p, 270) }
  assert.deepEqual(apex, { blend: 1, tuck: 1, landing: 0 })
  const falling = { ...jump({ ...p, vy: -4 }, 470) }
  assert.ok(falling.tuck > 0 && falling.tuck < apex.tuck)
  assert.deepEqual(jump(p, 270), apex)
  assert.deepEqual(jump({ ...p, vy: -4 }, 270), falling)
  assert.deepEqual(jump({ ...p, on: true }, 530), { blend: 0, tuck: 0, landing: 0 })
})

test('a new seat, a respawn or a suspended view cannot inherit an impact', () => {
  const rest = { blend: 0, tuck: 0, landing: 0 }
  for (const reset of [null, { hp: 0 }, { seat: 1 }, { gait: 0 }, { pause: 600 }]) {
    const jump = jumpMotion()
    const p = { ...spawn(0), gait: 5 }
    jump({ ...p, on: false, vy: -5 }, 0)
    const now = 20 + (reset?.pause ?? 0)
    assert.deepEqual(jump(reset && { ...p, ...reset }, now), rest)
    assert.deepEqual(jump(p, now + 50), rest)
  }
})
