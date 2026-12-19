import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { Game } from '../game.js'
import { rooms } from '../rooms.js'

const network = { timeout: 12000 }

// Exercise the same socket path and browser cookie mechanism as an invite,
// but never open an external interface, tunnel or launcher.
async function lobby(t) {
  const server = createServer()
  const path = '/friends/test/play'
  const stop = rooms(server, Game, 60000, path)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    stop()
    server.close()
  })
  return async (request, cookie) => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + path, {
      headers: cookie ? { cookie } : {},
    })
    const upgrade = once(ws, 'upgrade')
    const frames = on(ws, 'message', { close: ['close'] })
    const closed = once(ws, 'close')
    const send = (m) => ws.send(JSON.stringify(m))
    async function next(accept = () => true) {
      for (;;) {
        const { value, done } = await frames.next()
        assert(!done, 'Socket closed before the expected frame')
        const frame = JSON.parse(value[0])
        if (accept(frame)) return frame
      }
    }
    await once(ws, 'open')
    const [response] = await upgrade
    send(request)
    const hello = await next()
    return {
      ...hello,
      cookie: response.headers['set-cookie'][0].split(';')[0],
      send,
      join: { type: 'join', id: hello.id },
      resume: { type: 'join', id: hello.id, token: hello.token },
      state: (accept = () => true) => next((m) => m.type === 'state' && accept(m)),
      close: () => {
        ws.close()
        return closed
      },
      leave: () => {
        send({ type: 'leave' })
        return closed
      },
    }
  }
}

test('all team sizes assign alternating seats and reject overflow', network, async (t) => {
  const open = await lobby(t)
  for (const teamSize of [0, 5, 1.5, '2', null]) {
    assert.equal((await open({ type: 'create', teamSize })).reason, 'Invalid team size')
  }
  for (const teamSize of [1, 2, 3, 4]) {
    const host = await open({ type: 'create', teamSize })
    const count = 2 * teamSize
    const peers = [host]
    for (let i = 1; i < count; i++) {
      const partial = await host.state((s) => s.online.filter(Boolean).length === i)
      assert.equal(partial.phase, 'warmup')
      assert.equal(partial.teamSize, teamSize)
      assert.equal(partial.players.length, count)
      assert.equal(partial.online.length, count)
      peers.push(await open(host.join))
    }
    assert.deepEqual(
      peers.map((p) => p.i),
      Array.from({ length: count }, (_, i) => i),
    )
    assert.equal(new Set(peers.map((p) => p.token)).size, count)
    assert.equal((await open(host.join)).reason, 'Room full')
    const ready = await host.state((s) => s.phase === 'ready')
    assert(ready.online.every(Boolean))
    assert(!ready.reserved.some(Boolean))
    assert.deepEqual(ready.scores, [0, 0])
    for (const p of peers) {
      assert(!JSON.stringify(ready).includes(p.token))
      p.send({ type: 'ready', epoch: ready.epoch })
    }
    for (const p of peers) {
      const match = await p.state((s) => s.phase === 'countdown')
      assert.equal(match.players.length, count)
    }
    await Promise.all(peers.map((p) => p.leave()))
  }
})

test(
  '4v4 reloads preserve the host and eighth seat, including shared browser cookies',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', teamSize: 4, map: 'highline' })
    for (let i = 1; i < 7; i++) assert.equal((await open(host.join)).i, i)
    const guest = await open(host.join, host.cookie)
    const ready = await host.state((s) => s.phase === 'ready')
    assert.equal(guest.i, 7)
    assert.equal((await open(host.resume, host.cookie)).reason, 'Seat busy')
    await guest.close()
    const paused = await host.state((s) => s.reserved[7])
    assert.equal(paused.phase, 'paused')
    assert(!paused.online[7])
    assert.equal((await open(host.join)).reason, 'Room full')
    await host.close()
    const back = await open(host.resume, host.cookie)
    assert.equal(back.i, 0)
    assert.equal(back.token, host.token)
    assert.equal((await back.state()).reserved[7], true)
    const returned = await open(host.join, guest.cookie)
    assert.equal(returned.i, 7)
    assert.equal(returned.token, guest.token)
    const together = await back.state((s) => s.phase === 'ready')
    assert(!together.reserved.some(Boolean))
    assert(together.epoch > ready.epoch)
    assert(!together.ready.some(Boolean))
  },
)

test(
  'only a lone warmup host can change team size; preserve settings and retire old inputs',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', map: 'mercato' })
    const first = await host.state()
    host.send({ type: 'settings', values: { goal: 7, grenades: true } })
    host.send({ type: 'appearance', style: 'Ridge', suppressed: true })
    host.send({ type: 'utilities', epoch: first.epoch, picks: ['smoke', 'molotov'] })
    host.send({ type: 'teamSize', teamSize: 3, epoch: first.epoch })
    const large = await host.state((s) => s.teamSize === 3)
    assert(large.epoch > first.epoch)
    assert.equal(large.map, 'mercato')
    assert.equal(large.config.goal, 7)
    assert.equal(large.next.goal, 7)
    assert.deepEqual(large.appearance[0], { style: 'Ridge', suppressed: true })
    assert.deepEqual(large.players[0].utilities, ['smoke', 'molotov'])
    assert.equal(large.players[0].ammo, 5)
    host.send({ type: 'teamSize', teamSize: 2, epoch: first.epoch })
    host.send({ type: 'teamSize', teamSize: 20 })
    host.send({ type: 'settings', values: { goal: 4 } })
    assert.equal((await host.state((s) => s.config.goal === 4)).teamSize, 3)
    const guest = await open(host.join)
    assert.equal(guest.i, 1)
    guest.send({ type: 'teamSize', teamSize: 4 })
    host.send({ type: 'teamSize', teamSize: 1 })
    await guest.close()
    const absent = await host.state((s) => s.reserved[1])
    assert.equal(absent.teamSize, 3)
    host.send({ type: 'teamSize', teamSize: 2 })
    host.send({ type: 'settings', values: { goal: 6 } })
    assert.equal((await host.state((s) => s.config.goal === 6)).teamSize, 3)
    const second = await open(host.join)
    assert.equal(second.i, 2)
    const back = await open(guest.resume)
    assert.equal(back.i, 1)
    await back.leave()
    await host.state((s) => !s.reserved[1] && !s.online[1] && s.online[2])
    await host.close()
    const restored = await open({ type: 'create', resumeHost: true }, host.cookie)
    assert.equal(restored.id, host.id)
    assert.equal(restored.token, host.token)
    assert.equal(restored.i, 0)
    assert.equal((await restored.state()).teamSize, 3)
    assert.equal((await open(back.resume)).reason, 'Seat expired')
    await second.leave()
    await restored.state((s) => !s.online[2])
    restored.send({ type: 'teamSize', teamSize: 1 })
    const duel = await restored.state((s) => s.teamSize === 1)
    assert.deepEqual(duel.online, [true, false])
    restored.send({ type: 'practice', mode: 'moving', epoch: duel.epoch })
    await restored.state((s) => s.practice?.mode === 'moving')
    restored.send({ type: 'teamSize', teamSize: 4 })
    restored.send({ type: 'settings', values: { goal: 3 } })
    assert.equal((await restored.state((s) => s.config.goal === 3)).teamSize, 1)
  },
)
