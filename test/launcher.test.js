import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { version, protocol, latestPreview, localPort } from '../public/build.js'
import { start, compatibleServer } from '../server.js'
import { Game } from '../game.js'

const cli = fileURLToPath(new URL('../server.js', import.meta.url))
const launch = (port) =>
  promisify(execFile)(process.execPath, [cli], {
    env: { ...process.env, PORT: String(port) },
    timeout: 5000,
  })

test('a second launcher recognizes an active game and leaves the original running', async (t) => {
  const { server, stop } = start(0)
  await once(server, 'listening')
  t.after(() => {
    stop()
    server.close()
  })
  const { port, address } = server.address()
  assert.equal(address, '127.0.0.1')
  assert.equal(new Game().state().protocol, protocol)
  assert(await compatibleServer(port))
  const { stdout, stderr } = await launch(port)
  assert.equal(stderr, '')
  assert.match(stdout, /already running/)
  const base = 'http://127.0.0.1:' + port
  assert.deepEqual(await (await fetch(base + '/_build')).json(), {
    name: 'breakline',
    version,
    protocol,
  })
  for (const [name, mime] of Object.entries({
    '/': 'text/html',
    '/ridge-grass.jpg': 'image/jpeg',
    '/ridge-trail.jpg': 'image/jpeg',
    '/ridge-granite.jpg': 'image/jpeg',
    '/arena-mercato.png': 'image/png',
    '/footsteps.wav': 'audio/wav',
  })) {
    const response = await fetch(base + name)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), mime)
    assert((await response.arrayBuffer()).byteLength > 1000)
  }
})

test('the launcher declines an unrelated server or a stale version', async (t) => {
  let info = { name: 'other', version, protocol }
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(info))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const { port } = server.address()
  assert.equal(await compatibleServer(port), false)
  info = { name: 'breakline', version: '0.5-preview', protocol }
  assert.equal(await compatibleServer(port), false)
  await assert.rejects(
    launch(port),
    (err) => err.code === 1 && err.stderr.includes('in use') && !err.stderr.includes('Unhandled'),
  )
})

test('older loopback bookmarks find the new game while live invitations and custom hosts stay put', async () => {
  const alternate = localPort === 4181 ? 4182 : 4181
  const origin = 'http://127.0.0.1:' + alternate + '/'
  const info = { name: 'breakline', protocol: protocol - 1 }
  const read = async (path) => {
    assert.equal(path, '/_build')
    return { json: async () => info }
  }
  const fresh = new URL(origin + '?practice&map=highline')
  assert.equal(
    await latestPreview(fresh, read),
    'http://127.0.0.1:' + localPort + '/?practice&map=highline',
  )
  let requests = 0
  for (const url of [
    origin + '#room-stays-local',
    'http://localhost:' + localPort + '/',
    'http://127.0.0.1:8000/',
    'http://192.168.0.12:' + alternate + '/',
    'https://example.org:' + alternate + '/',
  ]) {
    assert.equal(
      await latestPreview(new URL(url), () => {
        requests++
      }),
      null,
    )
  }
  assert.equal(requests, 0)
  info.name = 'other'
  assert.equal(await latestPreview(fresh, read), null)
  info.name = 'breakline'
  for (const value of [protocol, protocol + 1, null, 'old']) {
    info.protocol = value
    assert.equal(await latestPreview(fresh, read), null)
  }
  assert.equal(
    await latestPreview(fresh, async () => {
      throw Error('No metadata')
    }),
    null,
  )
})
