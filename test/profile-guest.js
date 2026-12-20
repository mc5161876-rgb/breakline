// Run with node test/profile-guest.js. This check never contacts a real auth service.
import assert from 'node:assert/strict'
import { setup } from './browser.js'
process.env.BREAKLINE_HOSTED_TEST = '1'
process.env.SUPABASE_URL = 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co'
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_browser_test'
const { url, tab, done } = await setup({ friends: true })
try {
  const p = await tab(1366, 768)
  const external = []
  await p.route('**/*.supabase.co/**', (route) => {
    external.push(route.request().method())
    return route.abort()
  })
  await p.goto(url)
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height })
    await p.click('#profile-open')
    await p.click('#profile-panel [data-signup]')
    await p.fill('#profile-panel [name=username]', 'guest_example')
    await p.click('#profile-panel [data-secondary]')
    assert.equal(await p.locator('#profile-panel').isVisible(), false)
    assert.equal(await p.locator('#action').isEnabled(), true)
  }
  await p.click('#action')
  await p.waitForFunction(() => document.querySelector('#title').textContent === 'Room open')
  assert.equal(await p.locator('#profile-open').isVisible(), false)
  assert.deepEqual(external, [])
  assert.equal(await p.evaluate(() => window.supabase), undefined)
  console.log('Guest match starts without an account or Supabase connection.')
} finally {
  await done()
}
