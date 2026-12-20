import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { eye, move, spawn, trace } from '../public/arena.js'
import { maps } from '../public/maps.js'
import { cabLevel } from '../public/spillway.js'
import { viewsFor } from '../public/views.js'
import { climb, walkTo } from './route-controls.js'

const id = 'spillway'
const map = maps[id]
const open = map.boards.map(() => 0)
const start = () => spawn(0, id)
function shoot(p, q, height = eye) {
  const v = [q.x - p.x, q.y + height - p.y - eye, q.z - p.z]
  const d = Math.hypot(...v)
  return trace(
    p,
    q,
    v.map((n) => n / d),
    open,
    true,
  )
}
test('Both pump stations are accessible from either ramp without widening the yard', () => {
  assert.equal(map.width, 28)
  assert.equal(map.depth, 38)
  assert.equal(map.ladders.length, 4)
  for (const l of map.ladders) {
    const p = { ...start(), x: l.x, y: l.bottom, z: l.z - 0.86 * l.dz }
    move(p, 0)
    assert.equal(p.y, l.bottom)
    climb(p, l)
    const middle = -Math.sign(p.x) * 0.9
    walkTo(p, l.x, middle, cabLevel)
    p.yaw = (Math.sign(p.x) * Math.PI) / 2
    const hit = trace(p)
    assert.equal(map.boards[hit.board]?.glass, true, l.name)
    assert(trace(p, null, undefined, open).distance > 15, l.name)
    const other = map.ladders.find((r) => r.x === l.x && r !== l)
    walkTo(p, other.x, other.z + 0.36 * other.dz, cabLevel)
    p.yaw = Math.atan2(-other.dx, -other.dz)
    p.pitch = -0.55
    for (let i = 0; i < 70 && p.y > 2; i++) move(p, 2)
    assert.equal(p.y, 2)
    assert.ok(p.on)
  }
})
test('Overhead plant blocks both cabins from all eight starts, even after the panes are gone', () => {
  const { players } = new Game(id, 4)
  let clear = 0
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 9; i++)
      for (let j = 0; j <= 6; j++) {
        const p = { ...start(), x: s * (-12.1 + i * 0.23), y: cabLevel, z: s * (0.21 + j * 0.23) }
        move(p, 0)
        assert.equal(p.y, cabLevel)
        for (const q of players)
          for (const h of [0.08, 0.93, eye]) {
            assert.equal(shoot(p, q, h).hit, false, [p.x, p.z, q.seat, h].join(' '))
          }
        if (shoot(p, { ...start(), x: -s * 5.3, z: 0 }).hit) clear++
      }
  }
  assert.ok(clear > 0, 'watch the yard from a broken side window')
})
test('Spillway tour stops have real footing and a clear view', () => {
  for (const { name, x, y, z, yaw, pitch } of viewsFor(id)) {
    const p = { ...start(), x, y: y - eye, z, yaw, pitch }
    for (let n = 0; n < 18; n++) move(p, 0)
    assert(Math.abs(p.y + eye - y) < 0.001 && p.on, name)
    assert(trace(p).distance > 0.9, name)
  }
})
