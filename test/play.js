import { version } from '../public/build.js'
import { setup } from './browser.js'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const { url, tab, done } = await setup({ wifi: process.argv.includes('--wifi') })
const dir = await mkdtemp(join(tmpdir(), 'breakline-'))
const wait = async (fn, label, timeout = 12000) => {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (await fn()) return
    await new Promise((r) => setTimeout(r, 40))
  }
  throw Error(label)
}
function observe(p) {
  p.setDefaultTimeout(9000)
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') p.state = m
      if (m.type === 'welcome') p.seat = m.i
    }),
  )
}
const ready = async (p, firstVote = false) => {
  await p.bringToFront()
  const warmup = p.state.phase === 'warmup'
  await p.click('#action')
  if (firstVote) {
    await p.waitForSelector('#menu[data-waiting]:visible')
    assert(await p.isDisabled('#action'))
    assert(await p.isVisible('#leave'))
    assert(await p.isHidden('#hud'))
    assert.equal(await p.evaluate(() => document.pointerLockElement), null)
  } else await p.waitForSelector(warmup ? '#hud:visible' : '#round-picker:visible')
}
async function pick(p, number, name, confirm = true) {
  await p.bringToFront()
  await p.waitForSelector('#round-picker:visible')
  assert(await p.isHidden('#hud'))
  await p.keyboard.press(number)
  assert.equal(await p.getAttribute('[data-pick][aria-pressed=true]', 'data-pick'), name)
  if (confirm) {
    await p.click('#pick-confirm')
    await p.waitForSelector('#hud:visible')
  }
}
const title = async (p, t) =>
  p.waitForFunction((s) => document.querySelector('#title').textContent === s, t)
