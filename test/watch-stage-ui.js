import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'
import { cosmeticsKey } from '../public/cosmetics.js'

const { url, tab, done } = await setup()
try {
  const touch = process.argv[2] === 'touch'
  const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1366, 768)
  let sockets = 0
  p.on('websocket', () => sockets++)
  p.setDefaultTimeout(14000)
  const go = (s) => (touch ? p.tap(s) : p.click(s))
  const edit = (field, id) =>
    go('#locker [data-field=' + field + '][data-option=' + id + ']:visible')
  const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), cosmeticsKey)
  const compare = (id) => p.selectOption('#watch-camera', id)
  const selection = async (blade, ring) => {
    assert.equal(await p.textContent('[data-equipped=blade]'), blade)
    assert.equal(await p.textContent('[data-equipped=ring]'), ring)
  }
  const capture = async (name) => {
    const out = process.env.FLOW_PREVIEW_DIR
    if (!out) return
    await p.waitForTimeout(260)
    await p.screenshot({ path: out + '/blade-' + name + '-' + p.viewportSize().width + '.png' })
  }
  const use = '#watch-use'
  await p.goto(url + '/?map=oilrig')
  await go('#customize')
  await observeWardrobe(p)
  await edit('role', 'Tracker')
  await edit('sex', 'Female')
  await go('#locker [data-tab=Blades]')
  await edit('blade', 'Butterfly')
  await edit('ring', 'Undertow')
  await go('#locker-preview')
  assert(await p.isHidden(use))
  await compare('Undertow')
  assert(await p.isHidden(use))
  await compare('Shear')
  assert(await p.isVisible(use))
  if (touch) await go('#watch-close')
  else await p.keyboard.press('Escape')
  await selection('Butterfly', 'Undertow')
  await go('#locker-preview')
  await compare('Shear')
  await go('[data-action=Swing]')
  await go('#watch-angle')
  await go('#watch-play')
  await p.waitForFunction(() => window.subject?.item === 'Shear')
  const body = await p.evaluate(() => window.subject)
  assert.equal(body.role, 'Tracker')
  assert.equal(body.sex, 'Female')
  assert.equal(body.secondHand, true)
  assert.equal(await p.inputValue('#watch-camera'), 'Shear')
  await capture('compare')
  assert.match(await p.getAttribute(use, 'aria-label'), /Shear.*Karambit/)
  if (touch) await go(use)
  else {
    await p.focus('#watch-camera')
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'watch-use')
    await p.keyboard.press('Enter')
  }
  await selection('Butterfly', 'Shear')
  assert.equal(await p.evaluate(() => document.activeElement.dataset.option), 'Shear')
  await capture('staged')
  assert.equal(await saved(), null)
  await go('#locker-preview')
  assert.equal(await p.inputValue('#watch-camera'), 'pov')
  await compare('Sabre')
  await go(use)
  await selection('Sabre', 'Shear')
  assert.equal(await p.getAttribute('#locker-Crew [data-option=Tracker]', 'aria-pressed'), 'true')
  if (touch) await go('#locker-back')
  else await p.keyboard.press('Escape')
  await p.waitForSelector('#menu[data-home]:visible')
  assert.equal(await saved(), null)

  // Preview also works directly from the lobby or a comparison link.
  await go('#watch')
  await compare('Switchclaw')
  await p.waitForSelector('#watch-use:visible')
  if (touch) {
    for (const [width, height] of [
      [320, 568],
      [460, 320],
      [568, 320],
      [844, 390],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      const issues = await p.evaluate(() => {
        const errors = []
        for (const el of document.querySelectorAll('#watch-view header :is(button,select)')) {
          const r = el.getBoundingClientRect()
          if (!r.width) continue
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (!el.contains(top) || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight)
            errors.push(el.id || el.textContent)
        }
        return errors
      })
      assert.deepEqual(issues, [], width + '×' + height)
      if (width !== 390) await capture('compact')
    }
  }
  await go(use)
  await selection('Knife', 'Switchclaw')
  await go('#locker-equip')
  assert.equal((await saved()).ring, 'Switchclaw')
  await p.goto(url + '/?watch&swing=Crescent')
  await go(use)
  await selection('Crescent', 'Switchclaw')
  await p.keyboard.press('Escape')
  assert.equal((await saved()).blade, 'Knife')
  assert.equal((await saved()).ring, 'Switchclaw')
  assert.equal(sockets, 0)
  console.log(
    'Blade comparison, explicit staging, both slots, cancel, direct preview, keyboard and local equip passed.',
  )
} finally {
  await done()
}
