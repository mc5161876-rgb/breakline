import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { Game } from '../game.js'
import { rooms } from '../rooms.js'

const network = { timeout: 8000 }
const vote = (epoch) => ({ type: 'ready', epoch })

async function lobby(t) {
  const server = createServer()
  const stop = rooms(server, Game)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    stop()
    server.close()
  })

  return async (request) => {
    const accepting = once(server, 'connection')
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
    const opened = once(ws, 'open')
    const frames = on(ws, 'message', { close: ['close'] })
    const [socket] = await accepting
    // Wait for the server to observe a disconnect before testing a normal return.
    const closed = once(socket, 'close')
    const send = (m) => ws.send(JSON.stringify(m))
    async function next(accept = () => true) {
      for (;;) {
        const { value, done } = await frames.next()
        assert.ok(!done, 'Connection closed before the expected room update')
        const frame = JSON.parse(value[0].data)
        if (accept(frame)) return frame
      }
    }
    await opened
    send(request)
    const intro = await next()
    return {
      intro,
      send,
      resume: { type: 'join', id: intro.id, token: intro.token },
      state: (accept = () => true) => next((m) => m.type === 'state' && accept(m)),
      close: () => {
        ws.close()
        return closed
      },
    }
  }
}

test(
  'a reload overlapping a live seat cannot claim its rival or displace either friend',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create' })
    const join = { type: 'join', id: host.intro.id }
    assert.equal((await open(host.resume)).intro.reason, 'Seat busy')
    const guest = await open(join)
    assert.equal(guest.intro.i, 1)
    assert.equal((await open(guest.resume)).intro.reason, 'Seat busy')
    assert.equal((await open(join)).intro.reason, 'Room full')

    const ready = await host.state((s) => s.phase === 'ready')
    for (const peer of [host, guest]) peer.send(vote(ready.epoch))
    for (const peer of [host, guest]) {
      const s = await peer.state((s) => s.phase === 'countdown')
      assert.deepEqual(s.online, [true, true])
    }
  },
)

test(
  'solo practice survives a refresh but cannot pass to a friend joining while the host is offline',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', map: 'mercato' })
    const { epoch } = await host.state()
    host.send({ type: 'practice', epoch, mode: 'moving' })
    const started = await host.state((s) => s.practice?.time > 0)
    await host.close()

    const solo = await open(host.resume)
    assert.equal(solo.intro.i, 0)
    const restored = await solo.state()
    assert.equal(restored.phase, 'warmup')
    assert.equal(restored.practice.owner, 0)
    assert.equal(restored.practice.mode, 'moving')
    assert.ok(restored.practice.time >= started.practice.time)
    await solo.close()

    const guest = await open({ type: 'join', id: host.intro.id })
    const waiting = await guest.state()
    assert.deepEqual(waiting.online, [false, true])
    assert.equal(waiting.phase, 'paused')
    assert.equal(waiting.practice, null)
    const back = await open(solo.resume)
    const together = await back.state()
    assert.equal(together.phase, 'ready')
    assert.equal(together.practice, null)
    assert.deepEqual(together.online, [true, true])
  },
)

test(
  'a double disconnect in countdown requires two returns and two fresh votes',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create' })
    const guest = await open({ type: 'join', id: host.intro.id })
    const ready = await guest.state()
    for (const peer of [host, guest]) peer.send(vote(ready.epoch))
    await guest.state((s) => s.phase === 'countdown')
    await host.close()
    await guest.state((s) => s.phase === 'paused')
    await guest.close()

    const first = await open(guest.resume)
    const waiting = await first.state()
    assert.equal(first.intro.i, 1)
    assert.equal(waiting.phase, 'paused')
    assert.deepEqual(waiting.online, [false, true])
    const second = await open(host.resume)
    const together = await second.state()
    assert.equal(second.intro.i, 0)
    assert.equal(together.phase, 'ready')
    assert.deepEqual(together.online, [true, true])
    assert.deepEqual(together.ready, [false, false])
    assert.notEqual(together.epoch, ready.epoch)
    first.send(vote(together.epoch))
    await second.state((s) => s.ready[1])
    second.send(vote(together.epoch))
    const restarted = await first.state((s) => s.phase === 'countdown')
    assert.equal(restarted.round, 1)
    assert.deepEqual(restarted.scores, [0, 0])
  },
)

