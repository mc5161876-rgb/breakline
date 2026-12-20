import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { startOnlineGame } from '../online-game.js'
import { ready } from '../online.js'
import { relayBytes } from '../tunnel-client.js'

test('the temporary lobby serves only the game and each room needs its own invitation', async (t) => {
  const game = await startOnlineGame()
  t.after(() => game.stop())
  const lobby = game.origin + game.prefix
  assert.match(game.prefix, /^\/friends\/[a-z0-9_-]{28}\/$/i)
  for (const path of [
    '',
    '/',
    'review/',
    '_build',
    'listen.html',
    'footage/preview.mp4',
    'server.js',
    'README.md',
    'package.json',
    'node_modules/three/LICENSE',
    'online.js',
  ]) {
    const res = await fetch(path ? lobby + path : game.origin)
    assert.equal(res.status, 404, path)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
  const response = await fetch(lobby)
  const home = await response.text()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  assert.match(response.headers.get('x-robots-tag'), /noindex/)
  assert.doesNotMatch(home, /href="\/(?:listen|review)/)
  assert.equal((await fetch(lobby + 'client.js', { method: 'POST' })).status, 404)
  for (const [asset, mime] of [
    ['blade-passes.wav', 'audio/wav'],
    ['reload-foley.wav', 'audio/wav'],
    ['skin-foley.wav', 'audio/wav'],
    ['wardrobe-portraits.jpg', 'image/jpeg'],
    ['glove-portraits.jpg', 'image/jpeg'],
  ]) {
    const art = await fetch(lobby + asset)
    assert.equal(art.status, 200, asset)
    assert.equal(art.headers.get('content-type').split(';')[0], mime)
    assert.ok((await art.arrayBuffer()).byteLength > 1024)
  }
  const client = await fetch(lobby + 'client.js')
  assert.equal(client.status, 200)
  assert.match(client.headers.get('cache-control'), /private/)
  assert.equal(client.headers.get('content-encoding'), 'gzip')
  assert.match(await client.text(), /new WebSocket/)
  const wsUrl = lobby.replace('http:', 'ws:') + 'play'
  const a = new WebSocket(wsUrl)
  t.after(() => a.close())
  await once(a, 'open')
  const welcome = once(a, 'message')
  a.send(JSON.stringify({ type: 'create', map: 'mercato' }))
  const room = JSON.parse((await welcome)[0].data)
  assert.equal(room.type, 'welcome')
  assert.notEqual(room.id, room.token)
  assert(!lobby.includes(room.id))
  assert(!lobby.includes(room.token))
})

test('a launcher waits through DNS propagation, relay errors and unrelated pages', async () => {
  const demo = 'https://example.invalid/friends/example/'
  let index = 0
  const signal = new AbortController().signal
  const samples = [
    null,
    new Response('', { status: 502 }),
    new Response('<html>Unavailable</html>', { headers: { 'content-type': 'text/html' } }),
    new Response('Breakline id="world" ./client.js', {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }),
  ]
  const alive = await ready(
    demo,
    signal,
    async (url, options) => {
      assert.equal(url, demo)
      assert.equal(options.redirect, 'error')
      const response = samples[index++]
      if (!response) throw Error('Address still pending')
      return response
    },
    async () => {},
  )
  assert(alive)
  assert.equal(index, 4)
  await assert.rejects(ready(demo, AbortSignal.abort()), { name: 'AbortError' })
})

test('unknown downloads are rejected on every supported platform before writing to disk', () => {
  for (const target of ['darwin-arm64', 'darwin-x64', 'win32-x64', 'linux-x64']) {
    assert.throws(() => relayBytes(target, Buffer.from('wrong file')), /verification/)
  }
})
