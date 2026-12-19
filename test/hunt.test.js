import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { Game } from '../game.js'
import { graph, clear, heading } from '../god-bot.js'
import { Hunt } from '../hunt.js'
import { eye } from '../public/arena.js'
import { walkBit } from '../public/gait.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { rooms } from '../rooms.js'

const bots = [1, 3, 5, 7]
const ticks = (g, count) => {
  for (let i = 0; i < count; i++) g.tick()
}
function live(map = 'hollow', mode = 'sweep', difficulty = 'normal') {
  const g = new Hunt(map, mode, difficulty)
  g.random = () => 0.5
  g.connect(0)
  assert.equal(g.phase, 'ready')
  assert.equal(g.teamSize, 4)
  assert.equal(g.ready.slice(1).every(Boolean), true)
  g.input(0, { type: 'ready', epoch: g.epoch })
  assert.equal(g.phase, 'countdown')
  ticks(g, 240)
  assert.equal(g.phase, 'live')
  assert.equal(g.ticks, 7200)
  return g
}

test('each arena has four separate reachable posts hidden from the entry, with no phantom teammates', () => {
  for (const map of Object.keys(maps)) {
    const g = live(map)
    const start = structuredClone(g.players)
    ticks(g, 120)
    const [p] = g.players
    assert.equal(g.armorSpot, null)
    assert.equal(g.state().hunt.elapsed, 2)
    for (const i of [2, 4, 6]) assert.equal(g.players[i].hp, 0)
    const sectors = new Set()
    for (const i of bots) {
      const q = g.players[i]
      assert.ok(graph(map).path(p, q).length, map)
      assert.equal(clear(q, headCenter(p)), false, map)
      assert.equal(q.hp, 100)
      assert.equal(q.shot, 0)
      assert.ok(Math.hypot(q.x - p.x, q.z - p.z) >= 8)
      assert.equal(q.x, start[i].x)
      assert.equal(q.z, start[i].z)
      assert.ok(Math.abs(q.y - start[i].y) < 1e-4, map)
      sectors.add([Math.sign(q.x), Math.sign(q.z)].join())
    }
    assert.equal(sectors.size, 4, map)
  }
})

// Walk the map and shoot using only ordinary commands, including a deliberate miss.
// This exercises the same collision and hit tests as the player's own controls.
test('a complete Sweep run counts shots and headshots, freezes the result and resets on retry', () => {
  const g = live('blackout')
  const [p] = g.players
  function move(m) {
    g.input(0, { type: 'move', epoch: g.epoch, seq: p.seq + 1, ...m })
    g.tick()
  }
  move({ yaw: 0, pitch: -1.45, fire: true })
  ticks(g, 60)
  for (const i of bots) {
    const q = g.players[i]
    const route = graph(g.map).path(p, q)
    for (const point of route) {
      if (Math.hypot(p.x - q.x, p.z - q.z) < 3 && clear(p, headCenter(q))) break
      for (let j = 0; j < 24 && Math.hypot(point.x - p.x, point.z - p.z) > 0.12; j++)
        move({ yaw: heading(p, point), pitch: 0, k: walkBit | 1 })
    }
    ticks(g, 30)
    const head = headCenter(q)
    move({
      yaw: heading(p, head),
      pitch: Math.atan2(head.y - p.y - eye, Math.hypot(head.x - p.x, head.z - p.z)),
      fire: true,
    })
    assert.equal(q.hp, 0, 'guard ' + i)
    ticks(g, 30)
  }
  const report = g.state().hunt
  assert.equal(g.winner, 0)
  assert.equal(g.phase, 'match')
  assert.ok(report.elapsed > 0 && report.elapsed < 120)
  assert.equal(report.kills, 4)
  assert.equal(report.shots, 5)
  assert.equal(report.hits, 4)
  assert.equal(report.headshots, 4)
  ticks(g, 180)
  assert.deepEqual(g.state().hunt, report)
  const epoch = g.epoch
  g.input(0, { type: 'ready', epoch })
  assert.equal(g.phase, 'countdown')
  assert.ok(g.epoch > epoch)
  assert.deepEqual(g.state().hunt, {
    mode: 'sweep',
    difficulty: 'normal',
    kills: 0,
    total: 4,
    headshots: 0,
    elapsed: 0,
    shots: 0,
    hits: 0,
  })
  assert.deepEqual(g.scores, [0, 0])
})

