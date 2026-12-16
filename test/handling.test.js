import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { damageFor, quietRange, shotBloom } from '../public/balance.js'
import { duelDefaults, stepPlayer } from '../public/duel.js'
import { spawn } from '../public/arena.js'
import { walkBit } from '../public/gait.js'

const families = { Delta: 3, Ember: 3, Swift: 5, Surge: 3, Ridge: 1, Quarry: 1, Cove: 4 }

function start(style, suppressed, seat = 0) {
  const g = new Game('spillway')
  g.connect(0)
  g.connect(1)
  g.input(seat, { type: 'appearance', style: style === 'Cove' ? 'Delta' : style, suppressed })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  const p = g.players[seat],
    q = g.players[1 - seat]
  Object.assign(p, { x: 0, z: 7.6, yaw: 0 })
  Object.assign(q, { x: 0, z: 2.4 })
  function step(fire) {
    g.input(seat, {
      type: 'move',
      epoch: g.epoch,
      seq: p.seq + 1,
      k: 0,
      pitch: -0.112,
      yaw: 0,
      fire,
      scoped: true,
      sidearm: style === 'Cove',
      suppressed: !suppressed,
    })
    g.tick()
  }
  return { g, p, q, step }
}

test('quiet variants require one more body contact at default close range in either seat', () => {
  for (const [style, basic] of Object.entries(families))
    for (const seat of [0, 1])
      for (const quiet of [false, true]) {
        const { g, p, q, step } = start(style, quiet, seat)
        const expected = damageFor(style, 34, 5, quiet)
        let count = 0
        for (let tick = 0; tick < 380 && g.phase === 'live'; tick++) {
          step(tick % 68 === 0)
          if (count === p.shot) continue
          count++
          assert.equal(p.lastSuppressed, quiet)
          assert.ok(
            p.impact.hit && !p.impact.headshot && !p.impact.legshot,
            style + ' hit ' + count,
          )
          assert.equal(q.hp, Math.max(0, 100 - count * expected))
        }
        assert.equal(count, basic + Number(quiet), style + ' ' + quiet)
        assert.equal(g.winner, seat)
      }
})

test('quiet distance curve stays bounded and monotone, preserving custom damage and lower contacts', () => {
  for (const style of Object.keys(families))
    for (const damage of [10, 34, 50, 100]) {
      let previous = Infinity
      for (let i = 0; i <= 240; i++) {
        const distance = i / 4
        const body = damageFor(style, damage, distance)
        const quiet = damageFor(style, damage, distance, true)
        assert.ok(quiet >= 1 && quiet < body && quiet <= previous)
        const end =
          distance <= quietRange.near ? 0 : distance >= quietRange.far ? quietRange.far : distance
        if (style !== 'Swift') assert.equal(quiet, damageFor(style, damage, end, true))
        previous = quiet
      }
    }
  assert.equal(damageFor('Delta', 34, 8, true), 30)
  assert.equal(damageFor('Delta', 34, 30, true), 29)
  assert.equal(damageFor('Swift', 34, 30, true), 10)
  assert.equal(damageFor('Ridge', 34, 6, true, true), 76)
  assert.equal(damageFor('Quarry', 34, 36, false, true), 85)
})

test('an immediate toggle never changes the recorded shot or steering, including burst followups', () => {
  for (const style of ['Surge', 'Delta', 'Ember', 'Swift']) {
    const a = start(style, true),
      b = start(style, false)
    // Keep both rounds live for the whole comparison.
    a.q.x = b.q.x = 3
    a.step(true)
    b.step(true)
    a.g.input(0, { type: 'appearance', style, suppressed: false })
    assert.equal(a.p.lastSuppressed, true)
    assert.equal(a.g.appearance[0].suppressed, false)
    for (let i = 1; i <= 12; i++) {
      const { shot: previous, shotAge: age } = a.p
      a.step(true)
      b.step(true)
      assert.deepEqual(
        [a.p.recoil, a.p.recoilYaw, a.p.impact],
        [b.p.recoil, b.p.recoilYaw, b.p.impact],
      )
      assert.equal(a.p.shotAge, a.p.shot === previous ? age + 1 : 0)
      if (a.p.shot > 1) assert.equal(a.p.lastSuppressed, false)
    }
  }
})

test('movement adds a little more spread during walking and running, without changing rest or custom rooms', () => {
  for (const bloom of [0, duelDefaults.bloom, 12, 20]) {
    const config = { ...duelDefaults, speed: 5.6, bloom }
    const p = { ...spawn(0), bloom: 0 }
    for (let i = 0; i < 16; i++) stepPlayer(p, walkBit | 8, config)
    assert(Math.abs(p.bloom - bloom / 2) < 0.01)
    for (let i = 0; i < 12; i++) stepPlayer(p, 8, config)
    assert.equal(p.bloom, bloom)
    for (let i = 0; i < 6; i++) stepPlayer(p, 0, config)
    assert.equal(p.bloom, 0)
    for (const style of Object.keys(families))
      assert.equal(shotBloom(style, false, p.bloom), ['Ridge', 'Quarry'].includes(style) ? 10 : 0)
  }
})
