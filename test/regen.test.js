import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'

function advance(g, ticks) {
  for (let i = 0; i < ticks; i++) g.tick()
}

function duel(values = {}) {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  g.input(0, { type: 'settings', values })
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  g.players.forEach((p, i) => Object.assign(p, { x: 0, z: i ? 3 : 6 }))
  return g
}

function hit(g, i = 0) {
  const p = g.players[i]
  g.input(i, { type: 'move', seq: p.seq + 1, epoch: g.epoch, yaw: p.yaw, pitch: -0.1, fire: true })
  g.tick()
  assert.ok(p.impact.hit && !p.impact.headshot)
}

test('health waits six seconds, then earns ten whole points per second up to 100', () => {
  const g = duel()
  assert.equal(g.state().config.regen, 10)
  hit(g)
  for (let tick = 0; tick <= 600; tick++) {
    const p = g.state().players[1]
    assert.equal(p.regenWait, Math.max(0, 360 - tick))
    assert.equal(p.hp, Math.min(100, 66 + Math.floor(Math.max(0, tick - 360) / 6)))
    g.tick()
  }
})

test('another hit restarts just the injured player’s wait, including during recovery', () => {
  const g = duel()
  const [a, b] = g.players
  hit(g)
  advance(g, 99)
  hit(g, 1)
  advance(g, 99)
  hit(g)
  assert.deepEqual([a.regenWait, b.regenWait], [260, 360])
  advance(g, 365)
  assert.deepEqual([a.hp, b.hp], [83, 32])
  hit(g, 1) // A would have earned the next point on this tick.
  assert.deepEqual([a.hp, a.regenWait, b.hp], [49, 360, 33])
  advance(g, 365)
  assert.equal(a.hp, 49)
  g.tick()
  assert.equal(a.hp, 50)
})

test('lethal damage wins over recovery and no health carries through a round break', () => {
  const g = duel({ damage: 50 })
  hit(g)
  hit(g, 1)
  advance(g, 364)
  hit(g)
  assert.equal(g.phase, 'result')
  assert.equal(g.winner, 0)
  advance(g, 149)
  assert.deepEqual(
    g.players.map((p) => p.hp),
    [50, 0],
  )
  g.tick()
  assert.equal(g.phase, 'countdown')
  for (const p of g.players) assert.deepEqual([p.hp, p.regenWait], [100, 0])
})

test('the host can disable or tune recovery in whole HP per second for the next round', () => {
  const g = duel({ regen: 12.8 })
  assert.equal(g.config.regen, 13)
  const rate = (i, regen) => g.input(i, { type: 'settings', values: { regen } })
  rate(1, 20)
  rate(0, '20')
  assert.equal(g.next.regen, 13)
  rate(0, 99)
  assert.equal(g.next.regen, 30)
  rate(0, -1)
  assert.equal(g.next.regen, 0)
  assert.equal(g.config.regen, 13)
  hit(g)
  advance(g, 360 + 120)
  assert.equal(g.players[1].hp, 92)
  const disabled = duel({ regen: 0 })
  hit(disabled)
  assert.equal(disabled.players[1].regenWait, 0)
  advance(disabled, 600)
  assert.equal(disabled.players[1].hp, 66)
})

test('the practice dummy keeps its damage and has no regeneration timer', () => {
  const g = new Game()
  g.connect(0)
  g.input(0, { type: 'practice', mode: 'still', epoch: g.epoch })
  hit(g)
  advance(g, 600)
  assert.equal(g.practice.target.hp, 66)
  assert.equal(g.practice.target.regenWait, undefined)
})
