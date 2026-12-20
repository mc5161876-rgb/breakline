import assert from 'node:assert/strict'
import test from 'node:test'
import { climb, walkTo } from './route-controls.js'
import { graph, navigator } from '../bot-navigation.js'
import { Game } from '../game.js'
import { move, spawn, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'

// Each route starts at the real spawn and keeps the same player through
// stairs, upper passages and ladders. Move in the local frame of that seat.
function walk(p, x, z, height, boards) {
  const side = p.seat ? -1 : 1
  walkTo(p, x * side, z * side, height, boards)
}
function protectedStarts(id, samples) {
  const players = new Game(id, 4).players
  for (const s of [-1, 1])
    for (const [x, y, z] of samples) {
      const a = { ...spawn(0, id), x: x * s, y, z: z * s }
      for (const b of players) {
        const delta = [b.x - a.x, b.y - a.y, b.z - a.z]
        const dir = delta.map((n) => n / Math.hypot(...delta))
        assert.equal(
          trace(a, b, dir).hit,
          false,
          id + ' exposed start ' + b.seat + ' at ' + [a.x, a.y, a.z],
        )
      }
    }
}

for (const id of ['summit', 'canopy']) {
  test(id + ' ladder mounts and exits are clear and solid', () => {
    for (const l of maps[id].ladders) {
      const p = { ...spawn(0, id), x: l.x - l.dx * 0.94, y: l.bottom, z: l.z - l.dz * 0.94 }
      move(p, 0)
      assert.equal(p.y, l.bottom, l.name + ' approach')
      climb(p, l)
      walk(p, l.x + l.dx * 0.78, l.z + l.dz * 0.78, l.top)
    }
  })
}

test('Summit stairs feed the armor bridge, operations booth and both upper cabins', () => {
  for (const seat of [0, 1])
    for (const path of ['bridge', 'booth', 'cabin', 'west']) {
      const p = spawn(seat, 'summit')
      walk(p, 0.48, 23, 0)
      walk(p, 0.48, 11.42, 3.6)
      if (path === 'booth') {
        walk(p, -0.82, 11.42, 3.6)
        walk(p, -0.82, 8.78, 3.6)
        walk(p, 2.11, 8.78, 3.6)
      } else if (path === 'bridge') {
        walk(p, 1.84, 11.42, 3.6)
        p.pitch = -0.5 // Pass under the boarding ladder.
        walk(p, 1.84, 0, 3.6)
        walk(p, 0, 0, 3.6)
      } else if (path === 'cabin') {
        walk(p, 2.12, 11.42, 3.6)
        climb(
          p,
          maps.summit.ladders.find((l) => l.x === (seat ? -2.12 : 2.12)),
        )
        walk(p, 1.85, 9.21, 7.05)
        walk(p, 1.85, 0, 7.05)
        walk(p, -1.85, 0, 7.05)
        walk(p, -1.85, -8.8, 7.05)
      } else {
        walk(p, -4.06, 11.42, 3.6)
        walk(p, -4.06, 7.18, 3.6)
        walk(p, -12.38, 7.18, 3.6)
      }
    }
})

test('Summit ticket halls have continuous foot access from both seats to the underpass', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, 'summit')
    for (const [x, z] of [
      [-4, 9.04],
      [-1.1, 9.04],
      [-1.1, 0],
      [0, 0],
    ])
      walk(p, x, z, 0)
  }
})

test('Summit awnings shield all eight starts from both cars and the high platforms', () => {
  protectedStarts('summit', [
    [1.85, 7.05, 2.2],
    [1.85, 7.05, -4.6],
    [-2.71, 7.05, 9.24],
    [1.85, 7.05, 9.85],
  ])
})

