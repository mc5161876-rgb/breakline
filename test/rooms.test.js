import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { on, once } from 'node:events'
import { rooms } from '../rooms.js'
class Sync {
  data = [0, 0]
  input(i, m) {
    this.data[i] = m.x
  }
  state() {
    return { x: this.data }
  }
  connect() {}
  disconnect() {}
  tick() {}
  leave() {}
}
test(
  'create, join, sync, full, disconnect, reserve, resume, release, expire',
  { timeout: 5000 },
  async (t) => {
    const server = createServer()
    const stop = rooms(server, Sync, 350)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => {
      stop()
      server.close()
    })
    async function open(m) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
      const send = (m) => ws.send(JSON.stringify(m))
      const wait = (fn) =>
        new Promise((res) => {
          function on({ data }) {
            const msg = JSON.parse(data)
            if (fn(msg)) {
              ws.removeEventListener('message', on)
              res(msg)
            }
          }
          ws.addEventListener('message', on)
        })
      await once(ws, 'open')
      send(m)
      return {
        ...(await wait(() => true)),
        send,
        wait,
        close: () => ws.close(),
      }
    }
    const a = await open({ type: 'create' })
    const join = { type: 'join', id: a.id }
    const b = await open(join)
    assert.equal(a.i, 0)
    assert.equal(b.i, 1)
    a.send({ type: 'test', x: 7 })
    b.send({ type: 'test', x: 42 })
    for (const p of [a, b]) assert.deepEqual((await p.wait((m) => m.x?.[1] === 42)).x, [7, 42])
    assert.equal((await open(join)).reason, 'Room full')
    b.close()
    await a.wait((m) => !m.online[1])
    assert.equal((await open(join)).reason, 'Room full')
    const c = await open({ ...join, token: b.token })
    assert.equal(c.i, 1)
    assert.equal((await c.wait((m) => m.online[1])).x[1], 42)
    c.send({ type: 'leave' })
    await a.wait((m) => !m.online[1])
    assert.equal((await open(join)).i, 1)
    a.close()
    await new Promise((r) => setTimeout(r, 500))
    const d = await open(join)
    assert.equal(d.i, 0)
    assert.notEqual(a.token, d.token)
    assert.equal((await open({ type: 'join', id: 'bogus' })).reason, 'Room expired')
  },
)
test('Wi-Fi launcher selects one private interface and ignores public addresses', async () => {
  const { lanHost } = await import('../server.js')
  const address = (ip) => [{ family: 'IPv4', address: ip, internal: false }]
  const interfaces = {
    en1: address('203.0.113.1'),
    utun0: address('10.8.0.1'),
  }
  assert.equal(lanHost(interfaces), undefined)
  assert.equal(lanHost({ ...interfaces, en0: address('192.168.0.2') }), '192.168.0.2')
})

test(
  'idle rooms skip duplicate states but changes and live ticks are immediate',
  { timeout: 7000 },
  async (t) => {
    let ticks = 0
    class Idle extends Sync {
      phase = 'ready'
      tick() {
        ticks++
      }
      state() {
        return { ...super.state(), phase: this.phase }
      }
      input(i, m) {
        super.input(i, m)
        this.phase = m.phase
      }
    }
    const server = createServer()
    const stop = rooms(server, Idle)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => {
      stop()
      server.close()
    })
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
    const frames = on(ws, 'message', { close: ['close'] })
    const next = async () => JSON.parse((await frames.next()).value[0].data)
    const send = (m) => ws.send(JSON.stringify(m))
    await once(ws, 'open')
    send({ type: 'create' })
    assert.equal((await next()).type, 'welcome')
    for (const phase of ['ready', 'paused', 'match']) {
      const initial = await next()
      assert.equal(initial.phase, phase)
      // A duplicate should arrive at the one-second refresh, not the next tick.
      const before = ticks
      assert.deepEqual(await next(), initial)
      assert(ticks - before >= 48)
      send({ type: 'test', x: 2, phase })
      assert.equal((await next()).x[0], 2)
      send({
        type: 'test',
        x: 0,
        phase: { ready: 'paused', paused: 'match', match: 'live' }[phase],
      })
    }
    const first = await next()
    assert.equal(first.phase, 'live')
    const before = ticks
    assert.deepEqual(await next(), first)
    assert(ticks - before < 30)
  },
)
