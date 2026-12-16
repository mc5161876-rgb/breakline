import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { burstRecoveryTicks, shotTicks } from '../public/duel.js'

const gap = shotTicks({}, 'Surge')

function advance(g, count) {
  for (let i = 0; i < count; i++) g.tick()
}

function duel(values = {}) {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  g.input(0, { type: 'settings', values })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  g.input(0, { type: 'appearance', style: 'Surge' })
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  return g
}

function move(g, fire, extra) {
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: g.players[0].seq + 1,
    yaw: 0,
    pitch: -0.1,
    fire,
    ...extra,
  })
  g.tick()
}

function lineUp(g) {
  g.players.forEach((p, i) => Object.assign(p, { x: 0, z: i ? 3 : 6 }))
}

test('a short Surge tap completes exactly three shots through missing input and settles both axes', () => {
  const g = duel()
  const p = g.players[0]
  assert.equal(p.ammo, 25)
  move(g, true)
  const first = [p.recoil, p.recoilYaw]
  assert.ok(p.recoil >= 0.015 && p.recoil < 0.019 && p.recoilYaw !== 0)
  move(g, false)
  advance(g, gap - 2)
  assert.deepEqual([p.shot, p.burst, p.ammo], [1, 2, 24])
  g.tick()
  assert.deepEqual([p.shot, p.burst, p.ammo], [2, 1, 23])
  assert.ok(p.recoil > first[0] && p.recoilYaw * first[1] < 0)
  advance(g, gap)
  assert.deepEqual([p.shot, p.burst, p.ammo], [3, 0, 22])
  assert.equal(g.cool[0], burstRecoveryTicks)
  advance(g, burstRecoveryTicks)
  assert.deepEqual([p.shot, p.recoil, p.recoilYaw], [3, 0, 0])
  move(g, true)
  assert.equal(p.shot, 4)
  assert.deepEqual([p.recoil, p.recoilYaw], first)
})

test('holding through gaps or pressing again during recovery cannot queue a second burst', () => {
  const g = duel()
  const p = g.players[0]
  move(g, true)
  advance(g, 2 * gap)
  for (let n = 0; n < 40; n++) move(g, true)
  assert.equal(p.shot, 3)
  move(g, false)
  move(g, true)
  advance(g, 2 * gap)
  move(g, false)
  move(g, true)
  advance(g, burstRecoveryTicks)
  move(g, true)
  assert.equal(p.shot, 6)
})

test('each beat uses current aim and the room damage setting, including the default of 34', () => {
  const g = duel()
  lineUp(g)
  move(g, true)
  assert.equal(g.players[1].hp, 66)
  move(g, false, { yaw: Math.PI })
  advance(g, gap - 1)
  assert.equal(g.players[1].hp, 66)
  move(g, false)
  advance(g, gap - 1)
  assert.equal(g.players[1].hp, 32)
  const custom = duel({ damage: 12 })
  lineUp(custom)
  move(custom, true)
  advance(custom, 2 * gap)
  assert.equal(custom.players[1].hp, 64)
})

test('the last one or two rounds start a partial burst and reload without repeating', () => {
  for (const capacity of [4, 5]) {
    const g = duel({ capacity, reloadMs: 500 })
    const p = g.players[0]
    move(g, true)
    move(g, false)
    advance(g, 2 * gap + burstRecoveryTicks - 1)
    move(g, true)
    assert.equal(p.burst, capacity - 4)
    advance(g, (capacity - 4) * gap)
    assert.deepEqual([p.shot, p.ammo, p.burst], [capacity, 0, 0])
    assert.ok(p.reload > 0)
    advance(g, p.reload)
    move(g, true)
    assert.deepEqual([p.shot, p.ammo, p.burst], [capacity, capacity, 0])
  }
})

test('switching slots, reloading or finishing a round cancels pending shots', () => {
  for (const action of [{ knife: true }, { sidearm: true }, { reload: true }]) {
    const g = duel()
    move(g, true)
    advance(g, gap - 1)
    move(g, false, action)
    assert.equal(g.players[0].burst, 0)
    move(g, false)
    advance(g, 120)
    assert.equal(g.players[0].shot, 1)
  }
  const g = duel({ damage: 100 })
  lineUp(g)
  move(g, true)
  assert.equal(g.phase, 'result')
  advance(g, 100)
  assert.deepEqual([g.players[0].shot, g.players[0].burst], [1, 0])
})

test('warmup style changes cancel bursts and preserve shared ammunition', () => {
  const g = new Game()
  g.connect(0)
  const choose = (style) => g.input(0, { type: 'appearance', style })
  choose('Surge')
  move(g, true)
  choose('Delta')
  choose('Ridge')
  assert.equal(g.players[0].ammo, 5)
  choose('Surge')
  advance(g, 60)
  assert.deepEqual([g.players[0].ammo, g.players[0].shot, g.players[0].burst], [24, 1, 0])
})

test('direct damage resets recovery only for positive health loss during play', () => {
  const g = duel()
  const p = g.players[1]
  assert.equal(g.damage(1, 19.8), 20)
  advance(g, 365)
  assert.equal(p.regenWait, 0)
  for (const amount of [0, -1, NaN, Infinity, '80']) assert.equal(g.damage(1, amount), 0)
  g.tick()
  assert.equal(p.hp, 81)
  assert.equal(g.damage(1, 30), 30)
  assert.deepEqual([p.hp, p.regenWait], [51, 360])
  assert.equal(g.damage(1, 500), 51)
  g.tick()
  assert.equal(g.phase, 'result')
  assert.equal(g.damage(0, 10), 0)
  assert.equal(g.players[0].hp, 100)
})
