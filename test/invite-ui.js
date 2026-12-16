import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()

async function player(touch = false) {
  const page = touch ? await tab(390, 780, { isMobile: true, hasTouch: true }) : await tab(960, 540)
  page.setDefaultTimeout(15000)
  await page.addInitScript((touch) => {
    // Exercise both copy paths without granting access to the system clipboard.
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(value) {
          if (touch) throw new DOMException('Copy blocked', 'NotAllowedError')
          window.copied = value
        },
      },
    })
    document.execCommand = () => false
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  }, touch)
  return page
}

async function lobby(page, title) {
  await page.locator('#menu #title').getByText(title, { exact: true }).waitFor()
}

async function invitation(page) {
  const link = await page.inputValue('#link')
  assert(link && link === page.url(), 'Invitation should match this room')
  const address = new URL(link)
  assert.equal(address.origin, url)
  assert(address.hash && !address.search, 'Only the room ID belongs in the link')
  return link
}

async function closed(page, title) {
  await lobby(page, title)
  assert(await page.isHidden('#local'), title + ' should not advertise a practice shortcut')
  assert(await page.isHidden('#practice'))
  assert(await page.isHidden('#invite'))
}

async function connected(host, guest) {
  for (const [page, seat] of [
    [host, 'Player 01'],
    [guest, 'Player 02'],
  ]) {
    await lobby(page, 'Two connected')
    assert((await page.textContent('#type')).includes(seat))
    assert(await page.isHidden('#invite'), 'Occupied rooms should hide the link')
  }
}

async function vote(first, second) {
  await first.click('#action')
  await first.waitForSelector('#menu[data-waiting]:visible')
  await first.click('#dev')
  await first.waitForSelector('#panel[open]')
  await first.click('#done')
  assert(await first.isHidden('#panel'))
  assert(await first.isDisabled('#action'))
  await second.click('#action')
  await Promise.all([first, second].map((page) => page.waitForSelector('#round-picker:visible')))
}

try {
  const phone = await player(true)
  await phone.goto(url)
  await phone.tap('#action')
  await lobby(phone, 'Room open')
  const expired = await invitation(phone)
  await phone.tap('#copy')
  await phone.waitForFunction(() => document.querySelector('#copy').textContent === 'Link selected')
  assert.match(await phone.innerText('#local'), /touch and hold.*copy/i)
  assert.doesNotMatch(await phone.innerText('#menu'), /⌘C|Ctrl\+C/i)
  assert(
    await phone
      .locator('#link')
      .evaluate(
        (el) =>
          el.value.length > 0 && el.selectionStart === 0 && el.selectionEnd === el.value.length,
      ),
  )
  await phone.tap('#leave')
  await phone.waitForSelector('#menu[data-home]:visible')

  const host = await player()
  await host.goto(expired)
  await closed(host, 'Room expired')
  await host.click('#action')
  await host.waitForSelector('#menu[data-home]:visible')
  await host.click('#action')
  await lobby(host, 'Room open')
  await host.click('#dev')
  await host.fill('[name=goal]', '2')
  await host.click('#fields button[type=submit]')
  await host.waitForFunction(() =>
    document.querySelector('#type').textContent.includes('First to 2'),
  )
  assert(await host.isVisible('#sub'))
  const sub = await host.textContent('#sub')
  assert.match(sub, /this (Mac|computer)/i)
  assert.match(sub, /Play on Wi-Fi\.(command|cmd|sh)/)
  const link = await invitation(host)
  await host.click('#copy')
  assert((await host.evaluate(() => window.copied)) === link, 'Copy should use the invitation')

  // A new guest could get the same player number. Check the reserved seat token too.
  const guest = await player()
  const welcomes = []
  guest.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') welcomes.push(m.token)
    }),
  )
  await guest.goto(link)
  await connected(host, guest)
  await phone.goto(link)
  await closed(phone, 'Room full')
  await phone.close()
  await vote(guest, host)
  await guest.reload()
  await connected(host, guest)
  assert.equal(welcomes.length, 2)
  assert(welcomes[0] && welcomes[0] === welcomes[1], 'Reload should reclaim the reserved seat')
  await vote(host, guest)
  console.log(
    'Local invitations, touch copy fallback, closed rooms, blocked storage, guest reload and both ready orders passed',
  )
} finally {
  await done()
}
