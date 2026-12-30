// Deterministic failures, late arrivals and retries. The fixture only replaces
// the network boundary of the preview. Character rendering is tested separately.
import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { cosmeticsKey } from '../public/cosmetics.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1100, 720, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  await page.route('**/role-preview.js', async (route) => {
    const response = await route.fetch()
    const src = (await response.text()).replace(
      "import { prepareRole } from './role-models.js'",
      `window.pending = []
       function prepareRole({ role, sex }) {
         return new Promise((resolve, reject) => {
           window.pending.push({ role, sex, resolve, reject })
         })
       }`,
    )
    await route.fulfill({ response, body: src })
  })
  await page.goto(url + '/?customize&map=mercato')
  const stage = page.locator('.locker-stage')
  const preview = page.locator('#watch-view')
  const edit = (field, option) =>
    page.locator(`#locker [data-field="${field}"][data-option="${option}"]:visible`).click()
  const category = (id) => page.click(`#locker [data-tab="${id}"]`)
  const pending = () => page.evaluate(() => window.pending.map(({ role, sex }) => role + '/' + sex))
  const resolve = (index, value = true) =>
    page.evaluate(
      ([index, value]) => {
        const task = window.pending[index]
        if (value === 'fail') task.reject(Error('Interrupted'))
        else task.resolve(value)
      },
      [index, value],
    )
  const retry = stage.locator('.role-progress button')
  await edit('role', 'Ninja')
  assert.equal(await stage.getAttribute('aria-busy'), 'true')
  assert.match(await stage.locator('[role=status]').last().innerText(), /Loading Ninja/)
  assert(await page.isDisabled('#locker-preview'))
  assert(await page.isDisabled('#locker-equip'))
  await category('Gear')
  await page.click('[data-gear=Character]')
  await edit('skin', 'Ivory')
  await page.click('[data-gear=Outfit]')
  await edit('suit', 'Rally')
  assert.deepEqual(await pending(), ['Ninja/Male'])
  await page.click('[data-gear=Character]')
  await edit('sex', 'Female')
  assert.deepEqual(await pending(), ['Ninja/Male', 'Ninja/Female'])
  await resolve(0)
  assert.equal(await stage.getAttribute('aria-busy'), 'true')
  await resolve(1, false)
  assert.equal(await stage.getAttribute('aria-busy'), 'false')
  assert(await retry.isVisible())
  assert(await page.isDisabled('#locker-equip'))
  await retry.click()
  await resolve(2, 'fail')
  assert(await retry.isVisible())
  await retry.click()
  await resolve(3)
  assert(await retry.isHidden())
  assert(await page.isEnabled('#locker-equip'))
  assert(await page.isEnabled('#locker-preview'))
  assert.equal(await page.locator('[data-field=skin][aria-pressed=true]').innerText(), 'Ivory')
  await category('Kits')
  await page.click('[data-kit="1"] [data-save]')
  assert.equal((await pending()).length, 4, 'current kit already loaded')
  await page.click('#locker-preview')
  assert.equal(await preview.getAttribute('aria-busy'), 'true')
  await resolve(4)
  assert.equal(await preview.getAttribute('aria-busy'), 'false')
  await page.click('.watch-cast [data-character=Harbor]')
  await page.click('.watch-cast [data-character=Flint]')
  await resolve(5, false)
  assert.equal(await preview.getAttribute('aria-busy'), 'true')
  await page.keyboard.press('Escape')
  await resolve(6, 'fail')
  assert.equal(await preview.getAttribute('aria-busy'), 'false')
  assert((await page.locator('.role-progress:visible').count()) === 0)
  assert(await page.isEnabled('#locker-equip'))
  await category('Crew')
  await page.selectOption('#locker-collection', 'Everyday')
  await edit('role', 'Beekeeper')
  assert.equal((await pending()).at(-1), 'Beekeeper/Male')
  await resolve(7, false)
  assert(await retry.isVisible())
  await edit('role', 'BoxKnight')
  assert.equal((await pending()).at(-1), 'BoxKnight/Male')
  await resolve(8)
  assert.equal(await page.locator('#locker-Crew [data-field=sex]:visible').count(), 0)
  await category('Gear')
  await page.click('[data-gear=Character]')
  assert.equal(await page.locator('#locker-avatar [data-field=sex]:visible').count(), 0)
  await edit('skin', 'Bronze')
  await page.click('[data-gear=Gloves]')
  await edit('gloves', 'Graphite')
  await page.click('#locker-preview')
  await resolve(9)
  assert(await page.locator('.watch-cast').isHidden())
  assert.equal(await page.locator('.watch-guest').textContent(), 'Box Knight')
  await page.keyboard.press('Escape')
  await category('Crew')
  await edit('role', 'Executive')
  assert.equal((await pending()).at(-1), 'Executive/Female')
  await page.click('#locker-revert')
  await resolve(10)
  assert.equal(await stage.getAttribute('aria-busy'), 'false')
  assert.equal(await page.locator('.locker-title strong').textContent(), 'Auto')
  assert(await page.isDisabled('#locker-revert'))
  await edit('role', 'Football')
  await page.keyboard.press('Escape')
  await resolve(11, 'fail')
  await page.click('#customize')
  assert.equal(await page.locator('.role-progress:visible').count(), 0)
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), cosmeticsKey), null)
  console.log(
    'Locker ignores superseded loads, recovers from failures and keeps the last editable version.',
  )
} finally {
  await done()
}
