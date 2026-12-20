import assert from 'node:assert/strict'
import test from 'node:test'
import { ladderAt, move, spawn } from '../public/arena.js'
import { actionHint } from '../public/context-hint.js'
import { roomDefaults, stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'

function runner(id, { x, z, dx, dz, bottom }, gap, knife = false) {
  const speed = roomDefaults.speed * (knife ? 1 + roomDefaults.knifeBoost / 100 : 1)
  return {
    ...spawn(0, id),
    x: x - dx * gap,
    z: z - dz * gap,
    y: bottom,
    yaw: Math.atan2(-dx, -dz),
    vx: dx * speed,
    vz: dz * speed,
    knife,
    bloom: 0,
  }
}

const label = (p, boards, touch = false) => actionHint(p, boards, () => 'W', touch, false, false)
const outer = maps.highline.ladders.find(
  (l) => l.name === 'Signal bridge' && l.x > 0 && l.bottom > 0,
)

test('walking forward catches every ladder without aiming up and looking around stays attached', () => {
  for (const m of Object.values(maps))
    for (const l of m.ladders ?? [])
      for (const knife of [false, true]) {
        const p = runner(m.id, l, 1.17, knife)
        const lane = m.id + ' ' + l.name
        p.pitch = knife ? -0.2 : 0
        const step = () => stepPlayer(p, 1, roomDefaults, knife)
        for (let i = 0; i < 12 && !p.climbing; i++) step()
        assert(p.climbing, lane)
        p.yaw += Math.PI
        p.pitch = -0.75
        const count = Math.ceil(((l.top - l.bottom) * 60) / 3.85)
        for (let t = 0; t < count + 12 && p.y < l.top; t++) step()
        assert(p.on && p.y === l.top, lane)
      }
})

test('angled approaches catch even on the last stride', () => {
  for (const gap of [0.63, 0.12, 0.04])
    for (const turn of [-0.82, 0.82]) {
      const p = runner('highline', outer, gap)
      p.yaw += turn
      p.z += Math.sign(turn) * 0.35
      p.vx = -Math.sin(p.yaw) * 5.6
      p.vz = -Math.cos(p.yaw) * 5.6
      move(p, 1)
      assert(p.climbing)
    }
})

test('give a running player time to react without reaching farther', () => {
  for (const knife of [false, true]) {
    const p = runner('highline', outer, 2.1, knife)
    assert.equal(label(p), 'Signal bridge   /   W to climb')
    assert.match(label(p, null, true), /Forward to climb/)
    assert.equal(ladderAt(p), undefined)
    assert.equal(label({ ...p, yaw: p.yaw + 1.25 }), undefined)
    assert.equal(label({ ...p, on: false }), undefined)
    p.pitch = -0.6
    for (let t = 0; t < 17; t++) stepPlayer(p, 1, roomDefaults, knife)
    assert(!p.climbing)
    p.pitch = 0
    for (let t = 0; t < 8; t++) {
      const predicted = JSON.parse(JSON.stringify(p))
      const { x, z } = p
      stepPlayer(p, 1, roomDefaults, knife)
      stepPlayer(predicted, 1, roomDefaults, knife)
      assert(p.climbing)
      assert(Math.hypot(p.x - x, p.z - z) < 0.091)
      assert.deepEqual(predicted, p)
    }
  }
})

test('running through, dodging, jumping and approaching from behind stay free', () => {
  const p = runner('highline', outer, 0.8)
  p.pitch = -0.6
  for (let i = 0; i < 14; i++) move(p, 1)
  assert(p.x < outer.x - 0.4 && p.y === outer.bottom && !p.climbing)
  for (const [k, patch] of [
    [1, { x: outer.x - 0.01 }],
    [1, { yaw: p.yaw + 1.2 }],
    [1, { vx: 1.2 }],
    [1, { on: false, vy: -0.2 }],
    [1, { z: outer.z + 0.55 }],
    [1 | 16, {}],
    [1 | 4, {}],
    [1 | 8, {}],
  ]) {
    const q = { ...runner('highline', outer, 0.12), pitch: 0.5, ...patch }
    move(q, k)
    assert(!q.climbing)
  }
})

test('a nearer closed shutter takes priority over the ladder behind it', () => {
  // Isolate one intact breach in front of a real approach. Opening it
  // exposes the ladder without changing the map used by other matches.
  const id = Symbol('screened ladder')
  const board = { x: outer.x + 0.88, y: outer.bottom, z: outer.z, w: 0.12, d: 1.8, h: 2.3 }
  const base = maps.highline
  maps[id] = { ...base, boards: [board], obstacles: [...base.boxes, board] }
  try {
    const p = runner(id, outer, 1.86)
    assert.match(label(p, [1]), /Breach boards/)
    assert(label(p, [0])?.includes(outer.name))
    p.pitch = 0.6
    for (let t = 0; t < 30; t++) stepPlayer(p, 1, roomDefaults, false, [1])
    assert(!p.climbing && p.x > board.x && p.on)
    for (let t = 0; t < 12; t++) stepPlayer(p, 1, roomDefaults, false, [0])
    assert(p.climbing)
  } finally {
    delete maps[id]
  }
})
