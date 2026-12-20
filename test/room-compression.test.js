import test from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { WebSocket } from 'ws'
import { start } from '../server.js'

// Watch the server's choice for each kind of message. Never keep the private
// payload. Also check the wire negotiation and read consecutive snapshots
// through the same client, including a client without permessage-deflate.
for (const [policy, perMessageDeflate] of [
  ['reuse gameplay history', true],
  ['reset on each message', { serverNoContextTakeover: true }],
  ['plain frames', false],
]) {
  test('room snapshots and private replies · ' + policy, { timeout: 10000 }, async (t) => {
    const { server, stop } = start(0)
    t.after(() => {
      stop()
      server.close()
    })
    await once(server, 'listening')
    const original = WebSocket.prototype.send
    const sent = []
    t.mock.method(WebSocket.prototype, 'send', function (data, opts, ...args) {
      const type = JSON.parse(data).type
      if (['welcome', 'error', 'state'].includes(type)) sent.push([type, opts?.compress])
      return original.call(this, data, opts, ...args)
    })
    for (const valid of [false, true]) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play', {
        perMessageDeflate,
      })
      t.after(() => ws.terminate())
      const upgrade = once(ws, 'upgrade')
      const frames = on(ws, 'message', { close: ['close'] })
      const closed = once(ws, 'close')
      await once(ws, 'open')
      const features = (await upgrade)[0].headers['sec-websocket-extensions'] ?? ''
      assert.equal(features.includes('client_no_context_takeover'), !!perMessageDeflate)
      assert.equal(
        features.includes('server_no_context_takeover'),
        !!perMessageDeflate?.serverNoContextTakeover,
      )
      ws.send(JSON.stringify({ type: 'create', teamSize: valid ? 1 : 0, map: 'oilrig' }))
      const read = async () => JSON.parse((await frames.next()).value[0])
      const expected = valid ? 'welcome' : 'error'
      assert.equal((await read()).type, expected)
      assert.deepEqual(sent.shift(), [expected, false])
      if (valid) {
        for (let i = 0; i < 3; i++) {
          const snapshot = await read()
          assert.equal(snapshot.type, 'state')
          assert.equal(snapshot.map, 'oilrig')
          assert.equal(snapshot.players.length, 2)
          assert.deepEqual(sent.shift(), ['state', true])
        }
      }
      ws.close()
      await closed
    }
  })
}
