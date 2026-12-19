import { gearName, primaryChoices, primaryId } from '../public/gear-names.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyKick, damageFor, recoverKick, shotBloom } from '../public/balance.js'
import {
  duelDefaults,
  burstSize,
  burstRecoveryTicks,
  shotDirection,
  shotTicks,
} from '../public/duel.js'

function advance(player, ticks) {
  for (let i = 0; i < ticks; i++) recoverKick(player)
}

function burst(style, delay = 150, count = 25) {
  const player = {}
  const interval = shotTicks({ delay }, style)
  return Array.from({ length: count }, () => {
    advance(player, interval)
    applyKick(player, style)
    return [player.recoil, player.recoilYaw]
  })
}

test('three default body hits for Ember and Delta, one for Ridge and Quarry', () => {
  for (const style of ['Ember', 'Delta']) {
    assert.equal(damageFor(style), 34)
    assert.equal(Math.ceil(100 / damageFor(style)), 3)
    for (const base of [10, 25, 50, 100]) assert.equal(damageFor(style, base), base)
  }
  for (const style of ['Ridge', 'Quarry']) {
    assert.equal(damageFor(style), 100)
    assert.equal(damageFor(style, 10), 100)
    const player = {}
    applyKick(player, style)
    assert.ok(player.recoil > 0)
    assert.equal(player.recoilYaw, 0)
    advance(player, shotTicks({ delay: 150 }, style))
    assert.equal(player.recoil, 0)
  }
})

test('Ridge and Quarry spread while stationary until fully scoped', () => {
  for (const style of ['Ridge', 'Quarry']) {
    const pose = { pitch: 0, yaw: 0 }
    const center = shotDirection(pose)
    for (const scoped of [false, undefined, 'true', 1]) {
      const bloom = shotBloom(style, scoped)
      assert.equal(bloom, 10)
      const ray = shotDirection({ ...pose, bloom }, () => 0.5)
      assert.notDeepEqual(ray, center)
    }
    const bloom = shotBloom(style, true)
    assert.equal(bloom, 0)
    assert.deepEqual(shotDirection({ ...pose, bloom }), center)
  }
})

test('hip-fire adds to movement spread without changing scoped movement or rifle accuracy', () => {
  for (const movement of [0, 9, 13.5, 30]) {
    for (const style of ['Ridge', 'Quarry']) {
      const hip = shotBloom(style, false, movement)
      assert.ok(hip > movement)
      if (movement) assert.ok(hip > shotBloom(style))
      assert.equal(shotBloom(style, true, movement), movement)
    }
    for (const style of ['Ember', 'Delta']) {
      assert.equal(shotBloom(style, false, movement), movement)
      assert.equal(shotBloom(style, true, movement), movement)
    }
  }
})

test('Ember accents alternate, Delta opens higher, both sweep predictably after two lifts', () => {
  const ember = burst('Ember')
  const delta = burst('Delta')
  assert.ok(ember[0][0] >= 0.016)
  assert.ok(ember.slice(0, 4).every(([rise], i) => delta[i][0] > rise))
  assert.ok(ember[2][1] * delta[2][1] < 0)
  for (const path of [ember, delta]) {
    assert.equal(path[0][1], 0)
    assert.equal(path[1][1], 0)
    assert.ok(path[0][0] < path[1][0] && path[1][0] < path[2][0])
    assert.ok(path.some(([, yaw]) => yaw > 0.008))
    assert.ok(path.some(([, yaw]) => yaw < -0.008))
  }
  const player = {}
  const beats = ember.slice(0, 4).map(() => {
    advance(player, 9)
    const before = player.recoil
    applyKick(player, 'Ember')
    return player.recoil - before
  })
  assert.ok(beats[0] > beats[1] && beats[1] < beats[2] && beats[2] > beats[3])
})

