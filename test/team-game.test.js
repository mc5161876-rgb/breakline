import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { maps } from '../public/maps.js'
import { move, spawn, trace } from '../public/arena.js'
import { throwUtility, advanceUtility } from '../public/utility.js'

function advance(g, ticks) {
  while (ticks-- > 0) g.tick()
}
function vote(g, i) {
  g.input(i, { type: 'ready', epoch: g.epoch })
}
function live(size, values = {}) {
  const g = new Game('spillway', size)
  for (const i of g.players.keys()) g.connect(i)
  g.input(0, { type: 'settings', values })
  for (const i of g.players.keys()) vote(g, i)
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  return g
}
function fire(g, i, extras = {}) {
  g.input(i, {
    type: 'move',
    seq: g.players[i].seq + 1,
    epoch: g.epoch,
    pitch: -0.11,
    yaw: i % 2 ? Math.PI : 0,
    fire: true,
    ...extras,
  })
}

for (const size of [2, 3, 4]) {
  const label = size + 'v' + size
  test(label + ' requires the complete roster before unanimous ready and rematch', () => {
    const g = new Game('mercato', size)
    assert.equal(g.state().teamSize, size)
    g.connect(0)
    g.input(0, { type: 'map', epoch: g.epoch, map: 'highline' })
    assert.equal(g.map, 'highline')
    g.input(0, { type: 'practice', mode: 'still', epoch: g.epoch })
    assert.ok(g.practice)
    for (let i = 2; i < size * 2; i++) {
      g.connect(i)
      vote(g, i)
      assert.equal(g.phase, 'warmup')
      assert.equal(g.practice, null)
      g.input(0, { type: 'map', epoch: g.epoch, map: 'mercato' })
      assert.equal(g.map, 'highline')
    }
    vote(g, 0)
    assert(!g.ready.some(Boolean))
    g.connect(1)
    g.input(0, { type: 'settings', values: { goal: 1 } })
    assert.equal(g.phase, 'ready')
    for (let i = 0; i < size * 2 - 1; i++) vote(g, i)
    assert.equal(g.phase, 'ready')
    vote(g, size * 2 - 1)
    assert.equal(g.phase, 'countdown')
    advance(g, g.ticks)
    for (let i = 1; i < size * 2; i += 2) {
      assert.equal(g.phase, 'live')
      g.damage(i, 100)
      g.tick()
    }
    assert.equal(g.phase, 'match')
    assert.equal(g.winner, 0)
    assert.deepEqual(g.scores, [1, 0])
    vote(g, 0)
    const stale = g.epoch
    g.disconnect(3)
    g.connect(3)
    g.input(0, { type: 'ready', epoch: stale })
    assert(!g.ready.some(Boolean))
    for (let i = 1; i < size * 2; i++) vote(g, i)
    assert.equal(g.phase, 'match')
    vote(g, 0)
    assert.deepEqual(g.scores, [0, 0])
    assert.equal(g.phase, 'countdown')
    assert(g.players.every((p) => p.hp === 100 && !p.fatal))
  })
}

test('all four mirrored starts per side have room to move and block opening shots on every map', () => {
  for (const map of Object.keys(maps)) {
    const g = new Game(map, 4)
    assert.equal(g.players.length, 8)
    for (const [i, p] of g.players.entries()) {
      assert.equal(p.seat, i)
      assert.equal(p.yaw, spawn(i % 2, map).yaw)
      const walk = { ...p }
      for (let j = 0; j < 12; j++) move(walk, 1)
      assert.equal(walk.y, 0, map)
      assert(Math.abs(walk.z - p.z) > 0.94, map)
      for (const [j, q] of g.players.entries()) {
        if (i === j) continue
        assert(Math.hypot(q.x - p.x, q.z - p.z) > 1.8, map)
        if (i % 2 === j % 2) continue
        for (const h of [-1, 0, 0.16]) {
          for (const offset of [-0.3, 0, 0.3]) {
            const delta = [q.x + offset - p.x, h, q.z - p.z]
            const aim = delta.map((v) => v / Math.hypot(...delta))
            assert.equal(trace(p, q, aim).hit, false, map + ' ' + i + ' to ' + j)
          }
        }
      }
    }
  }
})

