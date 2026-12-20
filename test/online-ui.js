import { frameReader } from './read-frame.js'
import { setup } from './browser.js'
import assert from 'node:assert/strict'
import { version } from '../public/build.js'
import { execFileSync } from 'node:child_process'

// No network interface is exposed by this test. Opt in to test a temporary
// session you have already started, without placing its link in this file.
const live = process.argv.includes('--live')
const [firstMap, secondMap] = process.argv.includes('--new')
  ? ['flare', 'canopy']
  : process.argv.includes('--large')
    ? ['summit', 'breakwater']
    : ['mercato', 'highline']
const { url, tab, done } = await setup({ friends: true })
const lobby = live
  ? execFileSync(process.execPath, ['online.js', '--url'], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .at(-1)
  : url
const scope = new URL(lobby)
const failed = []
let seats = 0
const title = (page, str) =>
  page.waitForFunction((s) => document.querySelector('#title')?.textContent === s, str)
async function player(address) {
  const p = await tab(1100, 650)
  p.setDefaultTimeout(live ? 85000 : 12000)
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(link) {
          window.copied = link
        },
      },
    })
    document.execCommand = () => false
  })
  p.on('response', (r) => {
    const u = new URL(r.url())
    if (!['http:', 'https:'].includes(u.protocol)) return
    if (r.status() >= 400 || !u.href.startsWith(lobby))
      failed.push([r.status(), u.pathname.split('/').at(-1)])
  })
  p.on('websocket', (s) => {
    const read = frameReader()
    s.on('framereceived', ({ payload }) => {
      const message = read(payload)
      if (message.type === 'state') p.state = message
      if (message.type === 'welcome') p.seat = message.i
    })
  })
  const t = Date.now()
  await p.goto(address, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.waitForSelector('#menu:visible')
  await p.waitForSelector('#startup', { state: 'detached' })
  assert.equal(await p.getAttribute('#world', 'data-build'), version)
  const report = await p.evaluate(() => ({
    seconds: Math.round(performance.now()) / 1000,
    bytes: performance.getEntriesByType('resource').reduce((sum, obj) => sum + obj.transferSize, 0),
    glbs: performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.glb')).length,
  }))
  assert.equal(report.glbs, 9)
  console.log('Player', ++seats, (Date.now() - t) / 1000, 's to game', report)
  return p
}
async function copy(p) {
  await p.click('#copy')
  const address = await p.evaluate(() => window.copied)
  assert(address.startsWith(lobby + '#'))
  return address
}
try {
  assert(scope.pathname.startsWith('/friends/') && scope.pathname.endsWith('/'))
  if (live) assert(scope.protocol === 'https:' && scope.hostname.endsWith('.trycloudflare.com'))
  const a = await player(lobby)
  assert.match(await a.textContent('#type'), /Online/)
  assert.equal(await a.locator('#review, #hear-steps').count(), 0)
  await a.click('#share-lobby')
  assert(await a.evaluate((l) => l === window.copied, lobby))
  await a.click('[data-map=' + firstMap + ']')
  await a.click('#action')
  await title(a, 'Room open')
  assert.match(await a.textContent('#sub'), /any network/)
  const first = await copy(a)
  const c = await player(lobby)
  await c.click('[data-map=' + secondMap + ']')
  await c.click('#action')
  await title(c, 'Room open')
  const second = await copy(c)
  assert(first !== second)
  const b = await player(first)
  await Promise.all([a, b].map((p) => title(p, 'Two connected')))
  assert.equal(a.state.map, firstMap)
  assert.equal(b.state.map, firstMap)
  assert.equal(b.seat, 1)
  assert.equal(c.state.map, secondMap)
  assert.equal(c.state.phase, 'warmup')
  console.log('Two independent rooms and guest joining the correct arena passed')
  // Free cursor applies only to our test clients. Recording and OS input are untouched.
  for (const p of [a, b]) await p.check('#free-cursor')
  await a.click('#action')
  await a.waitForSelector('#menu[data-waiting]:visible')
  await b.click('#action')
  await Promise.all([a, b].map((p) => p.waitForSelector('#round-picker:visible')))
  for (const p of [a, b]) await p.keyboard.press('Enter')
  const end = Date.now() + 16000
  while (a.state.phase !== 'live' || b.state.phase !== 'live') {
    assert(Date.now() < end, 'Countdown did not start')
    await a.waitForTimeout(50)
  }
  const x = a.state.players[0].x
  await a.keyboard.down('d')
  await a.keyboard.press('Space')
  const until = Date.now() + 5000
  while (b.state.players[0].y < 0.12 || b.state.players[0].x < x + 0.1) {
    assert(Date.now() < until, 'Guest did not see predicted movement')
    await a.waitForTimeout(10)
  }
  await a.keyboard.up('d')
  console.log('Connected both seats, entered server countdown, guest saw host move and jump')
  assert.equal(c.state.phase, 'warmup')
  b.once('dialog', (d) => d.accept())
  await b.reload({ waitUntil: 'domcontentloaded' })
  await Promise.all([a, b].map((p) => title(p, 'Two connected')))
  assert.equal(b.seat, 1)
  assert.equal(a.state.map, firstMap)
  assert.equal(b.state.map, firstMap)
  await b.click('#leave')
  await title(a, 'Room open')
  await a.click('#leave')
  await c.click('#leave')
  assert.deepEqual(failed, [])
  console.log(
    'Guest refresh, seat recovery and release passed. No missing files or cross-origin requests.',
  )
} finally {
  await done()
}
