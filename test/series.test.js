import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { Game } from '../game.js'
import { Hunt } from '../hunt.js'
import { flagHome } from '../public/flag-home.js'
import { rooms } from '../rooms.js'

const vote = (g) => ({ type: 'ready', epoch: g.epoch })
function start(g) {
  const ready = vote(g)
  for (let i = 0; i < g.players.length; i++) g.input(i, ready)
  assert.equal(g.phase, 'countdown')
  advance(g)
}
function advance(g) {
  for (let i = 0; i < 900 && (g.phase === 'countdown' || g.phase === 'result'); i++) g.tick()
  assert.equal(g.phase, 'live')
}

test('a team scoreboard counts ties and rounds and clears on rematch or departure', () => {
  const g = new Game('vault', 2, 'elimination', 2)
  for (let i = 0; i < 4; i++) g.connect(i)
  start(g)
  assert.equal(g.state().history, '')
  g.damage(0, 100)
  g.tick()
  assert.equal(g.state().history, '')
  g.damage(2, 100)
  g.tick()
  assert.equal(g.state().history, '1')
  g.disconnect(1)
  g.connect(1)
  assert.equal(g.round, 2)
  assert.equal(g.state().history, '1')
  start(g)
  g.ticks = 1
  g.tick()
  advance(g)
  g.damage(1, 100)
  g.damage(3, 100)
  g.tick()
  advance(g)
  g.damage(0, 100)
  g.damage(2, 100)
  g.tick()
  assert.equal(g.state().history, '1D01')
  assert.equal(g.phase, 'match')
  assert.deepEqual(g.scores, [1, 2])
  g.disconnect(0)
  g.connect(0)
  assert.equal(g.state().history, '1D01')
  start(g)
  assert.equal(g.state().history, '')
  assert.deepEqual(g.scores, [0, 0])
  g.finish(0)
  g.leave(0)
  assert.equal(g.state().history, '')
  assert.equal(g.round, 1)
})

test('flag history shows captures and timeouts, excludes kills, and stays bounded on repeated draws', () => {
  const g = new Game('flare', 1, 'flag', 2)
  g.connect(0)
  g.connect(1)
  start(g)
  g.damage(0, 100)
  g.tick()
  assert.equal(g.state().history, '')
  const score = (i) => {
    const { x, y, z } = g.flag
    Object.assign(g.players[i], { x, y, z })
    g.tick()
    assert.equal(g.flag.carrier, i)
    Object.assign(g.players[i], flagHome(i))
    g.tick()
  }
  score(1)
  for (let i = 0; i < 34; i++) {
    advance(g)
    g.ticks = 1
    g.tick()
  }
  advance(g)
  score(1)
  assert.equal(g.phase, 'match')
  assert.equal(g.round, 36)
  assert.equal(g.state().history, 'D'.repeat(31) + '1')
  assert.deepEqual(g.scores, [0, 2])
})

const guards = [1, 3, 5, 7]
function clear(g) {
  for (const i of guards) g.damage(i, 100)
  g.tick()
}

