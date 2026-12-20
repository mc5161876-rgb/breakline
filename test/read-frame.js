import { inflateRawSync } from 'node:zlib'
import assert from 'node:assert/strict'

// Independent decoder for Playwright's wire observations. Give each
// connection its own history, including reconnects to the same seat.
export function frameReader() {
  let history, last
  return (data) => {
    if (typeof data === 'string') {
      const message = JSON.parse(data)
      if (message.type === 'state') history = undefined
      return message
    }
    const current = data.readUInt16BE(3)
    if (data[0]) {
      assert(history)
      assert.equal(current, (last + 1) & 65535)
    }
    history = inflateRawSync(data.subarray(5), { dictionary: data[0] ? history : undefined })
    last = current
    assert.equal(history.length, data.readUInt16BE(1))
    const message = JSON.parse(history)
    assert.equal(message.type, 'state')
    return message
  }
}
