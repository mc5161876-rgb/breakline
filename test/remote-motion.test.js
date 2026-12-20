import assert from 'node:assert/strict'
import test from 'node:test'
import { dt } from '../public/arena.js'
import { snapshotTicks } from '../public/duel.js'
import { emoteList } from '../public/emotes.js'
import { torsoPose } from '../public/pose.js'
import { remoteMotion } from '../public/remote-motion.js'

const period = snapshotTicks * dt * 1000
const body = (x, extra) =>
  Object.freeze({ seat: 1, hp: 100, x, y: 0, z: 0, yaw: 0, gait: x * 2, on: true, ...extra })
const room = (p, extra) => ({ players: [null, p], online: [true, true], epoch: 1, ...extra })

test('only remote motion is delayed by a snapshot plus 5 ms, without extrapolation', () => {
  const motion = remoteMotion()
  const old = body(1)
  const current = body(2, { hp: 45, seq: 6, shot: 2, yaw: 0.4 })
  motion.observe(room(old), 0, 0)
  motion.observe(room(current), 0, period)
  const draw = { ...current }
  motion.apply(draw, period)
  assert.equal(draw.x, 1)
  motion.apply(draw, 1.5 * period + 5)
  assert.ok(Math.abs(draw.x - 1.5) < 1e-6)
  assert.equal(draw.gait, draw.x * 2)
  assert.deepEqual([draw.hp, draw.seq, draw.shot], [45, 6, 2])
  motion.apply(draw, 300)
  assert.equal(draw.x, current.x)
  assert.equal(old.x, 1)
})

test('a newly received jump cannot lift a still-grounded pair of older poses', () => {
  const motion = remoteMotion()
  const airborne = body(2, { y: 0.2, on: false })
  for (const [i, p] of [body(0), body(1), airborne].entries())
    motion.observe(room(p), 0, i * period)
  const draw = { ...airborne }
  motion.apply(draw, 2 * period)
  assert.ok(draw.on)
  assert.equal(draw.y, 0)
  motion.apply(draw, 2.5 * period + 5)
  assert.equal(draw.on, false)
  assert.ok(Math.abs(draw.y - 0.1) < 1e-6)
})

test('late and bunched packets keep a steady run smooth at 60 Hz', () => {
  const motion = remoteMotion()
  const jitter = [0, 11, -7, 8, -9, 3, 9, -4]
  const speed = 5.6
  const arrival = (i) => i * period + jitter[i % jitter.length]
  let next = 0,
    latest
  const positions = []
  for (let i = 0; i < 250; i++) {
    const now = (i * period) / 2
    while (arrival(next) <= now) {
      latest = body((next * period * speed) / 1000)
      motion.observe(room(latest), 0, arrival(next))
      next++
    }
    const draw = { ...latest }
    motion.apply(draw, now)
    if (i > 6) positions.push(draw.x)
  }
  const speeds = positions.slice(1).map((x, i) => ((x - positions[i]) * 2000) / period)
  assert.ok(Math.min(...speeds) > 4.5)
  assert.ok(Math.max(...speeds) < 6.5)
})

test('rounds, reconnects, long stalls and nonhuman rivals discard old poses', () => {
  for (const reset of [
    { epoch: 2 },
    { online: [true, false] },
    { practice: {} },
    { challenge: {} },
    { dead: true },
    { first: true },
    { stall: true },
  ]) {
    const motion = remoteMotion()
    motion.observe(room(body(1)), 0, 0)
    motion.observe(room(body(2)), 0, period)
    const now = reset.stall ? 1000 : 2 * period
    const target = body(12, { hp: reset.dead ? 0 : 100 })
    motion.observe(room(target, reset), 0, now, reset.first)
    const draw = { ...target }
    motion.apply(draw, now)
    assert.equal(draw.x, 12, JSON.stringify(reset))
    if (reset.dead || reset.practice || reset.challenge || reset.online) {
      motion.observe(room(body(20)), 0, now + period)
      const next = { ...body(20) }
      motion.apply(next, now + period)
      assert.equal(next.x, 20)
    }
  }
})

test('Remote emotes repeat without returning to a weapon or rewinding the clock', () => {
  for (const move of emoteList) {
    const motion = remoteMotion()
    const at = (emoteTick) => body(0, { emote: move.id, emoteTick })
    const wrap = move.ticks
    const periodTicks = move.id === 'griddy' ? wrap - 24 : wrap
    const first = torsoPose(at(wrap))
    assert.equal(first.dance.weight, 1, move.name)
    assert.equal(torsoPose({ ...at(wrap), preview: true }).dance.weight, 0, move.name)
    const late = wrap + 200 * periodTicks
    motion.observe(room(at(late - 1)), 0, 0)
    const current = at(late + 1)
    motion.observe(room(current), 0, period)
    const draw = { ...current }
    motion.apply(draw, 1.5 * period + 5)
    assert.equal(draw.emoteTick, late, move.name)
    assert.deepEqual(torsoPose(draw), first, move.name)
    const restarted = at(1)
    motion.observe(room(restarted), 0, 2 * period)
    const after = { ...restarted }
    motion.apply(after, 2.5 * period + 5)
    assert.equal(after.emoteTick, 1)
  }
})