test('Sweep best of three has fresh rounds, one tally per completed round and a clean retry', () => {
  const g = new Hunt('spillway', 'sweep', 'normal', 3)
  g.connect(0)
  start(g)
  const initial = g.state().hunt
  assert.equal(initial.series, 3)
  assert.equal(g.config.goal, 2)
  g.input(0, { type: 'settings', values: { goal: 1 } })
  g.input(0, { type: 'move', epoch: g.epoch, seq: 1, yaw: 0, pitch: -1.4, fire: true })
  g.tick()
  clear(g)
  assert.equal(g.phase, 'result')
  const { summary } = g.state().hunt
  assert.deepEqual(summary, { kills: 4, total: 4, elapsed: 0.03, shots: 1, hits: 0, headshots: 0 })
  const prior = g.players
  const old = vote(g)
  g.disconnect(0)
  g.connect(0)
  assert.equal(g.round, 2)
  assert.deepEqual(g.state().hunt.summary, summary)
  g.input(0, old)
  assert.equal(g.phase, 'ready')
  start(g)
  assert.equal(g.ticks, 7200)
  for (const i of guards) {
    assert.notEqual(g.players[i], prior[i])
    assert.equal(g.players[i].hp, 100)
  }
  g.damage(1, 100)
  g.tick()
  g.disconnect(0)
  g.connect(0)
  assert.equal(g.round, 2)
  assert.deepEqual(g.state().hunt.summary, summary)
  start(g)
  assert.equal(g.state().hunt.kills, 0)
  g.damage(1, 100)
  g.players[1].fatal = { zone: 'head' }
  g.players[0].shot = g.hits = 1
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'result')
  assert.equal(g.history, '01')
  advance(g)
  assert.equal(g.round, 3)
  assert.equal(g.config.goal, 2)
  clear(g)
  assert.equal(g.phase, 'match')
  assert.equal(g.history, '010')
  assert.deepEqual(g.scores, [2, 1])
  assert.deepEqual(g.state().hunt.summary, {
    kills: 9,
    total: 12,
    elapsed: 0.07,
    shots: 2,
    hits: 1,
    headshots: 1,
  })
  const final = g.state().hunt
  g.disconnect(0)
  g.connect(0)
  assert.deepEqual(g.state().hunt, final)
  start(g)
  assert.deepEqual(g.state().hunt, initial)
  assert.equal(g.history, '')
  assert.equal(g.round, 1)
})

test('Bot Hunt ends best of five early after three defeats and restores sentries each round', () => {
  const g = new Hunt('hollow', 'hunt', 'hard', 5)
  g.connect(0)
  start(g)
  assert.equal(g.config.goal, 3)
  for (let i = 0; i < 3; i++) {
    if (i) advance(g)
    assert.equal(g.players[0].hp, 100)
    assert.equal(g.guards.length, 4)
    for (const guard of g.guards) assert.equal(guard.p, g.players[guard.p.seat])
    g.damage(0, 100)
    g.tick()
  }
  assert.equal(g.phase, 'match')
  assert.equal(g.history, '111')
  assert.deepEqual(g.scores, [0, 3])
  assert.equal(g.state().hunt.summary.total, 12)
})

test(
  'the create message selects match length, validates limits, and respects room changes',
  { timeout: 8000 },
  async (t) => {
    const server = createServer()
    const stop = rooms(server, Game)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => {
      stop()
      server.close()
    })
    async function open(options) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
      const frames = on(ws, 'message', { close: ['close'] })
      await once(ws, 'open')
      const send = (m) => ws.send(JSON.stringify(m))
      send({ type: 'create', ...options })
      const next = async (check = () => true) => {
        for (;;) {
          const { done, value } = await frames.next()
          assert(!done, 'Missing room update')
          const frame = JSON.parse(value[0].data)
          if (check(frame)) return frame
        }
      }
      return { intro: await next(), send, next }
    }
    for (const goal of [0, 16, '5', 2.5, null])
      assert.equal((await open({ goal })).intro.reason, 'Invalid goal')
    for (const series of [2, 7, '3'])
      assert.equal((await open({ hunt: 'hunt', series })).intro.reason, 'Invalid series')
    const host = await open({ goal: 15, map: 'flare', mode: 'flag' })
    const lobby = await host.next()
    assert.equal(lobby.config.goal, 15)
    host.send({ type: 'teamSize', teamSize: 4, epoch: lobby.epoch })
    const resized = await host.next((s) => s.teamSize === 4)
    assert.equal(resized.config.goal, 15)
    assert.equal(resized.mode, 'flag')
    host.send({ type: 'settings', values: { goal: 3 } })
    await host.next((s) => s.config.goal === 3)
    const bot = await open({ hunt: 'hunt', series: 5, goal: 12 })
    const state = await bot.next()
    assert.equal(state.config.goal, 3)
    assert.equal(state.hunt.series, 5)
    const challenge = await open({ challenge: true, series: 5, goal: 15 })
    assert.equal((await challenge.next()).config.goal, 1)
  },
)
