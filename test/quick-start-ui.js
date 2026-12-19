import assert from 'node:assert/strict'
import { setup } from './browser.js'

async function player(tab, touch = false) {
  const page = touch
    ? await tab(390, 780, { isMobile: true, hasTouch: true })
    : await tab(1280, 720)
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, options, ...rest) {
      if (type === 'webgl2' && this.id === 'world' && !window.worldPower) {
        window.worldPower = options?.powerPreference
      }
      return getContext.call(this, type, options, ...rest)
    }
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(link) {
          if (window.blockCopy) throw new DOMException('Denied in test', 'NotAllowedError')
          window.copied = link
        },
      },
    })
    document.execCommand = () => false
  })
  page.requests = []
  page.seats = []
  page.on('websocket', (socket) => {
    const flag = new URL(page.url()).searchParams.has('host-room')
    socket.on('framesent', ({ payload }) => {
      const { type } = JSON.parse(payload)
      if (type === 'create' || type === 'join') page.requests.push({ type, flag })
    })
    socket.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'welcome') page.seats.push(msg.i)
      if (msg.type === 'state') page.state = msg
    })
  })
  return page
}

async function lobby(page, title) {
  await page.waitForSelector('#startup', { state: 'detached' })
  await page.locator('#menu #title').getByText(title, { exact: true }).waitFor()
}

async function checkLayout(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => document.fonts.ready)
  const problems = await page.evaluate(() => {
    const actions = ['copy', 'link', 'action', 'practice', 'leave'].map((id) =>
      document.getElementById(id),
    )
    return actions
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.left < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight ||
          r.height < 40 ||
          (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1) ||
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
      })
      .map((el) => el.id)
  })
  assert.deepEqual(problems, [], 'Invitation actions at ' + width + '×' + height)
}

const { url, tab, done } = await setup({ friends: true })
try {
  const host = await player(tab)
  await host.goto(url + '?host-room')
  await lobby(host, 'Room open')
  assert.deepEqual(host.requests, [{ type: 'create', flag: false }])
  assert.deepEqual(host.seats, [0])
  assert.equal(await host.evaluate(() => window.worldPower), 'high-performance')
  assert.equal(host.state.phase, 'warmup')
  assert.equal(host.state.practice, null)
  assert(await host.isVisible('#menu[data-inviting] #copy'))
  assert(await host.isHidden('#share-lobby'))
  assert.match(await host.textContent('#sub'), /private link/i)
  const link = await host.inputValue('#link')
  assert(link.startsWith(url + '#') && link === host.url(), 'Only the private invitation is shared')
  assert(await host.evaluate(() => !window.copied), 'Opening a room must not write the clipboard')
  await host.keyboard.press('Enter')
  await host
    .locator('#copy')
    .getByText(/link copied/i)
    .waitFor()
  assert(await host.evaluate((link) => window.copied === link, link))
  for (const [width, height] of [
    [320, 568],
    [390, 780],
    [568, 320],
    [1024, 540],
    [1280, 720],
  ])
    await checkLayout(host, width, height)

  await host.click('[data-map=mercato]')
  await host.waitForSelector('#world[data-map=mercato]')
  assert(host.url() === link)
  await host.reload()
  await lobby(host, 'Room open')
  assert.deepEqual(host.requests, [
    { type: 'create', flag: false },
    { type: 'join', flag: false },
  ])
  assert.deepEqual(host.seats, [0, 0])
  assert.equal(host.state.map, 'mercato')
  assert(await host.evaluate(() => !window.copied))
  await host.click('#copy')
  assert(await host.evaluate((link) => window.copied === link, link))
  await host.check('#free-cursor')
  await host.click('#action')
  await host.waitForSelector('#hud:visible')
  await host.keyboard.press('Escape')
  await lobby(host, 'Room open')

  // Even a mixed link must join the existing room, never create a second one.
  const guest = await player(tab, true)
  await guest.goto(url + '?host-room' + new URL(link).hash)
  for (const p of [guest, host]) {
    await lobby(p, 'Two connected')
    assert.equal(p.state.map, 'mercato')
    assert(await p.isHidden('#invite'))
    assert(await p.isHidden('#menu[data-inviting]'))
    assert.match(await p.textContent('#action'), /Ready up/)
    assert(await p.isEnabled('#action'))
  }
  assert.deepEqual(guest.seats, [1])
  assert.deepEqual(guest.requests, [{ type: 'join', flag: false }])
  await guest.tap('#action')
  await guest.waitForSelector('#menu[data-waiting]')
  await host.click('#action')
  await Promise.all([host, guest].map((p) => p.waitForSelector('#round-picker:visible')))
  guest.once('dialog', (d) => d.accept())
  await guest.reload()
  await lobby(guest, 'Two connected')
  await lobby(host, 'Two connected')
  assert.deepEqual(guest.seats, [1, 1])
  await guest.tap('#leave')
  await lobby(host, 'Room open')
  assert(await host.isVisible('#menu[data-inviting] #copy'))
  await host.click('#leave')
  await lobby(host, 'Breakline')
  assert(host.url() === url)
  await host.reload()
  await lobby(host, 'Breakline')
  assert.equal(host.requests.length, 2, 'Leaving and refreshing should not create another room')
  await host.goto(url + '?host-room&practice')
  await lobby(host, 'Breakline')
  assert(await host.evaluate(() => document.activeElement.id === 'practice'))
  assert.equal(host.requests.length, 2)

  await guest.goto(url + '?host-room&map=highline')
  await lobby(guest, 'Room open')
  assert.equal(guest.state.map, 'highline')
  await guest.evaluate(() => {
    window.blockCopy = true
  })
  await guest.tap('#copy')
  await guest.locator('#copy').getByText('Link selected').waitFor()
  assert.match(await guest.textContent('#local'), /touch and hold/i)
  assert(
    await guest
      .locator('#link')
      .evaluate((el) => el.selectionStart === 0 && el.selectionEnd === el.value.length),
  )
  await guest.close()
  await host.close()

  // Lose the first welcome after the server has allocated a room. Automatic
  // reconnect must not keep creating new rooms without a host.
  const interrupted = await player(tab)
  let creates = 0
  await interrupted.routeWebSocket('**/play', (socket) => {
    const game = socket.connectToServer()
    socket.onMessage((message) => {
      if (JSON.parse(message).type === 'create') creates++
      game.send(message)
    })
    game.onMessage((message) => {
      if (creates !== 1) socket.send(message)
      else if (JSON.parse(message).type === 'welcome') socket.close()
    })
  })
  await interrupted.goto(url + '?host-room')
  await lobby(interrupted, 'Room not confirmed')
  assert.equal(creates, 1)
  await interrupted.click('#action')
  await lobby(interrupted, 'Room open')
  assert.equal(creates, 2)
} finally {
  await done()
}

const local = await setup()
try {
  const page = await player(local.tab)
  await page.goto(local.url + '/?host-room')
  await lobby(page, 'Breakline')
  assert.deepEqual(page.requests, [])
  assert.match(await page.textContent('#action'), /Create room/)
  console.log('Quick start, copy, arena choice, refresh, ready votes, exit and lost welcome passed')
} finally {
  await local.done()
}
