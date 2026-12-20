import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { ground, move, radius, spawn, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'

// Waypoints in metres, viewed from seat 0.
const routes = {
  flare: { turnZ: 18.3, groundX: [6, 6], rampX: 3.92, coverZ: 9.3 },
  canopy: { turnZ: 17, groundX: [-7, -7], rampX: 13.35, coverZ: 10.1 },
  summit: { turnZ: 23, groundX: [7, 7], rampX: 16.5, coverZ: 12 },
  breakwater: { turnZ: 24.9, groundX: [-7.6, -7.6], rampX: 18.6, coverZ: 16.3 },
  spillway: { turnZ: 12.8, groundX: [-7.4, -7.4], rampX: 9, coverZ: 1.5 },
  mercato: { turnZ: 13.45, groundX: [2, -2], rampX: 7.3, coverZ: 5.75 },
  highline: { turnZ: 17.6, groundX: [-6.1, -6.1], rampX: 14.4, coverZ: 9 },
}

function walkTo(p, x, z, level) {
  for (let tick = 0; tick < 500; tick++) {
    if (Math.hypot(p.x - x, p.z - z) < 0.1) return
    p.yaw = Math.atan2(p.x - x, p.z - z)
    move(p, 1)
    assert.ok(p.on)
    assert.equal(p.y, level ?? ground(p.x, p.z, radius, p.map))
  }
  assert.fail(`Seat ${p.seat} stuck at ${p.x}, ${p.z} walking to ${x}, ${z}`)
}

function checkWall(p, axis, face) {
  const sign = Math.sign(face - p[axis])
  p.yaw = axis === 'x' ? (-sign * Math.PI) / 2 : sign < 0 ? 0 : Math.PI
  const point = trace(p, null).point
  assert.ok(Math.abs(point[axis === 'x' ? 0 : 2] - face) < 1e-7)
  for (let tick = 0; tick < 30; tick++) move(p, 1)
  const gap = sign * (face - p[axis])
  assert.ok(
    gap >= radius && gap < radius + 0.1,
    `Expected player against ${axis}=${face}, gap ${gap}`,
  )
}

function visible(p, target) {
  const dx = target.x - p.x
  const dz = target.z - p.z
  const distance = Math.hypot(dx, dz)
  return trace(p, target, [dx / distance, 0, dz / distance]).hit
}

for (const [id, { turnZ, groundX, rampX, coverZ }] of Object.entries(routes)) {
  const { width, depth, deck, spawnX, spawnZ, dummyZ } = maps[id]

  test(`${id}: both starts are protected and each solo practice lane is clear`, () => {
    for (const seat of [0, 1]) {
      const s = seat ? -1 : 1
      const g = new Game(id)
      g.connect(seat)
      g.input(seat, { type: 'practice', mode: 'still', epoch: g.epoch })
      const p = g.players[seat]
      assert.deepEqual([p.map, p.x, p.z], [id, -s * spawnX, s * spawnZ])
      assert.equal(visible(p, g.players[1 - seat]), false)
      const { target } = g.practice
      assert.deepEqual([target.map, target.x, target.z], [id, p.x, s * dummyZ])
      assert.ok(trace(p, target).hit)

      g.input(seat, { type: 'practice', mode: 'moving', epoch: g.epoch })
      // Sample a full sweep, including both turning points.
      let left = p.x
      let right = p.x
      for (let tick = 0; tick < 240; tick++) {
        g.tick()
        const moving = g.practice.target
        left = Math.min(left, moving.x)
        right = Math.max(right, moving.x)
        assert.ok(visible(p, moving))
        const stationary = { ...moving, vx: 0 }
        move(stationary, 0)
        assert.equal(stationary.y, 0)
      }
      assert.ok(left < p.x - 1 && right > p.x + 1)
    }
  })

  const ramps = deck.single
    ? [[rampX, -rampX]]
    : [
        [rampX, rampX],
        [-rampX, -rampX],
      ]
  const routeName = deck.single ? 'the passage or ramp–bridge–ramp route' : 'ground and either ramp'
  test(`${id}: each seat can reach the opposite start by ${routeName}`, () => {
    for (const seat of [0, 1]) {
      const s = seat ? -1 : 1
      for (const [near, far] of [groundX, ...ramps]) {
        const p = spawn(seat, id)
        walkTo(p, p.x, s * turnZ)
        walkTo(p, s * near, s * turnZ)
        walkTo(p, s * near, 0)
        const level = Math.abs(near) === rampX ? deck.top : 0
        assert.equal(p.y, level)
        if (id === 'flare') p.pitch = -0.5 // Pass under the control room ladder.
        walkTo(p, s * far, 0, level)
        walkTo(p, s * far, -s * turnZ)
        assert.equal(p.y, 0)
        walkTo(p, s * spawnX, -s * turnZ)
        walkTo(p, s * spawnX, -s * spawnZ)
      }
    }
  })

  test(`${id}: sight and movement agree at cover, boundary walls and slopes`, () => {
    for (const s of [-1, 1]) {
      const p = spawn(0, id)
      checkWall(
        { ...p, x: id === 'highline' ? -2.8 * s : -s, z: s * (coverZ + 1) },
        'z',
        s * coverZ,
      )
      checkWall({ ...p, x: 0, z: s * (depth / 2 - 1) }, 'z', (s * depth) / 2)
      const sideX = s * (width / 2 - 1)
      checkWall({ ...p, x: sideX, y: ground(sideX, 0, 0, id), z: 0 }, 'x', (s * width) / 2)
      for (const x of [-rampX, rampX]) {
        const z = (s * (deck.end + deck.flat)) / 2
        const y = trace({ ...p, x, z, y: deck.top }, null, [0, -1, 0]).point[1]
        const expected = deck.single && s * x < 0 ? 0 : deck.top / 2
        assert.ok(Math.abs(y - expected) < 1e-7)
        assert.ok(Math.abs(y - ground(x, z, 0, id)) < 1e-7)
      }
    }
  })
}

test('mercato: both outside alleys connect the starts entirely at street level', () => {
  const { spawnX, spawnZ } = maps.mercato
  const alley = [
    [-spawnX, spawnZ],
    [11.75, spawnZ],
    [11.75, 8.6],
    [10.25, 8.6],
    [10.25, 0],
    [11.75, 0],
    [11.75, -spawnZ],
    [spawnX, -spawnZ],
  ]
  for (const seat of [0, 1]) {
    for (const side of [-1, 1]) {
      const p = spawn(seat, 'mercato')
      const path = side * p.z > 0 ? alley : alley.toReversed()
      for (const [x, z] of path) walkTo(p, side * x, side * z, 0)
    }
  }
})

test('mercato: the passage and bridge allow full jumps and sight along each level, never through the floor', () => {
  const { deck, boxes } = maps.mercato
  const bridge = boxes.find((b) => b.material === 'bridge')
  const canopy = boxes.find((b) => b.material === 'canopy')
  const lower = { ...spawn(0, 'mercato'), x: 0, z: 0 }
  const upper = { ...spawn(1, 'mercato'), x: 0, z: 0, y: deck.top }
  const up = trace(lower, upper, [0, 1, 0])
  const down = trace(upper, lower, [0, -1, 0])
  assert.equal(up.hit, false)
  assert.equal(down.hit, false)
  assert.ok(Math.abs(up.point[1] - bridge.y) < 1e-7)
  assert.ok(Math.abs(down.point[1] - deck.top) < 1e-7)
  assert.ok(Math.abs(trace(upper, null, [0, 1, 0]).point[1] - canopy.y) < 1e-7)
  for (const p of [lower, upper]) {
    const start = p.y
    for (const s of [-1, 1]) assert.ok(visible({ ...p, x: -5 * s }, { ...p, x: 5 * s }))
    let peak = 0
    for (let tick = 0; tick < 45; tick++) {
      move(p, tick === 0 ? 16 : 0)
      peak = Math.max(peak, p.y - start)
      assert.ok(p.y >= start)
    }
    assert.ok(peak > 0.65 && peak < 0.75)
    assert.ok(p.on)
    assert.equal(p.y, start)
  }
})

test('mercato: each ramp has one vertical end with a level lip and clear street beyond', () => {
  const { deck } = maps.mercato
  for (const s of [-1, 1]) {
    const x = s * 7
    const z = -s * (deck.flat + 1)
    checkWall({ ...spawn(0, 'mercato'), x, z }, 'z', -s * deck.flat)
    const p = { ...spawn(0, 'mercato'), x, z: -s * (deck.flat + radius / 2), y: deck.top }
    move(p, 0)
    assert.equal(p.y, deck.top)
    p.z = -s * (deck.flat + radius + 0.01)
    move(p, 0)
    assert.equal(p.on, false)
    for (let tick = 0; tick < 45; tick++) move(p, 0)
    assert.equal(p.y, 0)
  }
})

function select(g, map, seat = 0, epoch = g.epoch) {
  g.input(seat, { type: 'map', map, epoch })
}

function checkMap(g, id) {
  assert.equal(g.map, id)
  const state = g.state()
  assert.equal(state.map, id)
  assert.deepEqual(
    state.players.map((p) => p.map),
    [id, id],
  )
}

test('only the solo host can change maps with a current command and keep practicing', () => {
  const g = new Game()
  select(g, 'mercato')
  g.connect(1)
  select(g, 'mercato', 1)
  checkMap(g, 'spillway')
  g.leave(1)
  g.connect(0)
  g.input(0, { type: 'practice', mode: 'moving', epoch: g.epoch })
  const previous = g.epoch
  for (const bad of [null, '', 'unknown', 'constructor', '__proto__', ['mercato']]) {
    select(g, bad)
    checkMap(g, 'spillway')
    assert.equal(g.epoch, previous)
  }
  select(g, 'mercato')
  assert.ok(g.epoch > previous)
  select(g, 'highline', 0, previous)
  checkMap(g, 'mercato')
  assert.equal(g.practice.owner, 0)
  assert.equal(g.practice.mode, 'moving')
  assert.equal(g.practice.target.map, 'mercato')
  assert.equal(g.practice.target.z, maps.mercato.dummyZ)
  assert.ok(trace(g.players[0], g.practice.target).hit)
})

test('simultaneous rooms keep separate map physics and lock selection through play and pause', () => {
  const rooms = Object.keys(routes).map((id) => {
    const g = new Game()
    g.connect(0)
    select(g, id)
    g.connect(1)
    return { g, id }
  })
  function locked(g, id, phase) {
    assert.equal(g.phase, phase)
    select(g, id === 'mercato' ? 'highline' : 'mercato')
    checkMap(g, id)
    assert.equal(g.phase, phase)
  }
  for (const { g, id } of rooms) {
    locked(g, id, 'ready')
    for (const seat of [0, 1]) g.input(seat, { type: 'ready' })
    locked(g, id, 'countdown')
    for (let ticks = g.ticks; ticks > 0; ticks--) g.tick()
    locked(g, id, 'live')
  }
  // Identical backwards inputs should stop at three different end walls.
  for (let seq = 1; seq <= 90; seq++) {
    for (const { g } of rooms) {
      g.input(0, { type: 'move', epoch: g.epoch, seq, k: 2, yaw: 0, pitch: 0 })
      g.tick()
    }
  }
  for (const { g, id } of rooms) {
    const gap = maps[id].depth / 2 - g.players[0].z
    assert.ok(gap >= radius && gap < radius + 0.1)
    g.disconnect(1)
    locked(g, id, 'paused')
    g.connect(1)
    checkMap(g, id)
    assert.equal(g.players[0].z, maps[id].spawnZ)
  }
})

test('Summit connects both high routes across the armor bridge, above the underpass', () => {
  const { deck } = maps.summit
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1
    const p = spawn(seat, 'summit')
    walkTo(p, p.x, 23 * s)
    walkTo(p, 16.5 * s, 23 * s)
    walkTo(p, 16.5 * s, 0)
    walkTo(p, 0, 0, deck.top)
    const under = { ...p, y: 0 }
    assert.equal(trace(p, under, [0, -1, 0]).hit, false)
    assert.equal(trace(under, p, [0, 1, 0]).hit, false)
    walkTo(p, -16.5 * s, 0, deck.top)
    walkTo(p, -16.5 * s, -23 * s)
    assert.equal(p.y, 0)
  }
})

