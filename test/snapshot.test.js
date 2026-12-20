import { broadcast, snapshotClient } from '../snapshot.js'
import { nativeReader, nativeAvailable, snapshotSession } from '../public/native-reader.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { deflateRawSync } from 'node:zlib'
function peer(mode = 'd1', extensions = '') {
  const ws = {
    extensions,
    writable: true,
    send(message, opts) {
      this.sent = message
      this.opts = opts
    },
  }
  snapshotClient(ws, mode)
  return { ws, read: nativeReader() }
}
const send = (room, text) => broadcast(room, text, (ws) => ws?.writable)
const frame = (i) =>
  JSON.stringify({
    type: 'state',
    map: 'oilrig',
    name: '龍💧Ståge',
    note: '<text & more>',
    constructor: 'string',
    ...(i % 4 ? { extra: true } : {}),
    players: Array.from({ length: 8 }, (_, j) => ({
      j,
      x: Math.sin(i * j * 0.7) * 1e-5,
      y: j * i * Math.PI,
      z: -1.2345678901234567,
      yaw: i * 0.001 * Math.PI,
      tag: i % 3 ? null : 'name',
      air: 5e-324,
      drift: -1.7976931348623157e308,
      gear: { s: 'Rapper' },
    })),
  })
test('byte-exact mixed sockets, stalls, resets, Unicode, extreme numbers and sequence rollover', async () => {
  assert(nativeAvailable())
  const a = peer(),
    b = peer(),
    legacy = peer('legacy'),
    negotiated = peer('d1', 'permessage-deflate')
  const room = { generation: 65515, seats: [a, b, legacy, negotiated] }
  let independent = 0,
    delta = 0
  for (let i = 0; i < 500; i++) {
    if (i === 180 || i === 392) room.seats[1] = peer()
    const c = room.seats[1]
    c.ws.writable = i % 11 !== 8 && i % 11 !== 9
    const raw = i === 300 ? JSON.stringify({ type: 'state', over: 'z'.repeat(34000) }) : frame(i)
    send(room, raw)
    assert(legacy.ws.sent === raw && negotiated.ws.sent === raw)
    for (const { ws, read } of [a, c]) {
      if (!ws.writable) continue
      if (i === 300) assert(ws.sent === raw)
      else {
        assert.equal(ws.opts.compress, false)
        if (ws.sent[0]) {
          delta++
          assert(![0, 301].includes(i))
          if (ws === c.ws) assert(i % 11 !== 10 && i !== 180 && i !== 392)
        } else independent++
      }
      const value = await read(ws.sent)
      assert(JSON.stringify(value) === raw, 'Exact wire-byte comparison')
      value.players?.splice(0)
      value.name = 'changed by local client'
    }
    if (c.ws.writable && c.ws.sent[0] === 1) assert(a.ws.sent === c.ws.sent)
    assert(!room.dictionary || room.dictionary.length <= 32768)
  }
  assert(independent >= 40 && delta > 800)
})
test('malformed, missing and out-of-order frames reject before updating the client', async () => {
  const a = peer(),
    room = { seats: [a] },
    read = nativeReader()
  send(room, frame(1))
  const independent = a.ws.sent
  send(room, frame(2))
  const delta = a.ws.sent
  await assert.rejects(read(delta))
  assert(JSON.stringify(await read(independent)) === frame(1))
  assert(JSON.stringify(await read(delta)) === frame(2))
  await assert.rejects(read(delta))
  for (const payload of [
    Buffer.alloc(0),
    Buffer.alloc(5),
    Buffer.alloc(33101),
    Buffer.from([0, 255, 255, 0, 1, 99]),
  ])
    await assert.rejects(read(payload))
  const invalid = (expected, text) =>
    Buffer.concat([Buffer.from([0, 0, expected, 0, 0]), deflateRawSync(text)])
  await assert.rejects(read(invalid(4, 'hello!')))
  await assert.rejects(read(invalid(41, 'hello!')))
  await assert.rejects(read(invalid(2, '{}')))
  await assert.rejects(read(invalid(3, '???')))
  send(room, frame(3))
  assert(JSON.stringify(await read(a.ws.sent)) === frame(3))
})
test('a short burst drains in order, reconnect restarts independently and links stay bounded', async () => {
  const a = peer(),
    room = { seats: [a] },
    received = []
  const socket = {
    readyState: 1,
    close() {
      this.readyState = 3
    },
  }
  const receiveSnapshots = snapshotSession()
  assert.equal(
    receiveSnapshots(socket, (o) => received.push(o.n)),
    'd1',
  )
  const push = (packet) =>
    socket.onmessage({
      data: packet.buffer.slice(packet.byteOffset, packet.byteOffset + packet.length),
    })
  for (let n = 0; n < 64; n++) {
    send(room, JSON.stringify({ type: 'state', n, angle: Math.sin(n) }))
    push(a.ws.sent)
  }
  for (let j = 0; j < 100 && received.length < 64; j++) await wait(4)
  assert.deepEqual(
    received,
    Array.from({ length: 64 }, (_, i) => i),
  )
  assert.equal(socket.readyState, 1)
  push(Buffer.alloc(65537))
  assert.equal(socket.readyState, 3)
  assert.equal(
    receiveSnapshots({ readyState: 1 }, () => {}),
    undefined,
  )
})
test('a new client will parse a legacy text-only server without requesting extra messages', () => {
  const messages = [],
    socket = { readyState: 1 }
  const receiveSnapshots = snapshotSession()
  receiveSnapshots(socket, (value) => messages.push(value.type))
  for (const type of ['welcome', 'state', 'state'])
    socket.onmessage({ data: JSON.stringify({ type }) })
  assert.deepEqual(messages, ['welcome', 'state', 'state'])
})