function duel() {
  const game = new Game()
  game.connect(0)
  game.connect(1)
  return game
}

function start(game) {
  const ready = vote(game.epoch)
  game.input(0, ready)
  game.input(1, ready)
  assert.equal(game.phase, 'countdown')
}

function advance(game) {
  for (let i = 0; i < 1000 && ['result', 'countdown'].includes(game.phase); i++) game.tick()
  assert.equal(game.phase, 'live')
}

test('a delayed vote from before reconnect cannot authorize a new countdown', () => {
  const game = duel()
  const old = vote(game.epoch)
  game.disconnect(1)
  game.connect(1)
  assert.notEqual(game.epoch, old.epoch)
  game.input(0, old)
  game.input(1, vote(game.epoch))
  assert.equal(game.phase, 'ready')
  assert.deepEqual(game.ready, [false, true])
  game.input(0, vote(game.epoch))
  assert.equal(game.phase, 'countdown')
})

test('a pending lower goal accounts for the next point, draws and a lower rematch target', () => {
  const game = duel()
  start(game)
  advance(game)
  game.finish(0)
  advance(game)
  game.finish(0)
  advance(game)
  game.input(0, { type: 'settings', values: { goal: 2 } })
  assert.equal(game.config.goal, 5)
  game.finish(0)
  advance(game)
  assert.deepEqual(game.scores, [3, 0])
  assert.equal(game.config.goal, 4)
  game.finish(-1)
  advance(game)
  game.finish(1)
  advance(game)
  assert.deepEqual(game.scores, [3, 1])
  game.finish(0)
  assert.equal(game.phase, 'match')
  assert.equal(game.winner, 0)

  game.input(0, { type: 'settings', values: { goal: 1 } })
  start(game)
  assert.equal(game.round, 1)
  assert.deepEqual(game.scores, [0, 0])
  assert.equal(game.config.goal, 1)
})

test('a result-phase reconnect counts the round once and protects the guest lead on ready', () => {
  const game = duel()
  start(game)
  advance(game)
  game.finish(1)
  advance(game)
  game.input(0, { type: 'settings', values: { goal: 1 } })
  game.finish(1)
  game.disconnect(0)
  game.disconnect(1)
  game.connect(0)
  game.connect(1)
  assert.equal(game.phase, 'ready')
  assert.equal(game.round, 3)
  assert.deepEqual(game.scores, [0, 2])
  assert.equal(game.config.goal, 3)
  game.input(0, { type: 'settings', values: { goal: 1 } })
  assert.equal(game.config.goal, 3)
  start(game)
  assert.equal(game.config.goal, 3)
  assert.equal(game.round, 3)
})

test('a return at the final score preserves the result and invalidates earlier rematch votes', () => {
  const game = duel()
  game.input(0, { type: 'settings', values: { goal: 1 } })
  start(game)
  advance(game)
  game.finish(0)
  const old = vote(game.epoch)
  game.input(0, old)
  assert.deepEqual(game.ready, [true, false])
  game.disconnect(1)
  game.connect(1)
  assert.equal(game.phase, 'match')
  assert.equal(game.winner, 0)
  assert.deepEqual(game.scores, [1, 0])
  assert.deepEqual(game.ready, [false, false])
  game.input(0, old)
  game.input(1, vote(game.epoch))
  assert.equal(game.phase, 'match')
  assert.deepEqual(game.ready, [false, true])
  game.input(0, vote(game.epoch))
  assert.equal(game.phase, 'countdown')
  assert.deepEqual(game.scores, [0, 0])
})
