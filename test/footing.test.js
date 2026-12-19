import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, spawn } from '../public/arena.js'
import { duelDefaults, stepPlayer } from '../public/duel.js'
import { footing } from '../public/footing.js'
import { maps } from '../public/maps.js'

const at = (map, x, z, y = 0) => footing(map, { x, y, z })
const yard = (x, z, y = 0) => at('highline', x, z, y)
const both = [-1, 1]

test('Spillway drain channels, steps and utility hatches are distinct from the slab', () => {
  for (const s of both) {
    assert.equal(at('spillway', s * 7.36, 0), 'metal')
    assert.equal(at('spillway', s * 7.22, 0), 'concrete')
    assert.equal(at('spillway', s * 7.36, 18.1), 'concrete')
    assert.equal(at('spillway', s * 7.36, -s * 14.9), 'concrete', 'drain covered by pump')
    assert.equal(at('spillway', -s * 2.55, s * 9, 0.52), 'metal')
    assert.equal(at('spillway', -s * 5.2, s * 6.35, 1.06), 'metal')
  }
})

test('Mercato’s bridge, lower arcade, ramps and plaza are tiled with six inset grates', () => {
  const map = maps.mercato
  assert.equal(at(map.id, 0, 0), 'tile')
  assert.equal(at(map.id, 0, 0, map.deck.top), 'tile')
  for (const s of both) {
    const x = s * 7.1,
      z = s * 8
    assert.equal(at(map.id, x, z, ground(x, z, 0, map.id)), 'tile')
    assert.equal(at(map.id, s * 3.85, s * 8.1, 1.12), 'wood')
    assert.equal(at(map.id, s * 8.44, -s * 1.85, map.deck.top + 1.08), 'wood')
    for (const [u, v] of [
      [4.93, 11.6],
      [-4.53, 3.54],
      [10.72, -0.86],
    ]) {
      assert.equal(at(map.id, s * u, s * v), 'metal')
      assert.equal(at(map.id, s * u + 0.28, s * v), 'tile')
    }
  }
})

test('Highline rails and clips sit above the sleepers, ballast and siding slab', () => {
  for (const s of both) {
    const rail = (x, z) => yard(s * x, s * z)
    assert.equal(rail(5.45, 0.3), 'metal')
    assert.equal(rail(6.89, 0.3), 'metal')
    assert.equal(rail(5.6, -0.02), 'metal')
    assert.equal(rail(5.6, 0.3), 'gravel')
    assert.equal(rail(6.17, 2.54), 'wood')
    assert.equal(rail(6.17, 2.86), 'gravel')
    assert.equal(rail(7.43, 2.54), 'gravel')
    assert.equal(rail(7.46, 2.54), 'concrete')
    assert.equal(rail(0.83, -12.34), 'concrete', 'old siding is clear')
    assert.equal(rail(2.08, -12.34), 'metal')
    assert.equal(rail(3.52, -12.34), 'metal')
    assert.equal(rail(2.8, -12.34), 'wood')
    assert.equal(rail(2.8, -12.56), 'concrete')
    assert.equal(rail(2.8, 12.34), 'concrete', 'rotated siding only')
    assert.equal(rail(2.08, -5.1), 'concrete', 'no hidden rail through the boxcar')
  }
})

test('snow occurs only on the four outer Highline corners, with cargo on top', () => {
  const approach = { x: 12.35, z: 18.37, y: 0, yaw: Math.PI, vz: 5.6 }
  assert.equal(footing('highline', approach, 1), 'snow', 'a toe at the container stays in snow')
  for (const s of both) {
    for (const t of both) {
      assert.equal(yard(s * 16, t * 19), 'snow')
      assert.equal(yard(s * 8, t * 18), 'concrete')
      assert.equal(yard(s * 7.5, t * 19), 'concrete')
    }
    assert.equal(yard(s * 12.35, s * 19.8, 2.75), 'metal')
    assert.equal(yard(s * 15.95, -s * 3.75, 3.65), 'wood')
    assert.equal(yard(s * 5.24, s * 2.22, 1.12), 'wood', 'crate supports a player on its lip')
    assert.equal(yard(s * 5.33, s * 2.22), 'gravel')
  }
})

test('foot index, facing and stride put the actual contact on the correct side of a seam', () => {
  for (const yaw of [0, Math.PI]) {
    const p = Object.freeze({ x: 7.2, z: 0, y: 0, yaw, vz: yaw ? 5.6 : -5.6 })
    for (const foot of [0, 1, 2, 3]) {
      const toward = (foot % 2 === 0) !== !!yaw
      assert.equal(footing('spillway', p, foot), toward ? 'metal' : 'concrete')
    }
    assert.equal(footing('spillway', p), 'concrete')
  }
  for (const walk of [true, false]) {
    const p = { x: 6.17, y: 0, z: 2.86, vz: walk ? -2.52 : -5.6, walk, gait: 8 * Math.PI }
    assert.equal(footing('highline', p, 8), 'wood')
    assert.equal(footing('highline', p), 'gravel', 'two-foot landing uses centre')
  }
})

test('an ascent crosses from a concrete ramp to metal only at a visible raised flat', () => {
  for (const [map, x] of [
    ['spillway', 8.9],
    ['highline', 14.55],
  ]) {
    const { flat, end, top } = maps[map].deck
    for (const s of both) {
      assert.equal(at(map, x, s * flat, top), 'metal')
      assert.equal(at(map, x, s * flat, 0), 'concrete')
      const z = s * (flat + 0.1)
      assert.equal(at(map, x, z, ground(x, z, 0, map)), 'concrete')
    }
    for (const key of [1, 33]) {
      const p = { ...spawn(0, map), x, z: end + 0.6, bloom: 0 }
      const contacts = []
      const rules = { ...duelDefaults, speed: 5.6 }
      for (let tick = 0; tick < 400 && p.z > flat - 2; tick++) {
        const previous = p.gait
        stepPlayer(p, key, rules)
        const foot = Math.floor(p.gait / Math.PI)
        if (!previous || foot !== Math.floor(previous / Math.PI)) {
          const material = footing(map, p, foot)
          if (material !== contacts.at(-1)) contacts.push(material)
        }
      }
      assert.deepEqual(contacts, ['concrete', 'metal'])
    }
  }
})
