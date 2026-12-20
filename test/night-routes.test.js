import assert from 'node:assert/strict'
import test from 'node:test'
import { graph } from '../bot-navigation.js'
import { Game } from '../game.js'
import { move, spawn, trace } from '../public/arena.js'
import { footing } from '../public/footing.js'
import { maps } from '../public/maps.js'
import { climb, walkTo } from './route-controls.js'

for (const id of ['hollow', 'blackout', 'noel']) {
  const map = maps[id]
  test(map.name + ' has clear approaches and a full stride beyond each ladder', () => {
    for (const l of map.ladders) {
      const p = { ...spawn(0, id), x: l.x - 0.94 * l.dx, z: l.z - 0.94 * l.dz, y: l.bottom }
      move(p, 0)
      assert.equal(p.y, l.bottom, l.name)
      climb(p, l)
      walkTo(p, l.x + 0.86 * l.dx, l.z + 0.86 * l.dz, l.top)
    }
  })
  test(map.name + ' screens all eight starts from elevated routes even after a breach', () => {
    const { players } = new Game(id, 4)
    const health = map.boards?.map(() => 0)
    let count = 0
    for (const { x, y, z } of graph(id).points) {
      if (y <= map.deck.top) continue
      const a = { ...spawn(0, id), x, y, z }
      for (const b of players) {
        const v = [b.x - x, b.y - y, b.z - z]
        assert.equal(
          trace(
            a,
            b,
            v.map((n) => n / Math.hypot(...v)),
            health,
          ).hit,
          false,
          'exposed seat ' + b.seat + ' from ' + [x, y, z],
        )
      }
      count++
    }
    assert(count > 80, 'sampled the entire raised route')
  })
}

test('Hollow links both stairs above the ballroom with clear sight of the organ portrait', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, 'hollow'),
      s = seat ? -1 : 1
    walkTo(p, p.x, 10 * s, 0)
    walkTo(p, -8.2 * s, 10 * s, 0)
    walkTo(p, -8.2 * s, -1.41, 1.75)
    climb(p, maps.hollow.ladders[seat])
    walkTo(p, -4.78 * s, -1.41, 4.16)
    walkTo(p, -4.78 * s, -5.15, 4.16)
    walkTo(p, 0, -5.15, 4.16)
    assert(Math.abs(trace(p, null, [0, 0, -1]).point[2] + 6.7) < 0.001)
    walkTo(p, 4.78 * s, -5.15, 4.16)
    walkTo(p, 4.78 * s, -1.41, 4.16)
    walkTo(p, 7.19 * s, -1.41, 4.16)
  }
})

test('Blackout lets either team reach the operating room balcony from the ward', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, 'blackout'),
      s = seat ? -1 : 1
    walkTo(p, p.x, s * 14.31, 0)
    walkTo(p, -6.05, s * 14.31, 0)
    walkTo(p, -6.05, s * 10.42, 0)
    walkTo(p, -7.35, s * 10.42, 0)
    climb(
      p,
      maps.blackout.ladders.find((l) => l.z * s > 9),
    )
    walkTo(p, -7.35, 3.42, 2.53)
    walkTo(p, -10.69, 3.42, 2.53)
    walkTo(p, -7.35, 3.42, 2.53)
    walkTo(p, -7.35, -7.08, 2.53)
  }
})

function openHalf(p, dx, health) {
  const sight = () => trace(p, null, [dx, 0, 0], health)
  const first = sight()
  const boards = maps[p.map].boards
  const b = boards[first.board]
  assert.ok(b)
  health[first.board] = 0
  assert.ok(sight().distance > first.distance + 0.3)
  for (const [i, part] of boards.entries()) if (part.x === b.x && part.z === b.z) health[i] = 0
  assert.equal(health.filter((h) => h === 0).length, 3)
}

test('Blackout isolation bay and the drop into the ward open by separate breaches', () => {
  for (const [z, dx] of [
    [-6.61, -1],
    [-0.94, 1],
  ]) {
    const health = maps.blackout.boards.map(() => 3)
    const p = { ...spawn(0, 'blackout'), x: -7.36, y: 2.53, z }
    openHalf(p, dx, health)
    if (dx < 0) walkTo(p, -10.85, z, 2.53, health)
    else {
      p.yaw = -Math.PI / 2
      for (let i = 0; i < 45; i++) move(p, 1, undefined, health)
      for (let i = 0; i < 30; i++) move(p, 0, undefined, health)
      assert(p.on && p.y === 0 && p.x > -5.2)
      assert.equal(footing('blackout', p), 'tile')
    }
  }
})

test('Noël parcel steps and both platform ladders feed the same walk-through carriage', () => {
  const p = spawn(1, 'noel')
  walkTo(p, p.x, -18.95, 0)
  walkTo(p, -14.67, -18.95, 0)
  walkTo(p, -14.67, -0.52, 0)
  walkTo(p, -11.8, -0.52, 0)
  const south = [
    [-11.8, 6.54],
    [-9.55, 6.54],
    [-9.55, 2.55],
  ]
  const north = [
    [-9.55, 0],
    [-9.55, -6.64],
  ]
  for (const [x, z] of [...south, ...north]) walkTo(p, x, z, 4.66)
  for (const [x, z] of [...south].reverse()) walkTo(p, x, z, 4.66)
  walkTo(p, -11.8, -0.52, 0)
  for (const [i, l] of maps.noel.ladders.entries()) {
    const q = { ...spawn(0, 'noel'), x: l.x - 0.94 * l.dx, z: l.z }
    climb(q, l)
    walkTo(q, -9.55, l.z, 4.66)
    walkTo(q, -9.55, i ? -6.64 : 2.55, 4.66)
  }
})

test('Footing follows the actual upper surface and switches back underneath', () => {
  for (const [id, x, y, z, top, below] of [
    ['hollow', 0, 4.16, -5.42, 'wood', 'wood'],
    ['blackout', -7.37, 2.53, 0, 'metal', 'tile'],
    ['noel', -9.08, 4.66, 0, 'wood', 'snow'],
    ['canopy', 0, 5.94, -5.12, 'wood', 'concrete'],
    ['canopy', 2.16, 3.24, -8.13, 'metal', 'concrete'],
    ['summit', 1.1, 3.6, -9.225, 'metal', 'concrete'],
  ]) {
    assert.equal(footing(id, { x, y, z }), top)
    assert.equal(footing(id, { x, y: 0, z }), below)
  }
  for (const b of maps.noel.stairs)
    assert.equal(footing('noel', { x: b.x, z: b.z, y: b.y + b.h }), 'wood')
})