test('a text state between binary frames resets the history without reordering the burst', async () => {
  const a = peer()
  const room = { seats: [a] }
  const socket = {
    readyState: 1,
    close() {
      this.readyState = 3
    },
  }
  const results = []
  const receive = snapshotSession()
  assert.equal(
    receive(socket, (m) => results.push(m)),
    'd1',
  )
  const padded = (n, length) => {
    const base = { type: 'state', n, mark: 'Ō💡', data: '' }
    base.data = 'z'.repeat(length - Buffer.byteLength(JSON.stringify(base)))
    return base
  }
  const frames = [
    padded(1, 32768),
    padded(2, 32768),
    padded(3, 33000),
    padded(4, 32600),
    padded(5, 32000),
  ]
  const types = []
  for (const m of frames) {
    send(room, JSON.stringify(m))
    const data = a.ws.sent
    types.push(Buffer.isBuffer(data) ? data[0] : 'text')
    socket.onmessage({ data })
  }
  assert.deepEqual(types, [0, 1, 'text', 0, 1])
  for (let j = 0; j < 200 && results.length < frames.length; j++) await wait(5)
  assert.equal(socket.readyState, 1)
  assert.equal(results.length, frames.length)
  assert(JSON.stringify(results) === JSON.stringify(frames))
})

test('one background tab can abandon an excessive queue without affecting other tabs', async () => {
  const receiver = snapshotSession()
  const delivered = []
  const socket = {
    readyState: 1,
    close() {
      this.readyState = 3
    },
  }
  receiver(socket, (s) => delivered.push(s))
  const a = peer(),
    room = { seats: [a] }
  for (let n = 0; n < 100; n++) {
    send(room, JSON.stringify({ type: 'state', n }))
    socket.onmessage({ data: a.ws.sent })
  }
  assert.equal(socket.readyState, 3)
  await wait(10)
  assert.equal(delivered.length, 0)
  const recovered = { readyState: 1 }
  assert.equal(
    receiver(recovered, (s) => delivered.push(s)),
    undefined,
  )
  recovered.onmessage({ data: '{"type":"state"}' })
  assert.equal(delivered.length, 1)
  assert.equal(
    snapshotSession()({ readyState: 1 }, () => {}),
    'd1',
  )
})
