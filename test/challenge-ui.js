import assert from 'node:assert/strict'
import { buffer } from 'node:stream/consumers'
import { setup } from './browser.js'
import { maps } from '../public/maps.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720)
  page.setDefaultTimeout(15000)
  let state, seat
  page.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'state') state = m
      if (m.type === 'welcome') seat = m.i
    }),
  )
  const press = (key) => page.keyboard.press(key)
  async function until(condition, timeout = 10000) {
    const deadline = Date.now() + timeout
    while (!state || !condition(state)) {
      if (Date.now() > deadline)
        throw Error('Timed out in ' + state?.phase + ' waiting for ' + condition)
      await page.waitForTimeout(20)
    }
  }
  async function start(map) {
    await page.waitForSelector('#menu[data-home]:visible')
    await page.click('#maps [data-map="' + map + '"]')
    await page.waitForSelector('#world[data-map="' + map + '"]')
    await page.click('#challenge')
    await page.waitForSelector('#round-picker:visible')
    await until((s) => s.map === map && s.phase === 'countdown')
    assert.equal(seat, 0)
    assert.deepEqual(state.online, [true, true])
    assert.equal(state.challenge.attempts, 0)
    assert.equal(state.config.seconds, 45)
    assert.equal(state.config.grenades, false)
    assert.equal(state.practice, null)
    assert.match(await page.textContent('#round-picker .eyebrow'), new RegExp(maps[map].name, 'i'))
    assert(await page.isHidden('.pick-utilities'))
    assert(await page.isHidden('#invite'))
  }
  async function home(map, free = true) {
    await page.click('#leave')
    await page.waitForSelector('#menu[data-home] #challenge:visible')
    const address = new URL(page.url())
    assert(!address.hash)
    assert.equal(address.searchParams.get('map'), map)
    assert.equal(await page.getAttribute('#world', 'data-map'), map)
    assert.equal(await page.isChecked('#free-cursor'), free)
    assert(await page.isVisible('#practice'))
    assert(await page.isHidden('#record'))
  }
  async function download() {
    const pending = page.waitForEvent('download')
    await page.click('#save-result')
    const file = await pending
    assert.equal(file.suggestedFilename(), 'Breakline-God-Bot-mercato.png')
    return buffer(await file.createReadStream())
  }
  async function checkImage(bytes) {
    const stats = await page.evaluate(async (png) => {
      const image = await createImageBitmap(
        new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }),
      )
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
      ctx.drawImage(image, 0, 0)
      // A blank WebGL canvas can still produce a valid PNG with a title.
      // Check for scene edges in an area untouched by the caption or logo.
      const { data } = ctx.getImageData(950, 100, 450, 500)
      let edges = 0
      for (let i = 0; i < data.length - 16; i += 16) {
        if (data[i + 3] === 255 && Math.abs(data[i + 1] - data[i + 17]) > 15) edges++
      }
      const heading = ctx.getImageData(65, 310, 850, 140).data
      let ink = 0
      for (let i = 0; i < heading.length; i += 4)
        if (heading[i] > 220 && heading[i + 1] > 220 && heading[i + 2] > 220) ink++
      const dimensions = [image.width, image.height]
      image.close()
      return { dimensions, edges, ink }
    }, bytes.toString('base64'))
    assert.deepEqual(stats.dimensions, [1440, 810])
    assert.ok(stats.edges > 150, 'Missing scene behind result text')
    assert.ok(stats.ink > 2000, 'Missing result title')
  }
  await page.goto(url + '/?free&challenge')
  await page.waitForSelector('#challenge:visible')
  await page.check('#grenades')
  await start('mercato')
  await press('6')
  await press('Enter')
  await page.waitForSelector('#hud:visible')
  await until((s) => s.phase === 'live')
  await page.waitForFunction(() => document.querySelector('#time').textContent.includes(':'))
  assert.equal(await page.textContent('#round'), 'One life')
  assert.equal(await page.textContent('#other-label'), 'God Bot')
  assert.equal(state.appearance[0].style, 'Swift')
  assert(await page.isHidden('#utilities'))
  await press('Escape')
  await page.waitForSelector('#menu[data-bot]:visible')
  assert.match(await page.textContent('#action'), /resume/i)
  assert.match(await page.textContent('#sub'), /clock keeps running/i)
  for (const id of ['invite', 'dev', 'practice', 'maps', 'utility-rule'])
    assert(await page.isHidden('#' + id))
  await press('Shift+g')
  assert(await page.isHidden('#panel'))
  const pausedAt = state.challenge.ticks
  await until((s) => s.challenge.ticks > pausedAt + 4)
  await page.click('#action')
  await page.waitForSelector('#hud:visible')
  await until((s) => s.phase === 'match', 60000)
  await page.waitForSelector('#record:visible')
  assert.equal(state.challenge.attempts, 1)
  assert.equal(state.challenge.style, 'Swift')
  assert.match(await page.textContent('#record span'), /0\s*\/\s*1 won/i)
  assert.match(await page.textContent('#action'), /try again/i)
  assert(await page.isHidden('#hud'))
  assert.equal(await page.evaluate(() => document.pointerLockElement), null)
  const first = await download()
  await checkImage(first)
  await page.click('#open-loadout')
  await press('3')
  await press('Enter')
  await until((s) => s.appearance[0].style === 'Ridge')
  assert.ok(first.equals(await download()), 'Changing the next choice changed a completed result')
  console.log('Challenge launch, live menu, resume, result, and frozen PNG passed')

  // Returning to a completed duel restores the result and leaves the bot
  // ready to play. A result image must not override the next selected item.
  await page.reload()
  await page.waitForSelector('#record:visible')
  await until((s) => s.phase === 'match' && s.ready[1])
  assert.equal(state.challenge.attempts, 1)
  await checkImage(await download())
  await page.click('#action')
  await page.waitForSelector('#round-picker:visible')
  await until((s) => s.phase === 'countdown')
  const selected = await page.getAttribute('[data-pick][aria-pressed=true]', 'data-pick')
  assert.equal(selected, 'Ridge')
  await press('Enter')
  await until((s) => s.phase === 'live')
  assert.equal(state.appearance[0].style, selected)
  assert.equal(await page.getAttribute('#world', 'data-look'), selected)
  assert.equal(state.challenge.attempts, 1)
  await until((s) => s.phase === 'match', 60000)
  await page.waitForSelector('#record:visible')
  assert.equal(state.challenge.attempts, 2)
  assert.equal(state.challenge.style, selected)
  assert.match(await page.textContent('#record span'), /0\s*\/\s*2 won/i)
  const second = await download()
  await checkImage(second)
  assert(!first.equals(second), 'Expected a new result on retry')
  await home('mercato')
  console.log('Completed-result reload, retry, selection and return to lobby passed')

  for (const map of [
    'highline',
    'summit',
    'breakwater',
    'flare',
    'canopy',
    'vault',
    'ridgeline',
    'blackout',
    'hollow',
    'noel',
    'solstice',
    'freighter',
    'oilrig',
    'spillway',
  ]) {
    const free = map === 'spillway'
    await page.setChecked('#free-cursor', free)
    await start(map)
    await page.click('#pick-confirm')
    await page.waitForSelector('#hud:visible')
    if (!free) await page.waitForFunction(() => document.pointerLockElement?.id === 'world')
    await press('Escape')
    await page.waitForSelector('#menu[data-bot]:visible')
    await page.waitForFunction(() => !document.pointerLockElement)
    await home(map, free)
  }
  console.log('Verified all fifteen arena selections and clean returns to the main menu')
} finally {
  await done()
}
