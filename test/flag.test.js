import test from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { createServer } from 'node:http'
import { WebSocket } from 'ws'
import { rooms } from '../rooms.js'
import { Game } from '../game.js'
import { GodDuel } from '../god-bot.js'
import { flagHome } from '../public/flag-home.js'
import { ground } from '../public/arena.js'

const tower = { x: 0, y: 5.55, z: 0 }
const neutral = { ...tower, carrier: null, returnTicks: 0 }
const advance = (game, count) => {
  for (let i = 0; i < count; i++) game.tick()
}
const send = (game, i, type, fields = {}) => game.input(i, { type, epoch: game.epoch, ...fields })
function live(teamSize = 1, goal = 2) {
  const g = new Game('flare', teamSize, 'flag')
  send(g, 0, 'settings', { values: { goal } })
  g.online.forEach((_, i) => g.connect(i))
  g.online.forEach((_, i) => send(g, i, 'ready'))
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  return g
}

test('flag is optional, host-only and restricted to Flare without free practice or God Bot', () => {
  const g = new Game('flare', 2)
  g.connect(0)
  assert.equal(g.state().mode, 'elimination')
  assert.deepEqual(g.armorSpot, tower)
  send(g, 1, 'mode', { mode: 'flag' })
  send(g, 0, 'mode', { mode: 'flag', epoch: -1 })
  assert.equal(g.mode, 'elimination')
  send(g, 0, 'mode', { mode: 'flag' })
  assert.deepEqual(g.state().flag, neutral)
  assert.equal(g.armorSpot, null)
  send(g, 0, 'practice', { mode: 'moving' })
  assert.equal(g.practice, null)
  g.connect(1)
  send(g, 0, 'mode', { mode: 'elimination' })
  assert.equal(g.mode, 'flag')
  g.leave(1)
  send(g, 0, 'map', { map: 'spillway' })
  assert.equal(g.mode, 'elimination')
  assert.equal(g.flag, null)
  send(g, 0, 'mode', { mode: 'flag' })
  assert.equal(g.mode, 'elimination')
  assert.equal(new Game('spillway', 2, 'flag').mode, 'elimination')
  const bot = new GodDuel('flare')
  bot.connect(0)
  send(bot, 0, 'mode', { mode: 'flag' })
  assert.equal(bot.flag, null)
})

for (const n of [1, 2, 3, 4])
  test('capture via walking inputs on both Flare ramps, ' + n + 'v' + n, () => {
    for (const team of [0, 1]) {
      const g = live(n, 1)
      const seat = 2 * (n - 1) + team,
        p = g.players[seat],
        s = team ? -1 : 1
      function walk(x, z) {
        for (let tick = 0; tick < 450; tick++) {
          if (Math.hypot(p.x - x, p.z - z) < 0.13 || g.phase === 'match') return
          send(g, seat, 'move', {
            seq: p.seq + 1,
            k: 1,
            yaw: Math.atan2(p.x - x, p.z - z),
            pitch: -0.5, // Run under the control room ladder.
            life: p.life,
          })
          g.tick()
        }
        assert.fail('stuck at ' + [p.x, p.y, p.z])
      }
      walk(3.8 * s, 19 * s)
      walk(3.8 * s, 0)
      walk(0, 0)
      assert.equal(g.flag.carrier, seat)
      assert.equal(p.armor, 0)
      walk(3.8 * s, 0)
      walk(3.8 * s, 19 * s)
      walk(0, 19 * s)
      assert.equal(g.winner, team)
      assert.equal(g.phase, 'match')
      assert.equal(g.scores[team], 1)
    }
  })

test('the yard cannot interact through the bridge and simultaneous contestants must break the tie', () => {
  const g = live()
  const [a, b] = g.players
  Object.assign(a, { x: 0, y: 0, z: 0 })
  g.tick()
  assert.deepEqual(g.flag, neutral)
  Object.assign(a, tower, { x: -0.5 })
  Object.assign(b, tower, { x: 0.5 })
  g.tick()
  assert.deepEqual(g.flag, neutral)
  a.x = -0.45
  g.tick()
  assert.equal(g.flag.carrier, 0)
  Object.assign(a, flagHome(1))
  g.tick()
  assert.equal(g.phase, 'live')
  Object.assign(a, flagHome(0))
  g.tick()
  assert.equal(g.phase, 'result')
  assert.deepEqual(g.scores, [1, 0])
  advance(g, g.ticks)
  assert.equal(g.round, 2)
  assert.deepEqual(g.flag, neutral)
})

