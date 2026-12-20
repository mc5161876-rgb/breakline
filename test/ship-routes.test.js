import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { move, spawn, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'

// Drive the actual acceleration, collision, staircase and ladder code.
// Brake before each change of direction. Never reposition at a turn.
function walk(p, x, z, height, health) {
  for (let t = 0; t < 600; t++) {
    if (Math.hypot(p.x - x, p.z - z) < 0.066) {
      for (let n = 0; n < 12; n++) move(p, 0, undefined, health)
      if (height !== undefined)
        assert(Math.abs(p.y - height) < 1e-6, 'wrong walking height at ' + x + ', ' + z)
      return
    }
    p.yaw = Math.atan2(p.x - x, p.z - z)
    move(p, 1, undefined, health)
    assert(p.on, 'lost footing at ' + p.x + ', ' + p.z)
  }
  assert.fail(p.map + ' blocked at ' + [p.x, p.y, p.z] + ' heading for ' + [x, z])
}

function climb(p, l) {
  p.pitch = 0.67
  p.yaw = Math.atan2(-l.dx, -l.dz)
  for (let t = 0; t < 260 && p.y < l.top; t++) move(p, 1)
  assert.equal(p.y, l.top, l.name + ' stopped at ' + [p.x, p.y, p.z])
  assert(p.on)
  assert(!p.climbing)
  p.pitch = 0
}

for (const id of ['solstice', 'freighter', 'breakwater', 'highline', 'ridgeline']) {
  test(maps[id].name + ' ladders reach a solid landing from the marked face', () => {
    for (const l of maps[id].ladders) {
      const p = { ...spawn(0, id), x: l.x - 0.94 * l.dx, y: l.bottom, z: l.z - 0.94 * l.dz }
      move(p, 0)
      assert.equal(p.y, l.bottom, l.name + ' needs a clear approach')
      climb(p, l)
      walk(p, l.x + 0.78 * l.dx, l.z + 0.78 * l.dz, l.top)
    }
  })
}

test('Solstice stairs join both upper rooms through the lounge in either direction', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'solstice')
    walk(p, 3.54 * s, 24.8 * s, 0)
    walk(p, 3.54 * s, 10.75 * s, 3.52)
    walk(p, 3.1 * s, 2.66 * s, 3.52)
    walk(p, -3.1 * s, 2.66 * s, 3.52)
    walk(p, -3.1 * s, -2.66 * s, 3.52)
    walk(p, -3.54 * s, -10.75 * s, 3.52)
    walk(p, -3.54 * s, -19 * s, 0)
  }
})

test('Solstice pool lifts and forward hatch open onto the bar and wheelhouse', () => {
  for (const x of [-1.19, 1.19]) {
    const p = spawn(0, 'solstice')
    walk(p, x, 19.38, 0)
    p.yaw = 0
    p.pitch = 0.31
    // Holding forward and looking up should carry through both stages.
    for (let i = 0; i < 120 && p.y < 3.52; i++) move(p, 1)
    assert.equal(p.y, 3.52)
    p.pitch = 0
    walk(p, x, 16.45, 3.52)
    walk(p, x < 0 ? -2.71 : 1.19, 16.47, 3.52)
    walk(p, x < 0 ? -2.71 : 1.19, 12.79, 3.52)
  }
  const p = spawn(1, 'solstice')
  const hatch = maps.solstice.ladders.find((l) => l.name === 'Bridge hatch')
  walk(p, hatch.x, -18.15, 0)
  climb(p, hatch)
  walk(p, hatch.x, -12.34, 3.52)
  walk(p, -2.18, -6.26, 3.52)
})

test('The spa and chart room open onto the aquarium and armor', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'solstice')
    for (const [x, z] of [
      [-3.19, 24.8],
      [-3.19, 15.51],
      [-3.44, 11.67],
      [-2.39, 11.67],
      [-2.39, 4.01],
      [0, 4.01],
      [0, 0],
    ])
      walk(p, s * x, s * z, 0)
  }
})

