import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startOnlineGame } from '../online-game.js'

test('hosted lobby keeps a stable route and serves only game assets', async (t) => {
  const { origin, stop } = await startOnlineGame({ hosted: true })
  t.after(stop)
  const lobby = await fetch(origin + '/?training')
  assert.equal(lobby.url, origin + '/friends/lobby/?training')
  assert.equal(lobby.status, 200)
  assert.equal(await (await fetch(origin + '/healthz')).text(), 'ok')
  assert.equal((await fetch(origin + '/friends/lobby/server.js')).status, 404)
  const client = await fetch(origin + '/friends/lobby/client.js')
  assert.equal(client.status, 200)
  assert.match(client.headers.get('cache-control'), /no-cache/)
})

test('a lobby reload reuses only the current build’s static game files', async (t) => {
  const { origin, prefix, stop } = await startOnlineGame({ hosted: true })
  t.after(stop)
  const url = origin + prefix
  const page = await fetch(url)
  const [, path] = (await page.text()).match(/<base href="(\.\/assets-[\w-]{22}\/)"\s*\/>/) ?? []
  assert.ok(path)
  assert.equal(page.headers.get('cache-control'), 'no-store')
  assert.equal(page.headers.get('etag'), null)
  const bucket = new URL(path, url)
  for (const file of [
    'client.js',
    'props.glb',
    'blade-passes.wav',
    'wardrobe-portraits.jpg',
    'glove-portraits.jpg',
  ]) {
    const item = new URL(file, bucket)
    const initial = await fetch(item, { method: 'HEAD' })
    assert.equal(initial.status, 200)
    assert.match(initial.headers.get('cache-control'), /private, max-age=\d+, immutable/)
    const tag = initial.headers.get('etag')
    assert.ok(tag.startsWith('W/"'))
    const cached = await fetch(item, { headers: { 'If-None-Match': '"other", ' + tag.slice(2) } })
    assert.equal(cached.status, 304)
    assert.equal(cached.headers.get('etag'), tag)
    assert.equal(cached.headers.get('vary'), 'Accept-Encoding')
    assert.equal(await cached.text(), '')
  }
  const stale = await fetch(new URL('client.js', bucket), {
    headers: { 'If-None-Match': '"outdated"' },
  })
  assert.equal(stale.status, 200)
  assert.match(await stale.text(), /new WebSocket/)
  for (const target of [
    bucket,
    new URL('server.js', bucket),
    new URL('play', bucket),
    new URL('assets-previous/client.js', url),
  ]) {
    const res = await fetch(target)
    assert.equal(res.status, 404)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
})