test('death on a ramp drops the flag, individual respawn clears inventory and stale commands', () => {
  const g = live(),
    epoch = g.epoch
  const p = g.players[0]
  Object.assign(p, tower)
  g.tick()
  const y = ground(3.6, 7, 0, 'flare')
  Object.assign(p, { x: 3.6, y, z: 7, ammo: 0, utilities: [], reload: 52 })
  const stale = { seq: 12, life: 0, k: 1, yaw: 0, pitch: 0, fire: true }
  send(g, 0, 'move', stale)
  g.damage(0, 100)
  assert.deepEqual(g.flag, { x: 3.6, z: 7, y, carrier: null, returnTicks: 600 })
  advance(g, 179)
  assert.equal(g.players[0].respawnTicks, 1)
  assert.equal(g.phase, 'live')
  assert.deepEqual(g.scores, [0, 0])
  g.tick()
  const fresh = g.players[0]
  assert.equal(fresh.life, 1)
  assert.equal(fresh.respawnTicks, 0)
  assert.equal(fresh.hp, 100)
  assert.equal(fresh.ammo, g.config.capacity)
  assert.equal(fresh.reload, 0)
  assert.equal(g.epoch, epoch)
  assert.equal(g.players[1].life, 0)
  send(g, 0, 'move', stale)
  send(g, 0, 'move', { ...stale, life: undefined })
  g.tick()
  assert.equal(fresh.seq, 0)
  send(g, 0, 'move', { ...stale, life: 1 })
  g.tick()
  assert.equal(fresh.seq, 12)
  advance(g, 418)
  assert.deepEqual(g.flag, neutral)
})

test('opponents can reclaim a drop, invalid drops reset, disconnect cancels the round', () => {
  const g = live(),
    [a, b] = g.players
  Object.assign(a, tower)
  g.tick()
  Object.assign(a, { x: 7, y: 0, z: 0 })
  g.damage(0, 100)
  Object.assign(b, { x: 7, y: 0, z: 0 })
  g.tick()
  assert.equal(g.flag.carrier, 1)
  assert.equal(g.flag.returnTicks, 0)
  b.z = 99
  g.damage(1, 100)
  assert.deepEqual(g.flag, neutral)
  advance(g, 180)
  assert.equal(g.phase, 'live')
  Object.assign(g.players[1], tower)
  g.tick()
  const epoch = g.epoch
  g.disconnect(1)
  assert.equal(g.phase, 'paused')
  assert.deepEqual(g.flag, neutral)
  g.connect(1)
  assert.equal(g.phase, 'ready')
  send(g, 0, 'ready', { epoch })
  assert.equal(g.ready[0], false)
})

test('timeout is a draw despite health advantage or flag possession', () => {
  const g = live()
  Object.assign(g.players[0], tower)
  g.damage(1, 98)
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'result')
  assert.equal(g.winner, -1)
  assert.deepEqual(g.scores, [0, 0])
})

test(
  'room keeps flag on resize and locks mode and map during a guest reservation',
  { timeout: 5000 },
  async (t) => {
    const server = createServer(),
      stop = rooms(server, Game)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => {
      stop()
      server.close()
    })
    async function open(req) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
      const stream = on(ws, 'message', { close: ['close'] })
      const next = async (keep = () => true) => {
        for (;;) {
          const { done, value } = await stream.next()
          assert(!done)
          const frame = JSON.parse(value[0])
          if (keep(frame)) return frame
        }
      }
      const send = (m) => ws.send(JSON.stringify(m))
      await once(ws, 'open')
      send(req)
      const welcome = await next()
      assert.equal(welcome.type, 'welcome')
      return { ws, send, next, ...welcome }
    }
    const host = await open({ type: 'create', map: 'flare', mode: 'flag' })
    const start = await host.next()
    assert.deepEqual(start.flag, neutral)
    host.send({ type: 'teamSize', epoch: start.epoch, teamSize: 4 })
    const large = await host.next((m) => m.teamSize === 4)
    assert.equal(large.mode, 'flag')
    host.send({ type: 'mode', mode: 'elimination', epoch: start.epoch })
    const guest = await open({ type: 'join', id: host.id })
    guest.ws.close()
    const reserved = await host.next((m) => m.reserved[1])
    host.send({ type: 'mode', mode: 'elimination', epoch: reserved.epoch })
    host.send({ type: 'map', map: 'spillway', epoch: reserved.epoch })
    // Use an ordered setting message as a barrier across the socket.
    host.send({ type: 'settings', values: { goal: 14 } })
    const state = await host.next((m) => m.next.goal === 14)
    assert.equal(state.epoch, large.epoch)
    assert.equal(state.map, 'flare')
    assert.equal(state.mode, 'flag')
    const back = await open({ type: 'join', id: host.id, token: guest.token })
    assert.equal(back.i, 1)
    assert.deepEqual((await back.next()).flag, neutral)
  },
)