try {
  const a = await tab(960, 600)
  observe(a)
  await a.goto(url)
  await a.click('#settings')
  await a.check('input[name=dot]')
  await a.getByText('Done', { exact: true }).click()
  await a.click('#action')
  await title(a, 'Room open')
  const link = await a.inputValue('#link')
  assert.equal(link, a.url())
  await a.click('#dev')
  await a.fill('[name=goal]', '1')
  assert.equal(await a.inputValue('[name=pickSeconds]'), '5')
  await a.fill('[name=pickSeconds]', '6')
  await a.click('#fields button')
  await wait(() => a.state.config.goal === 1 && a.state.config.pickSeconds === 6, 'host settings')
  await ready(a)
  assert(await a.evaluate(() => document.pointerLockElement === document.getElementById('world')))
  await a.keyboard.down('a')
  await wait(() => a.state.players[0].x < -3, 'walk')
  await a.keyboard.up('a')
  await a.mouse.click(450, 300)
  await wait(() => a.state.players[0].shot > 0, 'fire')
  await a.keyboard.press('f')
  await a.fill('#bl-note', 'A local note')
  const dl = a.waitForEvent('download')
  await a.click('[data-download]')
  await (await dl).saveAs(join(dir, 'report.html'))
  const report = await readFile(join(dir, 'report.html'), 'utf8')
  for (const marker of [
    'Actual game screenshot',
    'data:image/png;base64,',
    'A local note',
    version,
    'Harbor',
    'yaw',
  ])
    assert(report.includes(marker))
  assert(!report.includes(link.split('#')[1]))
  console.log('Created room, applied rules, locked mouse, moved, fired and downloaded local report')
  const b = await tab(960, 600)
  observe(b)
  await b.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('no lock'))
  })
  await b.goto(link)
  await title(b, 'Two connected')
  await title(a, 'Two connected')
  assert.equal(b.seat, 1)
  assert.equal(await a.getAttribute('#world', 'data-character'), 'Harbor')
  assert.equal(await b.getAttribute('#world', 'data-character'), 'Flint')
  assert.equal(b.state.config.goal, 1)
  assert.equal(b.state.config.pickSeconds, 6)
  const c = await tab(800, 600)
  await c.goto(link)
  await title(c, 'Room full')
  await c.close()
  console.log('Second browser joined, third saw Room full')
  await ready(b, true)
  await ready(a)
  await pick(b, '1', 'Ember')
  await pick(a, '2', 'Delta')
  await a.waitForFunction(() => document.pointerLockElement === document.getElementById('world'))
  await wait(() => a.state.phase === 'live' && b.state.phase === 'live', 'start round')
  for (const page of [a, b])
    assert.deepEqual(
      page.state.appearance.map((p) => p.style),
      ['Delta', 'Ember'],
    )
  await a.keyboard.down('d')
  await wait(() => b.state.players[0].x > -1.25, 'other sees movement')
  await a.keyboard.up('d')
  await a.mouse.down()
  await wait(() => b.state.players[0].shot > 0, 'other sees shot')
  await a.mouse.up()
  console.log(
    'Both ready, countdown completed, synchronized movement and shots, fallback input works',
  )
  // Step into the open lane. Use the observed poses to set the test mouse delta.
  for (let n = 0; n < 8; n++) {
    const x = a.state.players[0].x
    if (x > 4.9 && x < 5.94) break
    const key = x < 5.4 ? 'd' : 'a'
    await a.keyboard.down(key)
    await new Promise((r) => setTimeout(r, (Math.abs(5.4 - x) * 1000) / 5.6))
    await a.keyboard.up(key)
    await new Promise((r) => setTimeout(r, 380))
  }
  const pages = [a, b]
  await wait(() => pages.every((page) => page.state.players[0].bloom === 0), 'movement settled')
  const [p, q] = a.state.players
  for (const page of pages) {
    assert.equal(page.state.players[0].shot, p.shot)
    assert.equal(page.state.players[1].hp, 100)
  }
  const dx = Math.round((p.yaw - Math.atan2(p.x - q.x, p.z - q.z)) / 0.002)
  console.log('Browser shot test from', p.x, p.z)
  await a.evaluate(
    (dx) => window.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: 9 })),
    dx,
  )
  await a.keyboard.press('j')
  await wait(() => pages.every((page) => page.state.players[1].hp === 66), 'body hit')
  await b.waitForFunction(() => Number(document.querySelector('#damage').style.opacity) > 0.15)
  await wait(() => b.state.players[1].regenWait < 15, 'six-second cooldown')
  assert.equal(b.state.players[1].hp, 66)
  await b.waitForFunction(() => document.querySelector('#life-state').textContent === 'Recovering')
  await wait(() => pages.every((page) => page.state.players[1].hp === 100), 'recovery replicated')
  console.log('Body hit, red vignette, six-second delay and synchronized healing passed')
  await a.evaluate(() => window.dispatchEvent(new MouseEvent('mousemove', { movementY: -9 })))
  await a.mouse.down()
  await a.mouse.up()
  await wait(() => pages.every((page) => page.state.players[0].shot > p.shot + 1), 'final shot')
  for (const page of pages) {
    const [shooter, rival] = page.state.players
    assert.equal(shooter.shot, p.shot + 2)
    assert.equal(shooter.impact.headshot, true)
    assert.equal(rival.hp, 0)
    assert.equal(page.state.phase, 'match')
    assert.deepEqual(page.state.scores, [1, 0])
  }
  await title(a, 'You won')
  await title(b, 'Rival won')
  for (const page of pages) assert.match(await page.innerText('#menu'), /\bHeadshot\b/)
  console.log('Both browsers confirmed a single headshot from full health and showed the result')
  await ready(b, true)
  await ready(a)
  await pick(b, '4', 'Quarry', false)
  await pick(a, '1', 'Ember', false)
  await wait(() => a.state.phase === 'live' && b.state.phase === 'live', 'rematch')
  assert.deepEqual(a.state.scores, [0, 0])
  for (const page of [a, b]) {
    assert.deepEqual(
      page.state.appearance.map((p) => p.style),
      ['Ember', 'Quarry'],
    )
    assert(await page.isHidden('#round-picker'))
  }
  assert((await a.isVisible('#hud')) && (await b.isVisible('#hud')))
  assert.equal(await a.evaluate(() => document.pointerLockElement), null)
  await a.mouse.click(480, 300)
  await a.waitForFunction(() => document.pointerLockElement === document.getElementById('world'))
  const clickSeq = a.state.players[0].seq
  await wait(() => b.state.players[0].seq > clickSeq + 5, 'mouse capture reached the next inputs')
  assert.equal(b.state.players[0].shot, 0, 'the capture click must not fire')
  const guestStart = b.state.players[1].z
  await b.keyboard.down('w')
  await wait(
    () => a.state.players[1].z > guestStart + 0.1,
    'guest can move after automatic selection',
  )
  await b.keyboard.up('w')
  console.log('Browser match, final score, rematch votes, countdown and fresh active HUD')
  await b.reload()
  await title(b, 'Two connected')
  await title(a, 'Two connected')
  assert.equal(b.seat, 1)
  assert.equal(await a.getAttribute('#world', 'data-character'), 'Harbor')
  assert.equal(await b.getAttribute('#world', 'data-character'), 'Flint')
  await ready(b, true)
  await ready(a)
  await wait(() => a.state.phase === 'countdown', 'reconnected countdown')
  await pick(b, '3', 'Ridge')
  await b.keyboard.press('Escape')
  await b.click('#leave')
  await title(a, 'Room open')
  await a.click('#settings')
  assert(await a.isChecked('input[name=dot]'))
  console.log(
    'Reload restored seat, both restarted, explicit leave released seat and aim settings persisted',
  )
} finally {
  await done()
  await rm(dir, { recursive: true, force: true })
}