test('Solstice running jump from the tea terrace lands inside the lounge', () => {
  const p = spawn(0, 'solstice')
  const l = maps.solstice.ladders.find((l) => l.name === 'Tea terrace')
  Object.assign(p, { x: l.x, z: l.z - 1 })
  climb(p, l)
  walk(p, l.x, 0, 3.52)
  p.yaw = Math.PI / 2
  for (let i = 0; i < 20; i++) move(p, 1)
  move(p, 17)
  assert(!p.on)
  for (let i = 0; i < 33; i++) move(p, 1)
  assert(p.x < 5.04)
  assert.equal(p.y, 3.52)
  assert(p.on)
})

test('Open one shutter column to walk in from the side promenade', () => {
  const p = { ...spawn(0, 'solstice'), x: -6, z: 11.49, yaw: -Math.PI / 2 }
  const { boards } = maps.solstice
  const health = boards.map(() => 3)
  for (let i = 0; i < 32; i++) move(p, 1, undefined, health)
  assert(p.x < -5)
  for (const [i, b] of boards.entries())
    if (b.x === -4.73 && Math.abs(b.z - 11.49) < 0.001) health[i] = 0
  assert.equal(health.filter((h) => h === 0).length, 3)
  walk(p, -3.68, p.z, 0, health)
})

test('Freighter crosswise ladders leave a protected, walkable turn at the far edge', () => {
  for (const l of maps.freighter.ladders.filter((l) =>
    ['Container tops', 'Starboard stack'].includes(l.name),
  )) {
    const p = { ...spawn(0, 'freighter'), x: l.x - l.dx, z: l.z - l.dz }
    climb(p, l)
    for (let i = 0; i < 60; i++) move(p, 1)
    assert.equal(p.y, l.top)
    assert(p.on)
    const forward = (p.x - l.x) * l.dx + (p.z - l.z) * l.dz
    assert(forward > 1.7 && forward < 2.1)
    for (const s of [-1, 1]) {
      const q = { ...p }
      walk(q, p.x + s * l.dz * 1.53, p.z + s * l.dx * 1.53, l.top)
    }
  }
})

test('Freighter tower ladders lead from the bays across the full length of each jib', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'freighter')
    for (const [x, z] of [
      [6.17, 28.1],
      [6.17, 24],
      [12.83, 24],
      [12.83, 12.34],
    ])
      walk(p, s * x, s * z, 0)
    climb(
      p,
      maps.freighter.ladders.find((l) => l.x === 12.83 * s),
    )
    walk(p, 12.83 * s, 10.15 * s, 9.5)
    walk(p, -3.87 * s, 10.15 * s, 9.5)
  }
})

test('Freighter end galleries lead across container roofs to the shorter crane ladders', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'freighter')
    walk(p, p.x, 24.38 * s, 0)
    walk(p, -4.81 * s, 24.38 * s, 0)
    climb(
      p,
      maps.freighter.ladders.find((l) => l.x === -4.81 * s),
    )
    const turn = seat ? 26.92 : 28.04
    for (const [x, z] of [
      [-4.81, turn],
      [9.41, turn],
      [9.41, 17.24],
      [8.63, 16.03],
      [8.33, 13.38],
      [7.25, 13.38],
      [7.25, 12.2],
    ])
      walk(p, s * x, s * z, 5.24)
    climb(
      p,
      maps.freighter.ladders.find((l) => l.x === 7.25 * s),
    )
    walk(p, 7.25 * s, 10.15 * s, 9.5)
  }
})

test('Freighter has through routes below the cargo crossings', () => {
  for (const s of [1, -1]) {
    const p = { ...spawn(0, 'freighter'), x: s * 7.25, z: s * 13.31 }
    walk(p, p.x, 5.52 * s, 0)
  }
  const p = { ...spawn(0, 'freighter'), x: -9.31, z: 1.04 }
  walk(p, -2, 1.04, 0)
})

test('Freighter loading aprons shield all eight starts from both cranes', () => {
  const starts = new Game('freighter', 4).players
  for (const s of [1, -1])
    for (const x of [12.83, 7.25, 0, -3.91]) {
      const p = { ...spawn(0, 'freighter'), x: s * x, y: 9.5, z: s * 10.15 }
      for (const q of starts) {
        const delta = [q.x - p.x, q.y - p.y, q.z - p.z]
        const dir = delta.map((v) => v / Math.hypot(...delta))
        assert.equal(trace(p, q, dir).hit, false, 'exposed start ' + q.seat)
      }
    }
})