test('both players can cross the Breakwater armor point without hitting cargo', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, 'breakwater')
    const s = seat ? -1 : 1
    walkTo(p, p.x, 24.9 * s)
    walkTo(p, -7.6 * s, 24.9 * s)
    walkTo(p, -7.6 * s, 4 * s)
    walkTo(p, 0, 4 * s)
    walkTo(p, 0, 0)
    walkTo(p, 0, -4 * s)
    walkTo(p, 7.6 * s, -4 * s)
    walkTo(p, 7.6 * s, -24.9 * s)
  }
})

test('Flare ladders support a full climb from both approaches and release on strafe', () => {
  for (const side of [-1, 1]) {
    const p = {
      ...spawn(0, 'flare'),
      x: -1.14 * side,
      z: -4.34 * side,
      yaw: side > 0 ? Math.PI : 0,
      pitch: 0.68,
    }
    for (let i = 0; i < 55; i++) move(p, 1)
    assert(p.y > 2 && p.y < 3.4 && !p.on)
    const q = { ...p }
    for (let i = 0; i < 80; i++) move(q, side > 0 ? 8 : 4)
    assert.equal(q.y, 0)
    for (let i = 0; i < 58; i++) move(p, 1)
    assert.equal(p.y, maps.flare.deck.top)
    assert(p.on && Math.abs(p.z) < 2.9)
  }
})
