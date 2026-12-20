import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildHosted, startOnlineGame } from '../online-game.js'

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
    'reload-foley.wav',
    'skin-foley.wav',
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

test('prebuilt hosted games reuse unchanged media across distinct client releases', async (t) => {
  const directory = pathToFileURL((await mkdtemp(join(tmpdir(), 'breakline-cache-'))) + sep)
  t.after(() => rm(directory, { recursive: true, force: true }))
  async function release(version) {
    const bundle = Buffer.from('export const version = ' + version)
    await buildHosted(directory, bundle)
    const { origin, prefix, stop } = await startOnlineGame({ hosted: true, directory })
    t.after(stop)
    const html = await (await fetch(origin + prefix)).text()
    const base = new URL(html.match(/<base href="([^"]+)"/)[1], origin + prefix)
    const media = JSON.parse(html.match(/id="game-assets">([^<]+)<\/script>/)[1])
    const js = await fetch(new URL('client.js', base))
    assert.deepEqual(Buffer.from(await js.arrayBuffer()), bundle)
    assert(html.includes('as="fetch" crossorigin href="' + media['./props.glb'] + '"'))
    assert(html.includes('as="fetch" crossorigin href="' + media['./kit-shading.bin'] + '"'))
    const css = await (await fetch(new URL('startup.css', base))).text()
    assert(css.includes(media['./arena-spillway.png']))
    return { origin, base, media }
  }
  const a = await release(1)
  const b = await release(2)
  assert.notEqual(a.base.pathname, b.base.pathname)
  assert.deepEqual(a.media, b.media)
  assert.equal((await fetch(b.origin + a.base.pathname + 'client.js')).status, 404)
  for (const name of [
    'props.glb',
    'actor-detail.bin',
    'kit-shading.bin',
    'footsteps.wav',
    'clouds.png',
  ]) {
    const bytes = await readFile(new URL('../public/' + name, import.meta.url))
    const hash = createHash('sha256').update(bytes).digest('base64url').slice(0, 22)
    const path = b.media['./' + name]
    assert.equal(path, '/friends/lobby/file-' + hash + '/' + name)
    const address = b.origin + path
    for (const encoding of ['identity', 'gzip']) {
      const response = await fetch(address, { headers: { 'Accept-Encoding': encoding } })
      assert.equal(response.status, 200)
      assert.match(response.headers.get('cache-control'), /immutable/)
      if (name.endsWith('.bin')) {
        assert.equal(response.headers.get('content-type'), 'application/octet-stream')
        assert.equal(response.headers.get('content-encoding'), encoding === 'gzip' ? 'gzip' : null)
      }
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
      const cached = await fetch(address, {
        headers: { 'If-None-Match': response.headers.get('etag') },
      })
      assert.equal(cached.status, 304)
    }
    assert.equal((await fetch(address.replace(hash, 'invalid'))).status, 404)
  }
  assert.equal((await fetch(b.origin + '/friends/lobby/manifest.json')).status, 404)
})
