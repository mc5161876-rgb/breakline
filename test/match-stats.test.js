import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { GodDuel } from '../god-bot.js'
import { Hunt } from '../hunt.js'
import { TeamPractice } from '../team-practice.js'
import { strikeTick } from '../public/duel.js'

const row = (kills = 0, assists = 0, deaths = 0, headshots = 0, damage = 0) => ({
  kills,
  assists,
  deaths,
  headshots,
  damage,
})
const board = (g) => g.state().scoreboard

function begin(g) {
  if (g.phase === 'warmup') for (const i of g.players.keys()) g.connect(i)
  if (g.phase === 'ready' || g.phase === 'match')
    for (const i of g.players.keys()) g.input(i, { type: 'ready', epoch: g.epoch })
  if (g.phase === 'result') {
    g.ticks = 1
    g.tick()
  }
  assert.equal(g.phase, 'countdown')
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'live')
  return g
}

test('assists accumulate by victim and round, health damage waits for the round result', () => {
  const g = begin(new Game('spillway', 4, 'elimination', 2))
  const initial = board(g)
  g.players[3].armor = 50
  g.damage(3, 50, true, 6)
  g.damage(3, 19, false, 0)
  g.damage(3, 16, false, 2)
  g.damage(3, 4, false, 2)
  g.damage(3, 25, false, 4)
  g.damage(3, 180, false, 6, true)
  g.damage(3, 200, false, 0)
  assert.deepEqual(
    initial,
    g.players.map(() => row()),
  )
  const partial = board(g)
  assert.deepEqual(partial, [
    row(),
    row(),
    row(0, 1),
    row(0, 0, 1),
    row(0, 1),
    row(),
    row(1, 0, 0, 1),
    row(),
  ])
  g.finish(0)
  assert.equal(partial[6].damage, 0)
  assert.deepEqual(
    board(g).map((s) => s.damage),
    [19, 0, 20, 0, 25, 0, 36, 0],
  )
  begin(g)
  g.damage(3, 100, false, 0)
  g.finish(0)
  assert.equal(g.phase, 'match')
  assert.deepEqual(board(g)[0], row(1, 0, 0, 0, 119))
  assert.deepEqual(board(g)[2], row(0, 1, 0, 0, 20))
  assert.deepEqual(board(g)[3], row(0, 0, 2))
  g.disconnect(1)
  g.connect(1)
  assert.deepEqual(board(g)[6], row(1, 0, 0, 1, 36))
  begin(g)
  assert.deepEqual(board(g), initial)
})

test('simultaneous headshots in a draw count for both players once, even on a disconnect', () => {
  const g = begin(new Game('spillway'))
  g.players.forEach((p, i) => Object.assign(p, { x: 0, z: i ? 3 : 6 }))
  g.players.forEach((p, i) =>
    g.input(i, {
      type: 'move',
      epoch: g.epoch,
      seq: 1,
      yaw: i ? Math.PI : 0,
      pitch: 0,
      fire: true,
    }),
  )
  g.tick()
  assert.equal(g.winner, -1)
  assert.equal(g.phase, 'result')
  const expected = [row(1, 0, 1, 1, 100), row(1, 0, 1, 1, 100)]
  assert.deepEqual(board(g), expected)
  g.disconnect(1)
  g.connect(1)
  begin(g)
  assert.deepEqual(board(g), expected)
})

test('server-confirmed blade contact and fire credit their owners, self burns do not award kills', () => {
  const g = begin(new Game('spillway'))
  Object.assign(g.players[0], { x: 0, z: 6 })
  Object.assign(g.players[1], { x: 0, z: 4.9, hp: 32, regenWait: 360 })
  g.input(0, { type: 'move', epoch: g.epoch, seq: 1, yaw: 0, pitch: 0, knife: true, swing: true })
  for (let i = 0; i <= strikeTick; i++) g.tick()
  assert.deepEqual(board(g), [row(1, 0, 0, 0, 32), row(0, 0, 1)])
  begin(g)
  for (const [i, p] of g.players.entries()) Object.assign(p, { hp: 4, x: 0, z: 4 + i })
  g.effects.push({
    kind: 'molotov',
    map: g.map,
    owner: 1,
    x: 0,
    y: 0,
    z: 4.5,
    radius: 2,
    age: 14,
    life: 60,
    active: true,
  })
  g.tick()
  assert.equal(g.phase, 'result')
  assert.deepEqual(board(g), [row(1, 0, 1, 0, 32), row(1, 0, 2, 0, 4)])
})

test('a restarted round discards pending damage and eliminations together with old assists', () => {
  const g = begin(new Game('oilrig', 2))
  g.damage(1, 30, false, 0)
  g.finish(-1)
  begin(g)
  const banked = board(g)
  assert.deepEqual(banked[0], row(0, 0, 0, 0, 30))
  g.damage(1, 35, false, 0)
  g.damage(1, 100, false, 2)
  assert.equal(board(g)[0].assists, 1)
  g.disconnect(3)
  assert.deepEqual(board(g), banked)
  g.connect(3)
  begin(g)
  g.damage(1, 100, false, 2)
  g.finish(0)
  assert.deepEqual(board(g), [banked[0], row(0, 0, 1), row(1, 0, 0, 0, 100), row()])
  g.leave(2)
  assert.equal(board(g), undefined)
  g.connect(2)
  assert.deepEqual(
    board(g),
    g.players.map(() => row()),
  )
})

test('solo team matches report the same stats, special challenges retain their own results', () => {
  const g = new TeamPractice('vault', 2, 'hard', 3)
  g.connect(0)
  begin(g)
  g.damage(1, 100, false, 2)
  g.finish(0)
  assert.deepEqual(board(g)[2], row(1, 0, 0, 0, 100))
  for (const special of [
    new GodDuel('vault'),
    new Hunt('vault', 'hunt', 'normal'),
    new Game('flare', 2, 'flag'),
    new Game('vault', 2, 'infected'),
  ]) {
    begin(special)
    assert.equal(board(special), undefined)
  }
  const ordinary = new Game('flare', 1, 'flag')
  ordinary.connect(0)
  ordinary.input(0, { type: 'mode', mode: 'elimination', epoch: ordinary.epoch })
  ordinary.connect(1)
  assert.deepEqual(board(ordinary), [row(), row()])
})
