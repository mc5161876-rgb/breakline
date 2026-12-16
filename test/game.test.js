import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
function advance(g, n) {
  while (n--) g.tick()
}
function pair(g) {
  for (const i of [0, 1]) g.input(i, { type: 'ready' })
}
function fire(g, i = 0, pitch = -0.09) {
  g.input(i, {
    type: 'move',
    seq: g.players[i].seq + 1,
    epoch: g.epoch,
    yaw: i ? Math.PI : 0,
    pitch,
    fire: true,
  })
}
function begin() {
  const g = new Game()
  g.connect(0)
  g.connect(1)
  pair(g)
  assert.equal(g.phase, 'countdown')
  advance(g, 300)
  assert.equal(g.phase, 'live')
  return g
}
function line(g) {
  g.players.forEach((p, i) => Object.assign(p, { x: 0, z: i ? 3 : 6 }))
}
test('cover, three body hits, restart, score, match, unanimous rematch', () => {
  const g = begin()
  fire(g)
  advance(g, 20)
  assert.equal(g.players[1].hp, 100)
  for (let i = 1; i <= 5; i++) {
    line(g)
    for (let n = 0; n < 3; n++) {
      fire(g)
      advance(g, 12)
    }
    assert.deepEqual(g.scores, [i, 0])
    if (i < 5) {
      assert.equal(g.phase, 'result')
      advance(g, 450)
      assert.equal(g.phase, 'live')
      assert.equal(g.round, i + 1)
      assert.equal(g.players[1].hp, 100)
    }
  }
  g.input(0, { type: 'ready' })
  assert.equal(g.phase, 'match')
  g.input(1, { type: 'ready' })
  assert.equal(g.phase, 'countdown')
  assert.equal(g.round, 1)
  assert.deepEqual(g.scores, [0, 0])
})
test('simultaneous eliminations and time draws are fair', () => {
  const g = begin()
  line(g)
  for (let n = 0; n < 3; n++) {
    fire(g)
    fire(g, 1)
    advance(g, 12)
  }
  assert.equal(g.winner, -1)
  assert.equal(g.phase, 'result')
  advance(g, 450 + 75 * 60)
  assert.equal(g.winner, -1)
  assert.deepEqual(g.scores, [0, 0])
})
test('disconnect freezes score, return restarts round, explicit leave clears score', () => {
  const g = begin()
  g.scores = [1, 2]
  g.disconnect(0)
  advance(g, 600)
  assert.equal(g.phase, 'paused')
  g.connect(0)
  assert.equal(g.phase, 'ready')
  pair(g)
  assert.deepEqual(g.scores, [1, 2])
  g.leave(0)
  assert.deepEqual(g.scores, [0, 0])
})
test('settings restricted to host, bounded and applied on reset', () => {
  const g = begin()
  g.input(1, { type: 'settings', values: { goal: 10 } })
  assert.equal(g.next.goal, 5)
  g.input(0, { type: 'settings', values: { goal: 200, damage: -10 } })
  assert.equal(g.config.goal, 5)
  g.reset('countdown')
  assert.equal(g.config.goal, 15)
  assert.equal(g.config.damage, 10)
})

test('appearance uses only the allowed visual fields, survives the round and clears on leave', () => {
  const g = begin()
  g.reset('countdown')
  const previous = structuredClone(g.players)
  g.input(1, { type: 'appearance', style: 'Quarry', suppressed: true, hp: 999 })
  g.input(1, { type: 'appearance', style: 'invalid' })
  g.input(0, { type: 'appearance', style: 'Ember', suppressed: 'true' })
  previous[1].ammo = 5
  previous[1].stowed = 25
  assert.deepEqual(g.players, previous)
  g.reset('ready')
  assert.deepEqual(g.appearance, [
    { style: 'Ember', suppressed: false },
    { style: 'Quarry', suppressed: true },
  ])
  g.leave(1)
  assert.equal(g.appearance[1], null)
})

test('one headshot ends a full-health round for either seat, regardless of body damage', () => {
  for (const i of [0, 1]) {
    const g = begin()
    g.input(0, { type: 'settings', values: { damage: 10 } })
    g.reset('countdown')
    advance(g, 300)
    line(g)
    assert.equal(g.players[1 - i].hp, 100)
    fire(g, i, 0)
    g.tick()
    assert.equal(g.players[i].impact.headshot, true)
    assert.equal(g.players[1 - i].hp, 0)
    assert.equal(g.winner, i)
    assert.equal(g.scores[i], 1)
    assert.equal(g.phase, 'result')
    advance(g, 150)
    assert.equal(g.players[i].impact, null)
    assert.equal(g.players[1 - i].hp, 100)
    assert.equal(g.scores[i], 1)
  }
})

test('simultaneous headshots draw, and neither player earns a point', () => {
  const g = begin()
  line(g)
  fire(g, 0, 0)
  fire(g, 1, 0)
  g.tick()
  assert.ok(g.players.every((p) => p.hp === 0 && p.impact.headshot))
  assert.equal(g.winner, -1)
  assert.equal(g.phase, 'result')
  assert.deepEqual(g.scores, [0, 0])
})

test('a client cannot claim a headshot on a body hit or get one through cover', () => {
  const g = begin()
  fire(g, 0, 0)
  advance(g, 12)
  assert.equal(g.players[0].impact.headshot, false)
  assert.equal(g.players[1].hp, 100)
  line(g)
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    seq: 2,
    yaw: 0,
    pitch: -0.1,
    fire: true,
    headshot: true,
    impact: { headshot: true },
    damage: 100,
  })
  g.tick()
  assert.equal(g.players[0].impact.hit, true)
  assert.equal(g.players[0].impact.headshot, false)
  assert.equal(g.players[1].hp, 66)
  assert.equal(g.phase, 'live')
})