test('sustained camera paths never freeze, revisit both sides and are repeatable', () => {
  const windows = {
    Delta: [0.1, 0.128, 0.028, 0.045],
    Ember: [0.12, 0.155, 0.038, 0.06],
    Swift: [0.068, 0.09, 0.018, 0.035],
  }
  for (const [style, [min, max, turn, limit]] of Object.entries(windows)) {
    const path = burst(style, duelDefaults.delay, 30)
    assert.deepEqual(path, burst(style, duelDefaults.delay, 30))
    assert.ok(path[8][0] > path[4][0] && path[4][0] > path[1][0])
    const late = path.slice(5, 25)
    const heights = late.map(([y]) => y)
    assert.ok(Math.max(...heights) > min)
    assert.ok(new Set(heights.map((y) => Math.round(y * 10000))).size > 15)
    assert.ok(late.some(([, x]) => x > turn) && late.some(([, x]) => x < -turn))
    for (const delay of [100, 150, 300, 500]) {
      for (const [lift, yaw] of burst(style, delay, 30)) {
        assert.ok(lift > 0 && lift < max)
        assert.ok(Math.abs(yaw) < limit)
      }
    }
  }
})

test('both axes ease to exact rest and restart with a fresh beat, independent of bloom', () => {
  for (const style of ['Ember', 'Delta']) {
    const fixed = { pitch: -0.15, yaw: 1.2, bloom: 13.5, ammo: 25 }
    const player = { ...fixed }
    const fresh = {}
    applyKick(fresh, style)
    for (let i = 0; i < 5; i++) {
      advance(player, shotTicks({ delay: 150 }, style))
      applyKick(player, style)
    }
    const peak = player.recoil
    const side = player.recoilYaw
    assert.notEqual(side, 0)
    advance(player, player.recoilHold)
    assert.equal(player.recoil, peak)
    assert.equal(player.recoilYaw, side)
    const drops = []
    for (let i = 0; i < 60 && player.recoil; i++) {
      const before = player.recoil
      recoverKick(player)
      drops.push(before - player.recoil)
      assert.ok(Math.abs(player.recoilYaw / side - player.recoil / peak) < 1e-12)
    }
    assert.ok(drops.every((drop) => drop > 0))
    const middle = drops[Math.floor(drops.length / 2)]
    assert.ok(drops[0] < middle && drops.at(-1) < middle)
    assert.equal(player.recoil, 0)
    assert.equal(player.recoilYaw, 0)
    applyKick(player, style)
    assert.deepEqual(player, { ...fixed, ...fresh })
  }
})

test('a partial snapshot can settle even when only yaw is present', () => {
  const player = { recoilYaw: -0.01 }
  advance(player, 60)
  assert.equal(player.recoil, 0)
  assert.equal(player.recoilYaw, 0)
  assert.equal(player.recoilHold, 0)
})

test('default cadence separates sustained MPX, three-beat FAMAS and the two rifles', () => {
  assert.deepEqual(
    ['Swift', 'Surge', 'Delta', 'Ember'].map((s) => shotTicks(duelDefaults, s)),
    [4, 4, 5, 6],
  )
  assert.equal(burstSize, 3)
  assert.equal(burstRecoveryTicks, 16)
  const swift = burst('Swift', duelDefaults.delay)
  const surge = burst('Surge', duelDefaults.delay, 3)
  assert.ok(swift[4][0] > 0.05 && swift[4][0] < 0.06)
  assert.ok(surge[2][0] > 0.055 && surge[2][0] < 0.062)
  assert.ok(surge[2][0] > swift[2][0])
  const p = {}
  for (let i = 0; i < 3; i++) {
    applyKick(p, 'Surge')
    if (i < 2) advance(p, 4)
  }
  advance(p, burstRecoveryTicks)
  assert.deepEqual([p.recoil, p.recoilYaw], [0, 0])
})

test('each visible name and original ID launches the same primary', () => {
  assert.deepEqual(primaryChoices.map(gearName), ['AK', 'M4', 'Ballista', 'DSR', 'FAMAS', 'MPX', 'SPAS-12'])
  for (const id of primaryChoices) {
    assert.equal(primaryId(gearName(id)), id)
    assert.equal(primaryId(id), id)
  }
  assert.equal(primaryId('mpx'), 'Swift')
  assert.equal(primaryId('Glock'), undefined)
  assert.equal(primaryId(null), undefined)
})
