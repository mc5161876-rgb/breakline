import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { matchCast } from '../public/finale-ui.js'
import { finalCameras, pointOfView, recordFalls, recordThrows } from '../public/final-play.js'
import { dt } from '../public/arena.js'
import { utilityRecoveryMs } from '../public/utility.js'

const next = (g) => {
  for (const i of g.players.keys()) g.input(i, { type: 'ready', epoch: g.epoch })
  assert.equal(g.phase, 'countdown')
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'live')
}
function game(size = 1) {
  const g = new Game('vault', size, 'elimination', 1)
  for (const seat of g.players.keys()) g.connect(seat)
  next(g)
  return g
}

test('the final play freezes the clock at contact and clears it before a rematch', () => {
  const g = game()
  assert.equal(g.state().roundTick, 0)
  for (let i = 0; i < 257; i++) g.tick()
  assert.equal(g.state().roundTick, 257)
  const before = structuredClone(g.players)
  g.damage(0, 100, false, 1)
  g.tick()
  assert.equal(g.state().roundTick, 258)
  assert.equal(g.phase, 'match')
  for (let i = 0; i < 180; i++) g.tick()
  assert.equal(g.state().roundTick, 258)
  assert.deepEqual(finalCameras(g.state(), before), [0, 1])
  next(g)
  assert.equal(g.state().roundTick, 0)
})

test('a 4v4 replay chooses the final pair, not the first two seats or an earlier battle', () => {
  const g = game(4)
  for (const i of [0, 1, 2, 5]) g.damage(i, 100, false, i ^ 1)
  g.players[1].fatal = { owner: 6, zone: 'head' }
  const before = structuredClone(g.players)
  g.damage(3, 100, false, 6)
  g.players[3].fatal = { owner: 6, zone: 'body', weapon: 'Undertow' }
  g.damage(7, 100, false, 4)
  g.players[7].fatal = { owner: 4, zone: 'head' }
  g.tick()
  assert.equal(g.phase, 'match')
  assert.deepEqual(finalCameras(g.state(), before), [3, 6])
  // Delayed fire owned by a dead player or by the victim cannot be the POV.
  g.players[3].fatal = { owner: 0, zone: 'fire' }
  assert.deepEqual(finalCameras(g.state(), before), [7, 4])
  g.players[7].fatal = { owner: 7, zone: 'fire' }
  const [rival, winner] = finalCameras(g.state(), before)
  assert([3, 7].includes(rival))
  assert([4, 6].includes(winner))
})

test('the last elimination wins across one two-tick report, with stable same-tick ties', () => {
  for (const [first, second, sameTick, victim] of [
    [2, 6, false, 7],
    [6, 2, false, 3],
    [6, 2, true, 3],
    [3, 7, false, 6],
  ]) {
    const g = new Game('spillway', 4)
    g.next.goal = 1
    for (const seat of g.players.keys()) {
      g.connect(seat)
      g.input(seat, { type: 'appearance', style: 'Ridge' })
    }
    next(g)
    for (const i of [0, 1, 4, 5]) g.damage(i, 100, false, i ^ 1)
    for (const i of [2, 3, 6, 7])
      Object.assign(g.players[i], { x: i < 5 ? -0.78 : 0.78, y: 0, z: i % 2 ? 4.72 : 6 })
    g.tick()
    const before = structuredClone(g.state())
    assert(!('finalVictim' in before))
    const shoot = (i) =>
      g.input(i, {
        type: 'move',
        epoch: g.epoch,
        seq: 1,
        yaw: i % 2 ? Math.PI : 0,
        pitch: 0,
        fire: true,
        scoped: true,
      })
    shoot(first)
    if (!sameTick) {
      g.tick()
      assert.equal(g.phase, 'live')
      assert(!('finalVictim' in g.state()))
    }
    shoot(second)
    g.tick()
    const end = g.state()
    assert.equal(end.phase, 'match')
    assert.deepEqual(finalCameras(end, before.players), [victim, victim ^ 1])
    assert.equal(end.finalVictim, victim)
    const cast = matchCast(end, before, 0)
    assert.deepEqual([cast.loser.seat, cast.winner.seat], [victim, victim ^ 1])
    assert.deepEqual(Object.keys(end.players[victim].fatal).sort(), [
      'distance',
      'owner',
      'weapon',
      'zone',
    ])
    // A legacy report still uses the first valid exchange. A wrong-side
    // hint must not select a disqualified player.
    const fallback = first % 2 ? [2, 3] : [3, 2]
    assert.deepEqual(finalCameras({ ...end, finalVictim: undefined }, before.players), fallback)
    assert.deepEqual(finalCameras({ ...end, finalVictim: first }, before.players), fallback)
    const legacy = matchCast({ ...end, finalVictim: undefined }, before, 0)
    assert.deepEqual([legacy.loser.seat, legacy.winner.seat], fallback)
    g.disconnect(0)
    assert.equal(g.state().finalVictim, victim)
    g.connect(0)
    next(g)
    assert(!('finalVictim' in g.state()))
  }
})

