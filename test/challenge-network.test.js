import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { Game } from '../game.js'
import { rooms } from '../rooms.js'

test(
  'God Bot reserves the rival seat and releases its room when the human leaves or expires',
  {
    timeout: 12000,
  },
  async (t) => {
    const server = createServer()
    const grace = 800
    const stop = rooms(server, Game, grace)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => {
      stop()
      server.close()
    })

    async function open(request) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
      const closed = once(ws, 'close')
      const send = (m) => ws.send(JSON.stringify(m))
      const frames = []
      ws.addEventListener('message', ({ data }) => frames.push(JSON.parse(data)))
      async function next(type, phase) {
        for (let i = 0; i < 200; i++) {
          while (frames.length) {
            const message = frames.shift()
            if (!type || (message.type === type && (!phase || message.phase === phase)))
              return message
          }
          if (ws.readyState === ws.CLOSED) break
          await delay(10)
        }
        assert.fail('Missing ' + (type ?? 'first') + ' frame for ' + request.type)
      }
      await once(ws, 'open')
      send(request)
      return { intro: await next(), send, next, closed, close: () => ws.close() }
    }

    const host = await open({ type: 'create', challenge: true, map: 'mercato' })
    assert.equal(host.intro.i, 0)
    const startup = await host.next('state')
    assert.equal(startup.map, 'mercato')
    assert.deepEqual(startup.online, [true, true])
    assert.deepEqual(startup.ready, [false, true])
    assert.equal(startup.challenge.attempts, 0)
    assert.equal(startup.config.seconds, 45)
    const join = { type: 'join', id: host.intro.id }
    const reconnect = { ...join, token: host.intro.token }
    assert.equal((await open(join)).intro.reason, 'Room full')
    host.send({ type: 'ready' })
    await host.next('state', 'countdown')
    host.close()
    await host.closed

    // A fresh browser cannot take either slot during the reconnect window.
    assert.equal((await open(join)).intro.reason, 'Room full')
    const back = await open(reconnect)
    assert.equal(back.intro.i, 0)
    const restored = await back.next('state')
    assert.equal(restored.phase, 'ready')
    assert.deepEqual(restored.ready, [false, true])
    assert.equal(restored.map, startup.map)
    assert.equal(restored.challenge.attempts, 0)
    back.close()
    await back.closed
    await delay(grace + 120)
    assert.equal((await open(reconnect)).intro.reason, 'Room expired')

    const second = await open({ type: 'create', challenge: true, map: 'highline' })
    assert.equal((await second.next('state')).map, 'highline')
    second.send({ type: 'leave' })
    await second.closed
    assert.equal((await open({ type: 'join', id: second.intro.id })).intro.reason, 'Room expired')

    // A subsequent regular room must still accept both human players.
    const normal = await open({ type: 'create' })
    assert.equal((await normal.next('state')).challenge, undefined)
    const guest = await open({ type: 'join', id: normal.intro.id })
    assert.equal(guest.intro.i, 1)
    assert.equal((await guest.next('state')).phase, 'ready')
    normal.close()
    guest.close()
    await Promise.all([normal.closed, guest.closed])
  },
)
