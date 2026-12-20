import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { move, spawn, trace } from '../public/arena.js'
import { houseLevel, orchidLevel, ringLevel } from '../public/canopy-houses.js'
import { roomDefaults, stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { crouchBit, crouchTicks, eyeHeight } from '../public/stance.js'
import { boardHP, damagePanel } from '../public/vault-panels.js'
import { climb, walkTo } from './route-controls.js'

const map = maps.canopy
const health = () => map.boards.map(() => boardHP)
const face = (seat) => (seat ? -1 : 1)
const entrance = (s, name) => map.ladders.find((l) => l.x * s > 0 && l.name === name)
function player(s, x, y, z) {
  return { ...spawn(s > 0 ? 0 : 1, map.id), x: x * s, y, z: z * s }
}
function shoot(p, q, boards, h) {
  const aim = h == null ? headCenter(q) : { ...q, y: q.y + h }
  const d = [aim.x - p.x, aim.y - p.y - eyeHeight(p), aim.z - p.z]
  const r = Math.hypot(...d)
  return trace(
    p,
    q,
    d.map((a) => a / r),
    boards,
  )
}

test('Canopy links both Orchid roofs to the upper walk without a jump, in either direction', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, map.id),
      s = face(seat)
    const walk = ([x, z, y = 0]) => walkTo(p, x * s, z * s, y)
    for (const stop of [
      [-2.6, 17],
      [7, 17],
      [7, 13.36],
    ])
      walk(stop)
    climb(p, entrance(s, 'Orchid roof'))
    const path = [
      [9.16, 13.29, orchidLevel],
      [14.11, 13.29, houseLevel],
      [14.11, 10.29, houseLevel],
      [11.77, 10.29, houseLevel],
      [11.5, 5.14, houseLevel],
      [8.85, 5.14, houseLevel],
      [5.17, 5.14, ringLevel],
    ]
    path.forEach(walk)
    path.reverse().forEach(walk)
  }
})

test('Canopy lets a crouched runner climb, duck at each landing and back down', () => {
  for (const s of [-1, 1])
    for (const name of ['Potting bench', 'Orchid roof']) {
      const { x, z, dx, dz, bottom, top } = entrance(s, name)
      const p = {
        ...spawn(0, map.id),
        x: x - dx * 0.72,
        z: z - dz * 0.72,
        y: bottom,
        pitch: 0.58,
        yaw: Math.atan2(-dx, -dz),
        bloom: 0,
      }
      const tick = (k) => stepPlayer(p, k | crouchBit, roomDefaults, false)
      for (let j = 0; j < crouchTicks; j++) tick(0)
      assert.equal(p.crouch, 1)
      for (let j = 0; j < 160 && p.y < top; j++) tick(1)
      assert(p.on && p.y === top && !p.climbing)
      assert.equal(p.crouch, 0)
      for (let j = 0; j < crouchTicks + 3; j++) tick(j < 8 ? 1 : 0)
      assert(p.on && p.crouch === 1 && p.y === top)
      p.pitch = -0.67
      for (let j = 0; j < 180 && p.y > bottom; j++) tick(2)
      assert(p.on && p.y === bottom && !p.climbing)
    }
})

test('Canopy opens a full-height entry at the potting bench through one column of timber', () => {
  for (const seat of [0, 1]) {
    const p = spawn(seat, map.id),
      s = face(seat),
      boards = health()
    for (const [x, z, y] of [
      [-2.6, 17, 0],
      [13.35, 17, 0],
      [13.35, 3.1, 2.65],
      [14.17, 3.1, 2.65],
    ])
      walkTo(p, x * s, z * s, y, boards)
    climb(p, entrance(s, 'Potting bench'))
    walkTo(p, 14.33 * s, 4.79 * s, houseLevel, boards)
    const q = player(s, 14.33, houseLevel, 6.68)
    const first = shoot(p, q, boards)
    assert(!first.hit && Number.isInteger(first.board))
    assert(!map.boards[first.board].glass)
    damagePanel(boards, map.boards, first.board, boardHP)
    assert(shoot(p, q, boards).hit)
    p.yaw = s > 0 ? Math.PI : 0
    for (let j = 0; j < 23; j++) move(p, 1, undefined, boards)
    assert(p.z * s < 5.25)
    damagePanel(boards, map.boards, first.board, 1, true)
    assert.equal(boards.filter((h) => !h).length, 3)
    walkTo(p, 14.33 * s, 6.68 * s, houseLevel, boards)
  }
})

test('Canopy glass controls the ring angle and the bench protects a crouched head', () => {
  for (const s of [-1, 1]) {
    const p = player(s, 11.31, houseLevel, 8.23),
      q = player(s, 5.1, ringLevel, 5.4)
    const boards = health()
    const first = shoot(p, q, boards)
    assert(!first.hit && map.boards[first.board]?.glass)
    damagePanel(boards, map.boards, first.board, 1)
    assert.equal(boards.filter((h) => !h).length, 6)
    assert(shoot(p, q, boards).hit && shoot(q, p, boards).hit)
    const a = player(s, 13.22, houseLevel, 6.204)
    const b = player(s, 13.22, houseLevel, 8.49)
    assert(shoot(a, b, boards).hit)
    b.crouch = 1
    assert(!shoot(a, b, boards).hit)
  }
})

test('Canopy retains the running jump from the ring corner to Orchids', () => {
  for (const s of [-1, 1]) {
    const p = player(s, 5.3, ringLevel, 5.19)
    p.yaw = Math.atan2(-2.3 * s, -3.19 * s)
    for (let t = 0; t < 84; t++) move(p, t === 13 ? 17 : 1)
    assert(p.on && p.y === orchidLevel)
    walkTo(p, 9.17 * s, 13.24 * s, orchidLevel)
  }
})

test('Canopy screens every start from the new stairs, windows and bridge with all panels gone', () => {
  const { players } = new Game(map.id, 4)
  const open = health().fill(0)
  for (const s of [-1, 1])
    for (const [x, y, z] of [
      [8.09, orchidLevel, 13.18],
      [10.52, orchidLevel, 9.61],
      [10.42, 3.736, 13.86],
      [14.14, houseLevel, 4.85],
      [13.89, houseLevel, 6.65],
      [11.47, houseLevel, 5],
      [8.67, houseLevel, 5.46],
      [7.32, 6.12, 6.41],
      [6.65, ringLevel, 3.99],
    ]) {
      const p = player(s, x, y, z)
      move(p, 0, undefined, open)
      assert(p.on && Math.abs(p.y - y) < 0.001)
      for (const crouch of [0, 1]) {
        p.crouch = crouch
        for (const q of players)
          for (const h of [0.02, 0.47, 1.09, undefined])
            assert(!shoot(p, q, open, h).hit, 'seat ' + q.seat + ' from ' + [p.x, p.y, p.z])
      }
    }
})
