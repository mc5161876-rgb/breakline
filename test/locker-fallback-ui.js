// Run with node test/locker-fallback-ui.js. Keep malformed fixtures local
// and reply with HTTP 200 so unexpected network errors still fail the test.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
const phone = { isMobile: true, hasTouch: true }
const status = '#local[data-notice][role=status]'
async function checkNotice(page, message) {
  await page.waitForSelector(status + ':visible')
  assert.match(await page.textContent(status), message)
  assert(
    await page.evaluate((selector) => {
      const notice = document.querySelector(selector).getBoundingClientRect()
      if (notice.top < 0 || notice.bottom > innerHeight || notice.right > innerWidth) return false
      return [...document.querySelectorAll('#menu button')].every((button) => {
        const box = button.getBoundingClientRect()
        return (
          !box.width ||
          box.top >= notice.bottom ||
          box.bottom <= notice.top ||
          box.left >= notice.right ||
          box.right <= notice.left
        )
      })
    }, status),
  )
}

try {
  const p = await tab(320, 568, phone)
  p.setDefaultTimeout(9000)
  await p.addInitScript(() => {
    localStorage.setItem('breakline.wardrobe', '{"wardrobe":{"paintDelta":"not-a-finish"}}')
    localStorage.setItem('breakline.kits.guest', 'broken')
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'breakline.wardrobe' || key === 'breakline.kits.guest')
        throw new DOMException('Storage is full', 'QuotaExceededError')
      return save.call(this, key, value)
    }
  })
  let requests = 0
  await p.route('**/pick-finish-eclipse.webp', (route) =>
    ++requests === 1
      ? route.fulfill({ body: 'broken', contentType: 'image/webp' })
      : route.continue(),
  )
  await p.goto(url + '?customize')
  await p.tap('#locker [data-tab=Kits]')
  assert.equal(await p.locator('#locker [data-empty]').count(), 3)
  await p.tap('#locker [data-tab=Guns]')
  assert.equal(
    await p.getAttribute('#locker [data-option=Standard][data-field=paint]', 'aria-pressed'),
    'true',
  )
  await p.tap('#locker [data-option=Eclipse]')
  await p.tap('#locker [data-tab=Kits]')
  await p.tap('#locker [data-kit="1"] [data-save]')
  await p.tap('#locker-equip')
  await checkNotice(p, /this tab only/)

  const card = '[data-pick=Delta] .pick-art'
  const broken = p.waitForResponse((res) => res.url().endsWith('pick-finish-eclipse.webp'))
  await p.tap('#open-loadout')
  await (await broken).finished()
  assert.equal(await p.textContent('[data-pick=Delta] .pick-finish'), 'Eclipse')
  assert(await p.isVisible(card + ' img:first-child'))
  assert(await p.isHidden(status))
  await p.tap('#pick-confirm')

  await p.tap('#customize')
  await p.tap('#locker [data-tab=Kits]')
  assert.match(await p.textContent('#locker-Kits p'), /Storage unavailable/)
  assert.equal(await p.locator('#locker [data-empty]').count(), 2)
  await p.tap('#locker-back')
  await p.tap('#open-loadout')
  await p.waitForSelector(card + ' canvas:visible')
  assert.equal(requests, 2)
  await p.tap('#pick-confirm')
  await p.waitForSelector(status, { state: 'hidden' })
  await p.close()

  const fallback = await tab(320, 568, phone)
  await fallback.route('**/props.glb', (r) =>
    r.fulfill({ body: 'broken', contentType: 'model/gltf-binary' }),
  )
  await fallback.goto(url)
  await checkNotice(fallback, /original models/)
  assert(await fallback.isHidden('#customize'))
  assert(await fallback.isEnabled('#action'))
  console.log('Malformed kits, blocked storage, print retry and compact model fallback passed.')
} finally {
  await done()
}