test('time expiry uses both living sides, and a challenge always starts at God Bot', () => {
  const g = game(3)
  g.damage(2, 100, false, 1)
  g.damage(1, 100, false, 4)
  const near = (i, x) => Object.assign(g.players[i], { x, y: 0, z: 3 })
  for (const i of g.players.keys()) near(i, i * 4)
  near(4, 12.2)
  g.finish(1)
  assert.deepEqual(finalCameras(g.state(), g.players), [4, 3])
  assert.deepEqual(finalCameras({ challenge: {} }, null), [0, 1])
})

test('only the private controls can show player names on a duplicate-name replay', () => {
  const s = { names: ['Taylor', 'Taylor', 'Tara', 'Chris'], teamSize: 2 }
  assert.deepEqual(pointOfView(s, 1, 0), {
    short: 'Bravo 1',
    title: 'Bravo 1 POV',
    file: 'Bravo-1',
    caption: 'Taylor · 2',
  })
  assert.equal(pointOfView(s, 2, 2).short, 'Your POV')
  assert.equal(pointOfView(s, 2, 2).file, 'Alpha-2')
  assert.equal(pointOfView({ challenge: {} }, 1, 0).file, 'God-Bot')
  assert.equal(pointOfView({ teamSize: 1 }, 1, 0).short, 'Rival POV')
})

test('the start of a fall and the released grenade survive a cut or backward seek', () => {
  const g = game(2)
  g.config.grenades = true
  const p = g.players[3]
  p.utilities = ['smoke', 'flash']
  p.utility = 'smoke'
  const start = structuredClone(g.state())
  const frame = {
    players: start.players,
    throws: recordThrows(start, null, 13),
    falls: recordFalls(start, null, 13),
  }
  assert.deepEqual(frame.throws[3], { kind: 'smoke', since: 13 })
  p.utility = null
  p.utilities[0] = null
  p.throwRecovery = Math.round(utilityRecoveryMs / (1000 * dt)) - 1
  g.damage(2, 100, false, 3)
  g.players[2].fatal = { owner: 3, zone: 'head' }
  const hit = structuredClone(g.state())
  const next = {
    players: hit.players,
    throws: recordThrows(hit, frame, 27),
    falls: recordFalls(hit, frame, 27),
  }
  assert.equal(next.falls[2].head, true)
  assert.equal(next.falls[2].at, 27)
  assert.deepEqual(next.throws[3], { kind: 'smoke', release: 26, since: 13 })
  p.throwRecovery--
  assert.equal(recordThrows(g.state(), next, 28)[3], next.throws[3])
  assert.equal(recordFalls(g.state(), next, 28)[2], next.falls[2])
  p.throwRecovery = 0
  assert.equal(recordThrows(g.state(), next, 60)[3], null)
  assert.equal(frame.falls[2], null)
})
