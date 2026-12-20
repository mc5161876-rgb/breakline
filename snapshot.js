import { deflateRawSync } from 'node:zlib'

// WebSocket is ordered. Keep exactly one prior UTF-8 snapshot per room.
// An entering, returning or previously skipped socket gets a standalone
// block. Peers with the same base always share the same compressed bytes.
const receivers = new WeakMap()
export function snapshotClient(ws, offer) {
  if (offer === 'd1' && !ws.extensions.includes('permessage-deflate')) receivers.set(ws, 0)
}

function pack(raw, generation, dictionary) {
  const compressed = deflateRawSync(raw, { level: 3, dictionary })
  const bytes = Buffer.allocUnsafe(5 + compressed.length)
  bytes[0] = dictionary ? 1 : 0
  bytes.writeUInt16BE(raw.length, 1)
  bytes.writeUInt16BE(generation & 65535, 3)
  compressed.copy(bytes, 5)
  return bytes
}

export function broadcast(room, text, writable) {
  const generation = (room.generation ?? 0) + 1
  const small = Buffer.byteLength(text) <= 32768
  let raw, full, delta
  for (const seat of room.seats) {
    const socket = seat?.ws
    if (!writable(socket)) continue
    if (!small || !receivers.has(socket)) {
      socket.send(text, { compress: true })
      continue
    }
    raw ??= Buffer.from(text)
    const aligned = room.dictionary && receivers.get(socket) === room.generation
    const packet = aligned
      ? (delta ??= pack(raw, generation, room.dictionary))
      : (full ??= pack(raw, generation))
    socket.send(packet, { compress: false })
    receivers.set(socket, generation)
  }
  room.generation = generation
  room.dictionary = raw
}