test('timeout, losing a life or trading on the last enemy ends the run', () => {
  for (const reason of ['timeout', 'killed', 'trade']) {
    const g = live()
    for (const i of [1, 3, 5]) g.damage(i, 100)
    if (reason === 'timeout') {
      g.damage(7, 80)
      ticks(g, 7200)
      assert.equal(g.state().hunt.elapsed, 120)
    } else {
      g.damage(0, 100)
      if (reason === 'trade') g.damage(7, 100)
      g.tick()
    }
    assert.equal(g.phase, 'match')
    assert.equal(g.winner, 1)
  }
})

test('armed sentries walk, need a clear view and react more slowly at lower difficulty', () => {
  const reactions = []
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const g = live('spillway', 'hunt', difficulty)
    const start = structuredClone(g.players)
    ticks(g, 120)
    assert.ok(bots.some((i) => g.players[i].x !== start[i].x || g.players[i].z !== start[i].z))
    const fresh = live('spillway', 'hunt', difficulty)
    const [p, q] = fresh.players
    for (const i of [3, 5, 7]) fresh.damage(i, 100)
    Object.assign(p, { x: 0, z: -5, y: 0 })
    Object.assign(q, { x: 0, z: 5, y: 0, yaw: 0 })
    assert.equal(clear(q, headCenter(p)), false)
    ticks(fresh, 20)
    assert.equal(q.shot, 0)
    p.z = 2
    assert.equal(clear(q, headCenter(p)), true)
    let t = 0
    while (!q.shot && t < 120) {
      fresh.tick()
      t++
    }
    assert.ok(t > 20 && t < 120)
    reactions.push(t)
    assert.ok(p.hp < 100)
    ticks(fresh, 300)
    assert.equal(p.hp, 0)
    assert.equal(fresh.phase, 'match')
  }
  assert.ok(reactions[0] > reactions[1] && reactions[1] > reactions[2])
})

test(
  'network room rejects additional players, permits only the owner to resume, and locks the rules',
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
    const connect = async (m) => {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
      const next = async () => JSON.parse((await once(ws, 'message'))[0].data)
      const send = (cmd) => ws.send(JSON.stringify(cmd))
      await once(ws, 'open')
      send(m)
      return { ws, next, send, first: await next() }
    }
    const host = await connect({
      type: 'create',
      map: 'flare',
      teamSize: 2,
      mode: 'flag',
      hunt: 'hunt',
      difficulty: 'hard',
    })
    const { id, token } = host.first
    assert.equal(host.first.i, 0)
    const s = await host.next()
    assert.equal(s.hunt.mode, 'hunt')
    assert.equal(s.hunt.difficulty, 'hard')
    assert.equal(s.challenge, undefined)
    assert.equal(s.flag, null)
    assert.deepEqual(s.online, [true, true, false, true, false, true, false, true])
    const join = { type: 'join', id }
    assert.equal((await connect(join)).first.reason, 'Room full')
    host.send({ type: 'teamSize', teamSize: 1 })
    host.send({ type: 'settings', values: { goal: 10, seconds: 30, grenades: true } })
    host.send({ type: 'ready', epoch: s.epoch })
    let frame
    do frame = await host.next()
    while (frame.phase !== 'countdown')
    assert.equal(frame.teamSize, 4)
    assert.equal(frame.config.goal, 1)
    assert.equal(frame.config.seconds, 120)
    assert.equal(frame.config.grenades, false)
    host.ws.close()
    await once(host.ws, 'close')
    assert.equal((await connect(join)).first.reason, 'Room full')
    const resumed = await connect({ ...join, token })
    assert.equal(resumed.first.i, 0)
    const r = await resumed.next()
    assert.equal(r.phase, 'ready')
    assert.equal(r.hunt.mode, 'hunt')
    resumed.send({ type: 'leave' })
    await once(resumed.ws, 'close')
    assert.equal((await connect({ ...join, token })).first.reason, 'Room expired')
    assert.equal((await connect({ type: 'create', hunt: 'bad' })).first.reason, 'Invalid drill')
  },
)
