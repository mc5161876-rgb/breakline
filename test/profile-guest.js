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
  await p.waitForSelector('#menu[data-home]')
  await p.waitForSelector('#profile-open')
  await p.evaluate(() => document.fonts.ready)
  // A long display name, silenced sniper and full set of gear shortcuts
  // must still fit. Only vary the labels in this offline browser fixture.
  const labels = await p.evaluate(() => {
    const names = ['#profile-open span', '#match-name span', '#current-pick']
    return names.map((selector, i) => {
      const el = document.querySelector(selector)
      const current = el.textContent
      el.textContent = i === 2 ? 'Ballista · Silenced' : 'WWWWWWWWWWWWWWWW'
      return [selector, current]
    })
  })
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [1320, 720],
    [1101, 650],
    [1024, 600],
    [891, 660],
    [785, 630],
    [751, 422],
    [640, 360],
    [568, 320],
    [480, 320],
    [440, 320],
    [390, 300],
    [320, 300],
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    const issues = await p.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const issues = []
      const buttons = document.querySelectorAll(
        '#menu nav button,#menu .actions button,#menu #solo-strip button',
      )
      for (const el of buttons) {
        const r = el.getBoundingClientRect()
        if (!r.width) continue
        if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)
          issues.push(el.id + ' outside the first view')
        else if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          issues.push(el.id + ' not clickable')
      }
      return issues
    })
    assert.deepEqual(issues, [], width + 'x' + height + ' ' + issues.join(', '))
  }
  await p.evaluate((labels) => {
    for (const [selector, text] of labels) document.querySelector(selector).textContent = text
  }, labels)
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
