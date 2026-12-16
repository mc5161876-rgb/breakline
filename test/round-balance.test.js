import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { direction } from '../public/arena.js'
import { shotDirection } from '../public/duel.js'

function duel(style) {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  g.input(0, { type: 'appearance', style })
  g.input(0, { type: 'ready' })
  g.input(1, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  Object.assign(g.players[0], { x: 0, z: 7.6 })
  Object.assign(g.players[1], { x: 0, z: 2.4 })
  return g
}
function press(g, scoped, pitch = -0.135) {
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: g.players[0].seq + 1,
    fire: true,
    scoped,
    yaw: 0,
    pitch,
  })
  g.tick()
}
for (const style of ['Ridge', 'Quarry']) {
  test(style + ' has a scoped single body hit in a real round, with cover still solid', () => {
    const g = duel(style)
    g.random = () => assert.fail('Stationary scoped shot should be exact')
    g.config.damage = 10
    press(g, true)
    const [p, q] = g.players
    assert(p.impact.hit && !p.impact.headshot)
    assert.equal(q.hp, 0)
    assert.equal(p.ammo, 4)
    assert.equal(g.phase, 'result')
    assert.deepEqual(g.scores, [1, 0])
    const cover = duel(style)
    cover.players[1].z = -5
    press(cover, true)
    assert.equal(cover.players[0].impact.hit, false)
  })
  test(style + ' penalizes hip fire and ignores nonboolean scope claims', () => {
    for (const scoped of [false, undefined, 'true', 1]) {
      const g = duel(style)
      const hits = []
      g.random = () => {
        hits.push(true)
        return 0.99
      }
      press(g, scoped)
      assert.equal(hits.length, 2)
      assert.equal(g.players[1].hp, 100)
      assert.equal(g.players[0].bloom, 0)
    }
  })
}
for (const style of ['Delta', 'Ember']) {
  test(style + ' takes three default body hits and recovers both axes', () => {
    const g = duel(style)
    for (let n = 1; n <= 3; n++) {
      press(g, false)
      assert(g.players[0].impact.hit && !g.players[0].impact.headshot)
      assert.equal(g.players[1].hp, Math.max(0, 100 - 34 * n))
      if (n < 3) for (let k = 0; k < 12; k++) g.tick()
    }
    assert.equal(g.phase, 'result')
    const reset = duel(style)
    reset.players[1].x = 3
    const p = reset.players[0]
    for (let n = 0; n < 31; n++) press(reset, false)
    assert(Math.abs(p.recoilYaw) > 0.001)
    const dir = direction({ ...p, yaw: p.yaw + p.recoilYaw, pitch: p.pitch + p.recoil })
    assert.deepEqual(shotDirection(p), dir)
    for (let n = 0; n < 30; n++) reset.tick()
    assert.deepEqual(shotDirection(p), direction(p))
  })
}

test('only countdown and warmup allow a new primary, each seat chooses independently', () => {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  const choose = (i, style, suppressed = false) =>
    g.input(i, { type: 'appearance', style, suppressed })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  assert.equal(g.ticks, 300)
  choose(0, 'Ember')
  choose(1, 'Ridge', true)
  while (g.phase === 'countdown') g.tick()
  choose(0, 'Quarry')
  choose(1, 'Delta')
  assert.deepEqual(
    g.appearance.map((a) => a.style),
    ['Ember', 'Ridge'],
  )
  assert.deepEqual(
    g.players.map((p) => p.ammo),
    [25, 5],
  )
  choose(0, 'Ember', true)
  assert.equal(g.appearance[0].suppressed, true)
  g.input(0, { type: 'settings', values: { pickSeconds: 7 } })
  g.finish(0)
  while (g.phase === 'result') g.tick()
  assert.equal(g.ticks, 420)
  assert.deepEqual(
    g.appearance.map((a) => a.style),
    ['Ember', 'Ridge'],
  )
  choose(0, 'Quarry')
  choose(1, 'Delta')
  assert.deepEqual(
    g.players.map((p) => p.ammo),
    [5, 25],
  )
  assert.deepEqual(
    g.appearance.map((a) => a.style),
    ['Quarry', 'Delta'],
  )
})

test('MPX fires a lighter five-hit string, with its own cadence and kick', () => {
  const g = duel('Swift')
  const [p, q] = g.players
  for (let n = 0; n <= 16; n++) {
    press(g, false)
    const shots = Math.floor(n / 4) + 1
    assert.equal(p.shot, shots)
    assert.equal(p.ammo, 25 - shots)
    assert.equal(q.hp, Math.max(0, 100 - 22 * shots))
    if (n === 0) assert(p.recoil > 0 && p.recoil < 0.015)
  }
  assert(Math.abs(p.recoilYaw) > 0)
  assert.equal(g.phase, 'result')
  assert.equal(g.winner, 0)
})
