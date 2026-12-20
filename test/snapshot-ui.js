import assert from 'node:assert/strict'
import { WebSocketServer } from 'ws'
import { setup } from './browser.js'
import { until } from './match-fixture.js'
import { frameReader } from './read-frame.js'

// Simulate a proxy that doesn't forward WebSocket extensions. Limit
// this to the isolated loopback server created by this test process.
const upgrade = WebSocketServer.prototype.handleUpgrade
WebSocketServer.prototype.handleUpgrade = function (req, ...rest) {
  delete req.headers['sec-websocket-extensions']
  return upgrade.call(this, req, ...rest)
}
const { url, tab, done } = await setup({ friends: true })

async function enter(link, legacy = false) {
  const page = await tab(1160, 720)
  page.setDefaultTimeout(15000)
  await page.addInitScript((legacy) => {
    if (legacy) {
      window.DecompressionStream = undefined
      return
    }
    window.DecompressionStream = class extends DecompressionStream {
      constructor(format) {
        if (window.testFallback && format === 'deflate-raw') throw Error('Native stream failed')
        super(format)
      }
    }
  }, legacy)

  page.connections = []
  page.on('websocket', (ws) => {
    const rec = { packed: 0, plain: 0, size: 0, raw: 0 }
    page.connections.push(rec)
    const read = frameReader()
    ws.on('framesent', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'join' || m.type === 'create') rec.offer = m.snapshot
    })
    ws.on('framereceived', ({ payload }) => {
      const m = read(payload)
      if (m.type === 'welcome') rec.seat = m.i
      if (m.type !== 'state') return
      if (Buffer.isBuffer(payload)) {
        if (!rec.packed) assert.equal(payload[0], 0)
        rec.packed++
        rec.size += payload.length
        rec.raw += payload.readUInt16BE(1)
      } else rec.plain++
      rec.state = m
    })
  })
  await page.goto(link)
  await page.waitForSelector('#menu:visible,#arena-tour[open]')
  return page
}

try {
  const host = await enter(url + '?map=oilrig&tour=5&free')
  await host.click('#tour-practice')
  await host.waitForSelector('#hud:visible')
  const a = host.connections[0]
  await until(() => a.packed > 25 && a.state?.practice?.stop === 5)
  assert.equal(a.offer, 'd1')
  assert.equal(a.plain, 0)
  assert(a.size < 0.45 * a.raw)
  assert.equal(a.seat, 0)
  const id = host.url()
  const guest = await enter(id, true)
  await guest.waitForSelector('#title:text-is("Two connected")')
  const b = guest.connections[0]
  await until(() => b.plain > 10 && a.state.phase === 'ready')
  assert.equal(b.offer, undefined)
  assert.equal(b.packed, 0)
  assert.equal(b.seat, 1)
  assert.equal(b.state.map, a.state.map)
  console.log(
    'Native and JSON peers share an arena. Compressed bytes as a fraction of raw',
    (a.size / a.raw).toFixed(3),
  )

  await host.evaluate(() => {
    window.testFallback = true
  })
  await until(() => host.connections[1]?.plain > 15)
  await host.waitForSelector('#title:text-is("Two connected")')
  const c = host.connections[1]
  assert.equal(c.seat, 0)
  assert.equal(c.offer, undefined)
  assert.equal(c.packed, 0)
  assert(host.url() === id)
  assert.equal(c.state.map, 'oilrig')
  assert.equal(c.state.phase, 'ready')
  assert.equal(b.state.phase, 'ready')
  assert.equal(host.connections.length, 2)
  assert.equal(guest.connections.length, 1)
  await guest.click('#leave')
  await host.waitForSelector('#title:text-is("Room open")')
  await host.click('[data-map="flare"]')
  await until(() => c.state.map === 'flare')
  assert.equal(host.connections.length, 2)
  console.log('Forced decoder failure recovered the same host and room on plain JSON.')
} finally {
  WebSocketServer.prototype.handleUpgrade = upgrade
  await done()
}