test('a teammate shields the nearest enemy. Fallen players cannot block, fire or move', () => {
  const g = live(4, { damage: 100 })
  const [far, ally, near, shooter] = [1, 6, 5, 4].map((i) => g.players[i])
  for (const [p, z] of [
    [shooter, 7.5],
    [ally, 6],
    [near, 5],
    [far, 3],
  ])
    Object.assign(p, { x: 0, z })
  fire(g, 4)
  g.tick()
  assert.equal(shooter.impact.blockedBy, 6)
  assert(!shooter.impact.hit)
  assert(g.players.every((p) => p.hp === 100))
  g.damage(6, 100)
  advance(g, 30)
  fire(g, 4)
  g.tick()
  assert.equal(shooter.impact.target, 5)
  assert.equal(near.hp, 0)
  assert.equal(near.fatal.owner, 4)
  assert.equal(far.hp, 100)
  const { x, z, seq } = near
  fire(g, 5, { k: 1 })
  advance(g, 460)
  assert.deepEqual([near.x, near.z, near.seq, near.shot, near.hp], [x, z, seq, 0, 0])
  assert.equal(g.phase, 'live')
  fire(g, 4)
  g.tick()
  assert.equal(shooter.impact.target, 1)
  assert.equal(far.hp, 0)
  assert.equal(g.phase, 'live')
  g.damage(3, 100)
  g.damage(7, 100)
  g.tick()
  assert.equal(g.winner, 0)
  assert.deepEqual(g.scores, [1, 0])
})

test('timeout uses combined HP and simultaneous final trades draw', () => {
  const g = live(3)
  g.damage(1, 100)
  g.damage(2, 70)
  g.damage(4, 40)
  g.ticks = 1
  g.tick()
  assert.equal(g.winner, 1)
  assert.deepEqual(g.scores, [0, 1])
  advance(g, g.ticks)
  advance(g, g.ticks)
  g.damage(2, 50)
  g.damage(5, 50)
  g.ticks = 1
  g.tick()
  assert.equal(g.winner, -1)
  assert.deepEqual(g.scores, [0, 1])
  const h = live(2, { damage: 100 })
  h.damage(0, 100)
  h.damage(1, 100)
  Object.assign(h.players[2], { x: 0, z: 7.5 })
  Object.assign(h.players[3], { x: 0, z: 4 })
  fire(h, 2)
  fire(h, 3)
  h.tick()
  assert.equal(h.phase, 'result')
  assert.equal(h.winner, -1)
  assert(h.players.every((p) => !p.hp))
  assert.deepEqual(h.scores, [0, 0])
})

test('team disconnect pauses the round, rejoin preserves points and leave reopens seats', () => {
  const g = live(4)
  g.scores = [1, 2]
  g.disconnect(6)
  g.disconnect(7)
  const stale = g.epoch
  g.connect(7)
  assert.equal(g.phase, 'paused')
  g.connect(6)
  assert.equal(g.phase, 'ready')
  assert.deepEqual(g.scores, [1, 2])
  g.input(6, { type: 'ready', epoch: stale })
  assert(!g.ready[6])
  g.leave(0)
  assert.equal(g.phase, 'warmup')
  assert.deepEqual(g.scores, [0, 0])
  assert.equal(g.online.filter(Boolean).length, 7)
  g.connect(0)
  assert.equal(g.phase, 'ready')
})

test('molotov and flash protect other teammates while affecting owner and opponents', () => {
  const g = live(3, { grenades: true })
  for (const p of g.players) Object.assign(p, { x: 0, z: 6, pitch: -1.46 })
  throwUtility(g, 5, 'molotov')
  throwUtility(g, 5, 'flash')
  const victims = new Set()
  for (let i = 0; i < 60; i++) advanceUtility(g, (seat) => victims.add(seat))
  assert.deepEqual([...victims], [0, 2, 4, 5])
  assert.deepEqual(g.effects[1].exposure.map(Boolean), [true, false, true, false, true, true])
})
