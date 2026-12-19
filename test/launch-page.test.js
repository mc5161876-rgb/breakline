import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { hostAddress, launchPage } from '../launch-page.js'

function fakeAddress() {
  return (
    'https://' +
    'example' +
    '.trycloudflare.com/friends/' +
    randomBytes(21).toString('base64url') +
    '/'
  )
}
test('only the host startup shortcut attaches the automatic room flag to a valid lobby', () => {
  const lobby = fakeAddress()
  assert.equal(hostAddress(lobby), lobby + '?host-room')
  for (const bad of [
    undefined,
    lobby + '#anything',
    lobby + '?query',
    lobby.replace('https:', 'http:'),
    lobby.replace('example', 'example.other'),
    lobby.replace('/friends/', '/'),
    lobby.slice(0, -3) + '/',
  ])
    assert.throws(() => hostAddress(bad))
})
test('the launcher displays progress only on its own loopback route and stops cleanly', async (t) => {
  const ui = await launchPage()
  t.after(() => ui.close())
  const base = new URL(ui.address)
  assert.equal(base.hostname, '127.0.0.1')
  for (const other of ['/', 'other', 'status?next=anything']) {
    const r = await fetch(new URL(other, base))
    assert.equal(r.status, 404)
  }
  const home = await fetch(base)
  assert.equal(home.status, 200)
  assert.equal(home.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(home.headers.get('cache-control'), 'no-store')
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.match(await home.text(), /Starting your room/)
  const status = new URL('status', base)
  assert.equal((await fetch(status, { method: 'POST' })).status, 404)
  ui.show('Testing startup')
  assert.deepEqual(await (await fetch(status)).json(), { stage: 'Testing startup' })
  assert.throws(() => ui.enter('https://example.invalid'))
  const lobby = fakeAddress()
  ui.enter(lobby)
  assert.equal((await (await fetch(status)).json()).next, lobby + '?host-room')
  ui.close()
  await assert.rejects(fetch(status))
})
