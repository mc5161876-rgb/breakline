import test from 'node:test'
import assert from 'node:assert/strict'
import { move, eye, trace, spawn } from '../public/arena.js'
import { footSurface } from '../public/footing.js'
import { maps } from '../public/maps.js'
import { damagePanel } from '../public/vault-panels.js'
import { floorBelow, visibleFrom, onPatch } from '../public/utility.js'
import { Game } from '../game.js'

const map = 'solstice',
  ship = maps.solstice
const lower = ship.lowerDeck
function walk(p, x, z, y, boards) {
  for (let n = 0; n < 420; n++) {
    const dx = p.x - x,
      dz = p.z - z
    if (Math.hypot(dx, dz) < 0.064) {
      for (let t = 0; t < 14; t++) move(p, 0, undefined, boards)
      assert(Math.abs(p.y - y) < 1e-6, 'unexpected elevation at ' + [p.x, p.y, p.z])
      return
    }
    p.yaw = Math.atan2(dx, dz)
    move(p, 1, undefined, boards)
    assert(p.on && !p.climbing, 'tripped at ' + [p.x, p.y, p.z])
  }
  assert.fail('stuck at ' + [p.x, p.y, p.z] + ' moving to ' + [x, y, z])
}

test('both crews can reach the other spawn via the machinery aisle without a jump', () => {
  for (const seat of [0, 1]) {
    const s = seat ? -1 : 1,
      p = spawn(seat, map)
    for (const [x, z, y = lower] of [
      [-6, 24.8, 0],
      [-6, 19, 0],
      [-8.5, 19, 0],
      [-8.5, 7.29],
      [0, 7.22],
      [0, -7.22],
      [8.5, -7.29],
      [8.5, -19, 0],
      [6, -19, 0],
      [6, -24.8, 0],
      [1.15, -24.8, 0],
    ])
      walk(p, s * x, s * z, y)
  }
})

test('a full drop, a backstep and a climb land on the correct floor at each escape', () => {
  for (const l of ship.ladders.filter((l) => l.bottom === lower)) {
    const p = {
      ...spawn(0, map),
      x: l.x,
      y: 0,
      z: l.z - l.dz * 0.93,
      yaw: Math.atan2(-l.dx, -l.dz),
    }
    for (let t = 0; t < 60; t++) move(p, 0)
    assert(p.on && p.y === lower)
    assert.deepEqual(footSurface(map, p), { material: 'metal', support: 'plate' })
    p.pitch = 0.66
    for (let t = 0; t < 80 && p.y < 0; t++) move(p, 1)
    assert.equal(p.y, 0)
    assert.equal(footSurface(map, p).material, 'wood')
    p.pitch = -0.56
    for (let t = 0; t < 80 && p.y > lower; t++) move(p, 2)
    assert.equal(p.y, lower)
    walk(p, l.x, l.z - 1.6 * l.dz, lower)
  }
})

test('the deck shields the machinery aisle from gunfire, utility and armor pickup', () => {
  const p = { x: 0, y: lower, z: 0, map }
  assert.equal(floorBelow(map, 0, 1.2, 0), 0)
  assert.equal(floorBelow(map, 0, -1, 0), lower)
  assert(Math.abs(trace(p, null, [0, 1, 0]).point[1] + 0.22) < 1e-6)
  assert(!visibleFrom(p, 1.6, 0, 1.6, 0))
  const fire = { ...p, radius: 2.35 }
  assert(!onPatch(fire, 0, 0, 0))
  assert(onPatch(fire, 0.8, lower, 0.2))
  const game = new Game(map)
  game.connect(0)
  Object.assign(game.players[0], p)
  game.takeArmor()
  assert(game.armorSpot)
  game.players[0].y = 0
  game.takeArmor()
  assert(!game.armorSpot)
  for (const l of ship.ladders.filter((l) => l.bottom === lower)) {
    const z = l.z - 0.92 * l.dz
    assert.equal(floorBelow(map, l.x, eye, z), lower)
    assert(visibleFrom({ ...p, x: l.x, z }, 1.6, l.x, eye, z))
  }
})

test('shattering either lower pane opens a standing angle and leaves a solid crouch sill', () => {
  const panels = ship.panels.filter((p) => p.glass && p.y < 0)
  assert.equal(panels.length, 2)
  for (const b of panels) {
    const s = Math.sign(b.z)
    const p = { ...spawn(0, map), x: b.x, y: lower, z: b.z + s * 1.04 }
    const target = { ...p, z: b.z - s * 1.04, seat: 1 }
    const d = [0, 0, -s],
      hp = ship.boards.map(() => 3)
    const hit = trace(p, target, d, hp)
    assert(!hit.hit && ship.boards[hit.board].glass)
    damagePanel(hp, ship.boards, hit.board, 1, true)
    assert.equal(hp.filter((h) => !h).length, 6)
    assert(trace(p, target, d, hp).hit)
    assert(!trace({ ...p, crouch: 1 }, { ...target, crouch: 1 }, d, hp).hit)
  }
})
