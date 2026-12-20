import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { frameReader } from './read-frame.js'
import { observeWardrobe } from './wardrobe-view.js'

const { url, tab, done } = await setup()
try {
  const touch = process.argv[2] === 'touch'
  const p = touch ? await tab(390, 844, { isMobile: true, hasTouch: true }) : await tab(1366, 768)
  p.setDefaultTimeout(13000)
  let state
  p.on('websocket', (ws) => {
    const read = frameReader()
    ws.on('framereceived', ({ payload }) => {
      const m = read(payload)
      if (m.type === 'state') state = m
    })
  })
  const go = (s) => (touch ? p.tap(s) : p.click(s))
  const category = (id) => go('#locker [data-tab=' + id + ']')
  const choose = (id) => p.selectOption('#locker-gun', id)
  const current = () => p.getAttribute('#world', 'data-primary')
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('breakline.loadout')))
  const capture = async (name) => {
    const root = process.env.FLOW_PREVIEW_DIR
    if (!root) return
    await p.waitForTimeout(280)
    await p.screenshot({ path: root + '/gun-' + name + '-' + p.viewportSize().width + '.png' })
  }
  const open = async () => {
    await go('#customize')
    await category('Guns')
    await choose('Spas')
  }
  const button = '#locker-primary'
  await p.goto(url + '/?free&map=flare')
  await p.waitForSelector('#menu[data-home]')
  await observeWardrobe(p)
  await open()
  await go('[data-field=paint][data-option=Circuit]')
  assert.match(await p.textContent('#locker-primary-state'), /M4/)
  await capture('paint')
  await category('Kits')
  await p.waitForFunction(() => window.subject?.item === 'Delta')
  await capture('cosmetic')
  await go('#locker-equip')
  assert.equal(await current(), 'Delta')
  await open()
  assert.equal(
    await p.getAttribute('[data-field=paint][data-option=Circuit]', 'aria-pressed'),
    'true',
  )
  await choose('Cove')
  assert(await p.isDisabled(button))
  await choose('Spas')
  if (!touch) {
    await p.focus('#locker-gun')
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'locker-primary')
    await p.keyboard.press('Enter')
  } else await go(button)
  assert.match(await p.textContent('#locker-primary-state'), /Next primary · SPAS-12/)
  assert.equal(await p.textContent('#locker-equip'), 'Save & equip')
  assert.equal(await current(), 'Delta')
  assert.notEqual((await saved())?.style, 'Spas')
  await capture('set')
  if (touch) {
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      const issues = await p.evaluate(() => {
        const errors = []
        for (const id of [
          'locker-primary',
          'locker-gun',
          'locker-primary-state',
          'locker-equip',
          'locker-preview',
        ]) {
          const el = document.getElementById(id)
          const r = el.getBoundingClientRect()
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (
            !el.contains(top) ||
            r.left < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight ||
            el.scrollWidth > el.clientWidth + 1
          )
            errors.push(id)
        }
        return errors
      })
      assert.deepEqual(issues, [], width + '×' + height)
      if (width !== 390) await capture('compact')
    }
  }
  await go(button)
  assert.match(await p.textContent('#locker-primary-state'), /M4/)
  await go(button)
  await go('#locker-revert')
  assert.match(await p.textContent('#locker-primary-state'), /M4/)
  await go(button)
  if (touch) await go('#locker-back')
  else await p.keyboard.press('Escape')
  assert.equal(await current(), 'Delta')
  await open()
  await go(button)
  await choose('Quarry')
  await category('Kits')
  await go('[data-kit="1"] [data-save]')
  await p.waitForFunction(() => window.subject?.item === 'Spas')
  await capture('kit')
  await go('#locker-preview')
  assert.equal(await p.inputValue('#watch-primary'), 'Spas')
  await go('#watch-close')
  await go('#locker-equip')
  assert.equal(await current(), 'Spas')
  assert.equal((await saved()).style, 'Spas')
  assert.deepEqual(
    await p.evaluate(() =>
      Object.keys(JSON.parse(localStorage.getItem('breakline.kits.guest'))[0]).sort(),
    ),
    ['blade', 'ring', 'wardrobe'],
  )

  await p.reload()
  await p.waitForSelector('#menu[data-home]')
  assert.equal(await current(), 'Spas')
  await go('#training')
  await go('#train-bots')
  await go('[data-drill=team]')
  await go('#train-go')
  await p.waitForSelector('[data-pick=Spas][aria-pressed=true]')
  await capture('picker')
  await go('#pick-confirm')
  await p
    .locator('#hud #time')
    .getByText(/^\d+:\d{2}$/)
    .waitFor()
  assert.equal(state.appearance[0].style, 'Spas')
  assert.equal(state.appearance[0].wardrobe.paintSpas, 'Circuit')
  await capture('live')
  console.log(
    'Paint-only, staged primary, undo, cancel, kits, persistence, picker and server equipment passed.',
  )
} finally {
  await done()
}
