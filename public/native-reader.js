// Optional dependency-free receiver. A browser that cannot inflate raw
// DEFLATE can omit the capability and continue receiving ordinary JSON.
export function nativeAvailable() {
  try {
    new DecompressionStream('deflate-raw')
    return true
  } catch {
    return false
  }
}

// DEFLATE permits a leading uncompressed non-final block. Feed the
// previous JSON bytes into the native history window as that block,
// then keep only the output for the new state. No custom inflater.
async function restore(payload, base, n) {
  const prefix = base?.length ?? 0
  const input = new Uint8Array((base ? 5 + prefix : 0) + payload.length)
  if (base) {
    const header = new DataView(input.buffer)
    header.setUint16(1, prefix, true)
    header.setUint16(3, ~prefix, true)
    input.set(base, 5)
  }
  input.set(payload, input.length - payload.length)
  const stream = new DecompressionStream('deflate-raw')
  const writer = stream.writable.getWriter()
  const reader = stream.readable.getReader()
  const bytes = new Uint8Array(n)
  async function drain() {
    let at = -prefix
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      if (at + value.length > n) {
        await reader.cancel()
        throw Error('Snapshot overflow')
      }
      bytes.set(value.subarray(Math.max(0, -at)), Math.max(0, at))
      at += value.length
    }
    if (at !== n) throw Error('Incorrect snapshot length')
  }
  await Promise.all([drain(), writer.write(input), writer.close()])
  return bytes
}
export function nativeReader() {
  const utf8 = new TextDecoder('utf-8', { fatal: true })
  let previous, sequence
  return async (data) => {
    if (typeof data === 'string') {
      const message = JSON.parse(data)
      if (message.type === 'state') previous = sequence = undefined
      return message
    }
    const packet = new Uint8Array(data)
    const n = (packet[1] << 8) | packet[2]
    const current = (packet[3] << 8) | packet[4]
    if (
      packet.length <= 5 ||
      packet.length > 33100 ||
      packet[0] > 1 ||
      !n ||
      n > 32768 ||
      (packet[0] && (!previous || current !== ((sequence + 1) & 65535)))
    )
      throw Error('Unexpected snapshot')
    const bytes = await restore(packet.subarray(5), packet[0] ? previous : undefined, n)
    const state = JSON.parse(utf8.decode(bytes))
    if (state?.type !== 'state') throw Error('Invalid snapshot')
    previous = bytes
    sequence = current
    return state
  }
}

// Offer once per tab. A failed native implementation can recover the
// same seat on plain JSON without getting stuck in a reconnect loop.
export function snapshotSession() {
  let offer = nativeAvailable() ? 'd1' : undefined
  return (socket, receive) => {
    socket.binaryType = 'arraybuffer'
    let read
    let pending = Promise.resolve()
    let frames = 0,
      queued = 0
    function fallback() {
      offer = undefined
      socket.close()
    }
    socket.onmessage = ({ data }) => {
      if (socket.readyState !== 1) return
      // Preserve the normal synchronous JSON path for welcome, rejection,
      // old servers, and connections with WebSocket compression.
      if (!read && typeof data === 'string') return receive(JSON.parse(data))
      read ??= nativeReader()
      const length = typeof data === 'string' ? data.length * 2 : data.byteLength
      queued += length
      // Bound both work and memory if a background tab stalls. A raw
      // oversize state can be interleaved with compact ones.
      if (++frames > 90 || queued > 262144 || (typeof data !== 'string' && length > 33100))
        return fallback()
      pending = pending.then(async () => {
        let frame
        try {
          if (socket.readyState !== 1) return
          frame = await read(data)
        } catch {
          fallback()
          return
        } finally {
          frames--
          queued -= length
        }
        // Keep application errors visible without breaking the decoder.
        queueMicrotask(() => {
          if (socket.readyState === 1) receive(frame)
        })
      })
    }
    return offer
  }
}