test('Breakwater stair to roof route joins both overhead cranes across the control walk', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'breakwater')
    const mounts = maps.breakwater.ladders
    walk(p, p.x, 24.95 * s, 0)
    walk(p, -13.75 * s, 24.95 * s, 0)
    walk(p, -13.75 * s, 10.97 * s, 3.1)
    walk(p, -10.68 * s, 10.97 * s, 3.1)
    climb(
      p,
      mounts.find((l) => l.x === -10.68 * s),
    )
    walk(p, p.x, 14.27 * s, 6.49)
    walk(p, -13.78 * s, 14.27 * s, 6.49)
    climb(
      p,
      mounts.find((l) => l.x === -13.78 * s),
    )
    walk(p, p.x, 10.79 * s, 14.78)
    walk(p, -7.6, 10.79 * s, 14.78)
    walk(p, -7.6, -10.79 * s, 14.78)
    walk(p, 20.43 * s, -10.79 * s, 14.78)
  }
})

test('Breakwater quay access reaches either Customs office without a jump', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, 'breakwater')
    walk(p, p.x, 24.95 * s, 0)
    walk(p, -18.6 * s, 24.95 * s, 0)
    walk(p, -18.6 * s, 8.42 * s, 3.1)
    walk(p, -13.75 * s, 8.42 * s, 3.1)
    walk(p, -13.75 * s, 15.3 * s, 3.1)
    walk(p, -10.33 * s, 15.3 * s, 3.1)
  }
})

test('Breakwater stack ladders offer a second ascent from armor', () => {
  for (const s of [1, -1]) {
    const p = { ...spawn(0, 'breakwater'), x: 0, z: 0 }
    const mounts = maps.breakwater.ladders
    walk(p, 0, -3.1 * s, 0)
    walk(p, 3.65 * s, -3.1 * s, 0)
    climb(
      p,
      mounts.find((l) => l.x === 3.65 * s && l.bottom === 0),
    )
    walk(p, p.x, 7.95 * s, 5.7)
    climb(
      p,
      mounts.find((l) => l.x === 3.65 * s && l.bottom !== 0),
    )
    walk(p, p.x, 10.82 * s, 14.78)
  }
})

test('The crane girders cannot shoot directly into either start row', () => {
  const starts = new Game('breakwater', 4).players
  for (const s of [1, -1])
    for (const x of [20.43, 13.78, 7.6, 3.65, 0, -7.6, -13.78, -20.43]) {
      const p = { ...spawn(0, 'breakwater'), x: s * x, y: 14.78, z: s * 10.8 }
      for (const q of starts) {
        const delta = [q.x - p.x, q.y - p.y, q.z - p.z]
        const dir = delta.map((v) => v / Math.hypot(...delta))
        assert.equal(trace(p, q, dir).hit, false, 'exposed start ' + q.seat)
      }
    }
})

test('The Breakwater skylights are solid over the spawn and flush with the roof', () => {
  for (const s of [-1, 1]) {
    const p = { ...spawn(0, 'breakwater'), x: -2.01 * s, z: 24.82 * s }
    const hit = trace(p, null, [0, 1, 0])
    assert(Math.abs(hit.point[1] - 3.48) < 1e-5)
    p.y = 3.84
    walk(p, -2.01 * s, 27.2 * s, 3.84)
  }
})

test('A jump at the roof markings reaches the crane basket from either Customs office', () => {
  for (const s of [-1, 1]) {
    const p = {
      ...spawn(0, 'breakwater'),
      x: -10.63 * s,
      y: 6.49,
      z: 12.64 * s,
      yaw: (-s * Math.PI) / 2,
    }
    for (let t = 0; t < 30 && p.x * s < -9.135; t++) move(p, 1)
    p.yaw += 0.4
    move(p, 17)
    for (let t = 0; t < 50 && !p.on; t++) move(p, 1)
    assert.equal(p.y, 5.72)
    assert(p.on)
    walk(p, -4.31 * s, 10.67 * s, 5.72)
  }
})
