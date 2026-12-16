import assert from 'node:assert/strict'
import { setup } from './browser.js'

// The named origin maps only to loopback. Exercise a friend's browser
// restrictions without sharing anything on a real network or clipboard.
const { url, tab, done } = await setup({ wifi: true })
async function player(token = null) {
  const p = await tab(1100, 680)
  p.setDefaultTimeout(12000)
  await p.addInitScript((resume) => {
    if (resume && location.hash) sessionStorage.setItem(location.hash.slice(1), resume)
    document.execCommand = (action) => {
      if (action !== 'copy') return false
      const field = document.activeElement
      window.copied = field.value.slice(field.selectionStart, field.selectionEnd)
      return true
    }
  }, token)
  return p
}
const title = (p, t) =>
  p.waitForFunction((value) => document.querySelector('#title').textContent === value, t)
const join = (p, link) => p.goto(link).then(() => title(p, 'Two connected'))
try {
  const host = await player()
  await host.goto(url + '/?map=mercato&free')
  assert(await host.evaluate(() => !isSecureContext && !navigator.clipboard && !crypto.subtle))
  await host.click('#action')
  await title(host, 'Room open')
  assert.match(await host.innerText('#sub'), /same trusted Wi-Fi/)
  await host.click('#copy')
  const link = await host.inputValue('#link')
  assert.equal(await host.evaluate(() => window.copied), link)
  assert.equal(new URL(link).origin, url)
  assert.equal(new URL(link).search, '')
  assert.equal(
    await host.evaluate(async () => (await import('/footsteps.js')).footstepsReady),
    true,
  )
  const token = await host.evaluate(() => sessionStorage.getItem(location.hash.slice(1)))
  assert(token && !link.includes(token))
  // A refresh can establish a replacement WebSocket before the old one closes.
  const returning = await player(token)
  await returning.goto(link)
  await title(returning, 'Reconnecting')
  assert(await returning.isHidden('#invite'))
  assert.equal(await host.textContent('#title'), 'Room open')
  await host.close()
  await title(returning, 'Room open')
  assert.match(await returning.textContent('#type'), /Player 01/)
  const guest = await player()
  await join(guest, link)
  await title(returning, 'Two connected')
  assert.match(await guest.textContent('#type'), /Player 02/)
  assert(await returning.isHidden('#invite'))
  await guest.click('#dev')
  assert(await guest.isDisabled('[name=goal]'))
  assert(await guest.isHidden('#restore-room'))
  await returning.click('#dev')
  await returning.fill('[name=goal]', '2')
  await returning.click('#fields button[type=submit]')
  await guest.waitForFunction(() => document.querySelector('[name=goal]').value === '2')
  await returning.click('#dev')
  await returning.click('#restore-room')
  await returning.click('#fields button[type=submit]')
  await guest.waitForFunction(() => document.querySelector('[name=goal]').value === '5')
  await guest.click('#done')
  await guest.click('#leave')
  await title(returning, 'Room open')
  await guest.waitForSelector('#menu[data-home]:visible')
  // A different invitation pasted into an open window must change the
  // connected room too, even though the URL differs only by its fragment.
  await guest.click('#action')
  await title(guest, 'Room open')
  assert.notEqual(guest.url(), link)
  await guest.evaluate((hash) => {
    location.hash = hash
  }, new URL(link).hash)
  await title(guest, 'Two connected')
  await title(returning, 'Two connected')
  assert.equal(guest.url(), link)
  console.log(
    'Plain HTTP origin, fallback copy, contact audio, overlapping host refresh, shared rules, reset and new invitation passed.',
  )
} finally {
  await done()
}
