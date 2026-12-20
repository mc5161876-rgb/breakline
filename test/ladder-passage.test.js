import assert from 'node:assert/strict'
import test from 'node:test'
import { graph, navigator } from '../bot-navigation.js'
import { dt, move, spawn } from '../public/arena.js'
import { roomDefaults, stepPlayer } from '../public/duel.js'
import { jumpMotion, viewPosition } from '../public/jump.js'
import { maps } from '../public/maps.js'

function start(id, ladder, gap, y) {
  const { x, z, dx, dz } = ladder
  return {
    ...spawn(0, id),
    x: x - gap * dx,
    z: z - gap * dz,
    y,
    yaw: Math.atan2(-dx, -dz),
    pitch: 0.61,
    bloom: 0,
  }
}

test('both directions of each ladder retain a continuous, supported camera path', () => {
  for (const m of Object.values(maps))
    for (const l of m.ladders ?? []) {
      const label = m.id + ' ' + l.name
      const p = start(m.id, l, 0.675, l.bottom)
      const frame = jumpMotion()
      let tick = 0
      function next(k) {
        const before = { ...p }
        // Recreate prediction from a wire snapshot, even midway through a climb.
        const predicted = JSON.parse(JSON.stringify(p))
        stepPlayer(predicted, k, roomDefaults, false)
        stepPlayer(p, k, roomDefaults, false)
        const half = viewPosition(before, p, 0.5)
        for (const axis of ['x', 'y', 'z']) {
          assert(Math.abs(predicted[axis] - p[axis]) < 1e-8, label)
          assert(Math.abs(half[axis] - (before[axis] + p[axis]) / 2) < 1e-8, label)
        }
        assert.equal(frame(p, ++tick * 1000 * dt).landing, 0, label + ' false impact')
        return Math.hypot(p.x - before.x, p.z - before.z)
      }
      const count = Math.ceil((l.top - l.bottom) / (3.85 * dt) - 1e-8)
      for (let n = 0; n < count; n++) assert(next(1) < 0.095, label + ' sudden crest')
      assert(p.on && !p.climbing && p.y === l.top, label + ' missed top')
      for (let n = 0; n < 5; n++) next(1)
      p.pitch = -0.51
      for (let n = 0; n < 20 && !p.climbing; n++) next(2)
      assert(p.climbing && p.vy < 0, label + ' missed descent')
      for (let n = 0; n < count && p.climbing; n++) next(2)
      assert(p.on && p.y === l.bottom, label + ' missed bottom')
      for (let n = 0; n < 12; n++) next(0)
    }
})

test('a deliberate backstep can use the ladder across room speeds, strafing and jumping never grab', () => {
  const l = maps.solstice.ladders.find((l) => l.name === 'Sun bar')
  for (const speed of [3, 5.6, 6.72, 8, 8 * 1.4])
    for (const distance of [0.05, 0.24, 0.5]) {
      const p = start('solstice', l, -distance, l.top)
      p.pitch = -0.51
      p.vz = speed
      for (let i = 0; i < 36 && !p.climbing; i++) move(p, 2, speed)
      assert(p.climbing && p.vy < 0, 'missed at ' + speed)
    }
  for (const [k, pitch, turn] of [
    [2, 0, 0],
    [2, -0.68, 0.6],
    [6, -0.7, 0],
    [18, -0.7, 0],
    [1, -0.7, 0],
  ]) {
    const p = start('solstice', l, 0.28, l.top)
    p.pitch = pitch
    p.yaw += turn
    move(p, k)
    assert(!p.climbing, 'unexpected catch')
  }
})

test('pausing holds the rung, jumping free still delivers a real landing', () => {
  const l = maps.solstice.ladders.find((l) => l.name === 'Plunge pool')
  const p = start('solstice', l, 0.4, l.bottom)
  const frame = jumpMotion()
  let impact = 0,
    at = 0
  const tick = (k) => {
    move(p, k)
    const pose = frame(p, (at += dt * 1000))
    impact = Math.max(impact, pose.landing)
    return pose
  }
  for (let i = 0; i < 16; i++) tick(1)
  const h = p.y
  for (let i = 0; i < 24; i++) {
    assert.equal(tick(0).tuck, 0)
    assert.equal(p.y, h)
  }
  tick(16)
  assert(!p.climbing && p.vy > 0)
  for (let i = 0; i < 55; i++) tick(0)
  assert(p.on && impact > 0.65)
})

// These are deliberately offset from the 50 cm grid. The bridge in
// Blackout has a rail that makes the usable gap narrower than the boards.
for (const [id, x, z, from, to] of [
  ['summit', -3.24, -10.215, [-4, -10], [-2.5, -10]],
  ['breakwater', -8.77, 12.29, [-10, 12.5], [-8, 12.5]],
  ['canopy', -0.99, -8.74, [-2, -8.5], [0, -8.5]],
  ['blackout', -8.78, -7.55, [-10, -7], [-8, -7.5]],
  ['freighter', 6.09, 8.67, [5, 8.5], [7, 8.5]],
  ['freighter', -6.14, 2.2, [-6, 1], [-6, 3]],
]) {
  test(id + ' uses one broken column in either direction at ' + x + ', ' + z, () => {
    const m = maps[id],
      g = graph(id)
    const column = m.boards.flatMap((b, i) =>
      Math.abs(b.x - x) < 0.001 && Math.abs(b.z - z) < 0.001 ? [i] : [],
    )
    assert.equal(column.length, 3)
    const y = m.boards[column[0]].y
    const points = [from, to].map(([x, z]) => ({ x, y, z }))
    for (const dir of [0, 1]) {
      const p = { ...spawn(1, id), ...points[dir], bloom: 0 },
        goal = points[1 - dir]
      const hp = m.boards.map(() => 3)
      const drive = navigator(id)
      const detour = g.path(p, goal, hp).length
      assert(detour > 9)
      for (const i of column.slice(0, -1)) hp[i] = 0
      assert.equal(g.path(p, goal, hp).length, detour)
      assert(drive.follow(p, goal, hp))
      hp[column.at(-1)] = 0
      assert(g.path(p, goal, hp).length <= 7)
      assert.equal(
        g.path(
          p,
          goal,
          m.boards.map(() => 3),
        ).length,
        detour,
      )
      for (let i = 0; i < 82; i++) {
        const command = drive.follow(p, goal, hp)
        if (!command) break
        p.yaw = command.yaw
        p.pitch = command.pitch
        stepPlayer(p, command.k, roomDefaults, false, hp)
        assert(p.on && Math.abs(p.y - y) < 0.001)
      }
      assert(Math.hypot(p.x - goal.x, p.z - goal.z) < 0.2, 'stopped at ' + [p.x, p.y, p.z])
    }
  })
}