test('Canopy connects its upper loop by both flights and the lookout ladders', () => {
  for (const seat of [0, 1])
    for (const path of ['stairs', 'ladder']) {
      const p = spawn(seat, 'canopy')
      if (path === 'stairs') {
        walk(p, -2.6, 17, 0)
        walk(p, -13.35, 17, 0)
        walk(p, -13.35, 4.53, 2.65)
        walk(p, -5.13, 4.53, 5.94)
      } else {
        const local = (x) => maps.canopy.ladders.find((l) => l.x === (seat ? -x : x))
        walk(p, 0.27, 17, 0)
        walk(p, 0.27, 11.07, 0)
        climb(p, local(0.27))
        walk(p, 0.27, 9.15, 3.24)
        walk(p, -3.47, 9.15, 3.24)
        climb(p, local(-3.47))
        walk(p, -3.47, 5.12, 5.94)
      }
      for (const [x, z] of [
        [-5.12, 5.12],
        [5.12, 5.12],
        [5.12, -5.12],
        [-5.12, -5.12],
        [-5.12, 5.12],
      ])
        walk(p, x, z, 5.94)
      walk(p, -5.12, 4.53, 5.94)
      walk(p, -13.35, 4.53, 2.65)
    }
})

test('Canopy has three distinct street routes including two open interiors', () => {
  for (const seat of [0, 1])
    for (const path of ['nursery', 'orchid', 'court']) {
      const p = spawn(seat, 'canopy')
      if (path === 'nursery') {
        for (const [x, z] of [
          [-3.91, 14],
          [-3.91, 7.98],
          [-0.3, 7.98],
          [-0.3, 0],
          [0, 0],
        ])
          walk(p, x, z, 0)
      } else if (path === 'orchid') {
        for (const [x, z] of [
          [-2.6, 17],
          [9.17, 17],
          [9.17, 8],
          [7, 8],
          [7, -17],
        ])
          walk(p, x, z, 0)
      } else {
        for (const [x, z] of [
          [-2.6, 17],
          [-7, 17],
          [-7, 0],
          [0, 0],
          [7, 0],
          [7, -17],
        ])
          walk(p, x, z, 0)
      }
    }
})

test('Canopy pergolas screen all eight starts from treetop firing angles', () => {
  protectedStarts('canopy', [
    [5.12, 5.94, 5.12],
    [-5.12, 5.94, 0],
    [0, 5.94, 5.12],
    [-4.13, 5.94, 7.46],
  ])
})

for (const [id, x, z] of [
  ['summit', 3.24, 9.085],
  ['canopy', 0.99, 7.66],
]) {
  test(
    id + ' breach opens sight at eye height, passage only after removing the full column',
    () => {
      const { boards } = maps[id]
      const health = boards.map(() => 3)
      const p = { ...spawn(0, id), x: x + 1.01, z, yaw: Math.PI / 2 }
      const target = { ...spawn(1, id), x: x - 1.16, z }
      const sight = () => trace(p, target, [-1, 0, 0], health)
      const first = sight()
      assert.equal(first.hit, false)
      assert.ok(Number.isInteger(first.board))
      health[first.board] = 0
      assert.equal(sight().hit, true)
      for (let t = 0; t < 22; t++) move(p, 1, undefined, health)
      assert(p.x > x + 0.32)
      for (const [i, b] of boards.entries())
        if (b.x === x && Math.abs(b.z - z) < 0.005) health[i] = 0
      assert.equal(health.filter((v) => !v).length, 3)
      walk(p, x - 1.05, z, 0, health)
    },
  )
}

for (const [id, x, y, z] of [
  ['summit', -1.85, 7.05, -2.25],
  ['canopy', 3, 5.94, -7.15],
]) {
  test(
    id + ' bots resolve both ladder endpoints and walk to the far upper room from either start',
    () => {
      const grid = graph(id)
      for (const ladder of maps[id].ladders) {
        const mount = grid.mounts.get(ladder)
        assert.ok(
          mount && grid.reachable.has(mount.lower) && grid.reachable.has(mount.upper),
          ladder.name,
        )
      }
      for (const seat of [0, 1]) {
        const p = spawn(seat, id),
          side = seat ? -1 : 1
        const destination = grid.nearest({ x: side * x, y, z: side * z })
        const drive = navigator(id)
        for (let tick = 0; tick < 1000; tick++) {
          const command = drive.follow(p, destination)
          if (!command) break
          p.yaw = command.yaw
          p.pitch = command.pitch
          move(p, command.k)
        }
        assert(p.on && p.y === y)
        assert(Math.hypot(p.x - destination.x, p.z - destination.z) < 0.3)
      }
    },
  )
}
