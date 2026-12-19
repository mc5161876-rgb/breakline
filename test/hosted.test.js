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
