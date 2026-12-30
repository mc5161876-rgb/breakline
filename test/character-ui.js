// Select each live costume and inspect the skinned geometry the GPU receives.
// A simple menu label check misses stale meshes after changing roles quickly.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'
import { markings, roles, roleName, sexes, tones } from '../public/wardrobe.js'
import { cosmeticsKey } from '../public/cosmetics.js'

const { url, tab, done } = await setup()
const capture = process.env.CHARACTER_REVIEW
if (capture) await mkdir(capture, { recursive: true })

try {
  const page = await tab(1180, 746, { reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  const requests = new Map()
  page.on('request', (request) => {
    if (/\/crew-.*\.glb$/.test(request.url())) {
      const key = new URL(request.url()).pathname
      requests.set(key, (requests.get(key) ?? 0) + 1)
    }
  })
  await page.goto(url + '/?customize&map=mercato')
  await page.waitForSelector('#locker:visible')
  assert.equal(requests.size, 0, 'the initial menu should load a contact sheet only')
  await observeWardrobe(page, true)
  const category = (id) => page.click(`#locker [data-tab="${id}"]`)
  const edit = (field, option) =>
    page.click(`#locker [data-field="${field}"][data-option="${option}"]:visible`)
  const card = (role) => page.locator(`#locker-Crew [data-option="${role}"]`)
  const group = (name) => page.selectOption('#locker-collection', name)
  const title = () => page.locator('.locker-title strong').textContent()
  const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), cosmeticsKey)
  const frame = async (target = 'subject') => {
    await page.waitForSelector('#watch-view[data-awaiting],.locker-stage[data-awaiting]', {
      state: 'hidden',
    })
    return page.evaluate(
      (name) =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => ok(window[name]))),
        ),
      target,
    )
  }
  const verify = (model, id, sex) => {
    assert.equal(model.role, id, id + ' / ' + sex)
    assert.equal(model.sex, sex, id + ' / ' + sex)
    assert.equal(model.rig, sex === 'Male' ? 'Harbor' : 'Flint')
    assert.deepEqual(model.parts, [])
    assert.ok(model.texture)
    assert.ok(model.geometry)
  }
  const meshes = new Set()
  const clipped = []
  for (const sex of sexes) {
    if (sex === 'Female') await edit('sex', sex)
    for (const role of roles) {
      const id = role.id
      if (!role.versions.includes(sex)) continue
      await edit('role', id)
      const model = await frame()
      verify(model, id, sex)
      meshes.add(model.geometry)
      assert.equal(await title(), roleName(role, sex))
      assert.equal(await card(id).getAttribute('aria-pressed'), 'true')
      const { left, top, right, bottom } = model.bounds
      if (!(left > 0 && right < 1 && top > 0 && bottom < 1))
        clipped.push({ id, sex, left, top, right, bottom })
      if (capture)
        await page.screenshot({ path: capture + '/' + id + '-' + sex + '.jpg', quality: 90 })
    }
  }
  assert.deepEqual(clipped, [])
  assert(meshes.size >= 24)
  assert.equal(requests.size, meshes.size)
  assert.ok([...requests.values()].every((count) => count === 1))
  for (const name of ['Action', 'Everyday', 'Holiday', 'Originals']) {
    await group(name)
    const shown = await page
      .locator('#locker-Crew [data-field=role]:visible')
      .evaluateAll((cards) => cards.map((node) => node.dataset.option))
    assert.deepEqual(
      shown,
      roles.filter((r) => r.group === name).map((r) => r.id),
    )
  }
  await group('Guests')
  const guests = page.locator('#locker-Crew [data-field=role]:visible')
  assert.deepEqual(
    await guests.evaluateAll((cards) => cards.map((n) => n.dataset.option)),
    roles.filter((r) => r.guest).map((r) => r.id),
  )
  assert(await page.isHidden('.locker-roster [data-field=sex]'))
  await group('Action')
  await edit('role', 'Tracker')
  assert.equal(await title(), 'Tribe Member')
  await category('Gear')
  await page.click('[data-gear=Character]')
  const paints = new Set()
  for (const paint of markings) {
    await edit('markings', paint)
    const shown = await frame()
    assert.equal(shown.markings, paint)
    paints.add(shown.material)
  }
  assert.equal(paints.size, markings.length)
  await edit('markings', 'River')
  await edit('sex', 'Male')
  assert.equal((await frame()).markings, 'River')
  const ready = await frame()
  await page.click('#locker-stance')
  const relaxed = await frame()
  assert.equal(relaxed.armed, false)
  assert.notDeepEqual(relaxed.upper, ready.upper)
  await category('Guns')
  assert(await page.isHidden('#locker-stance'))
  await category('Gear')
  assert.equal((await frame()).armed, false)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [460, 320],
    [570, 355],
    [701, 540],
    [920, 720],
    [1180, 746],
  ]) {
    await page.setViewportSize({ width, height })
    await frame()
    const issues = await page.locator('#locker').evaluate((root) => {
      const marks = root.querySelector('[data-field=markings][aria-pressed=true]')
      const shelf = root.querySelector('#locker-Gear')
      const failures = []
      for (const n of root.querySelectorAll('button,.locker-title span,.locker-title strong')) {
        const r = n.getBoundingClientRect()
        if (!r.width) continue
        if (n.scrollWidth > n.clientWidth + 1 || r.left < 0 || r.right > innerWidth)
          failures.push(n.id || n.textContent)
      }
      if (marks.getBoundingClientRect().bottom > shelf.getBoundingClientRect().bottom + 1)
        failures.push('selected paint below fold')
      return failures
    })
    assert.deepEqual(issues, [], width + 'x' + height)
  }
  await page.click('#locker-preview')
  const moving = await frame()
  assert.equal(moving.markings, 'River')
  assert.equal(moving.armed, true)
  await page.click('.watch-cast [data-character=Flint]')
  assert.equal((await frame()).markings, 'River')
  await page.keyboard.press('Escape')
  assert.equal((await frame()).armed, false)
  await page.click('#locker-stance')
  assert.deepEqual((await frame()).upper, ready.upper)
  await category('Kits')
  await page.click('[data-kit="3"] [data-save]')
  await category('Crew')
  await edit('sex', 'Female')
  await group('Holiday')
  await edit('role', 'Claus')
  assert.equal(await title(), 'Mrs. Claus')
  await category('Gear')
  assert(await page.isHidden('#locker-standard'))
  assert(await page.isHidden('.locker-marks'))
  const geometry = (await frame()).geometry
  const materials = new Set()
  for (const tone of Object.keys(tones)) {
    await edit('skin', tone)
    const changed = await frame()
    assert.equal(changed.geometry, geometry)
    assert.equal(changed.skin, tone)
    materials.add(changed.material)
    assert.equal(await page.locator('[data-field=skin][aria-pressed=true]').textContent(), tone)
  }
  assert.equal(materials.size, Object.keys(tones).length)
  await page.click('[data-gear=Outfit]')
  await edit('suit', 'Forest')
  await page.click('[data-gear=Gloves]')
  await edit('gloves', 'Canyon')
  await page.click('[data-gear=Character]')
  await edit('skin', 'Honey')
  assert.deepEqual(new Set((await frame()).cloth), new Set(['Forest', 'Canyon']))
  await page.click('#locker-preview')
  verify(await frame(), 'Claus', 'Female')
  await page.click('.watch-cast [data-character=Harbor]')
  verify(await frame(), 'Claus', 'Male')
  assert.match(await page.locator('.watch-heading .eyebrow').textContent(), /Santa Claus/)
  await page.selectOption('#watch-camera', 'pov')
  assert.equal((await frame('hands')).rig, 0)
  await page.click('.watch-cast [data-character=Flint]')
  const pov = await frame('hands')
  assert.equal(pov.rig, 1)
  assert.ok(pov.cloth.includes('Canyon'))
  await page.keyboard.press('Escape')
  assert.equal(await title(), 'Mrs. Claus')
  await category('Kits')
  await page.click('[data-kit="1"] [data-save]')
  await category('Crew')
  await group('Everyday')
  await edit('role', 'BoxKnight')
  verify(await frame(), 'BoxKnight', 'Male')
  await category('Kits')
  await page.click('[data-kit="2"] [data-save]')
  await page.click('[data-kit="1"] [data-use]')
  verify(await frame(), 'Claus', 'Female')
  await category('Crew')
  assert.equal(await page.inputValue('#locker-collection'), 'Holiday')
  assert(await card('Claus').isVisible())
  await page.click('#locker-equip')
  const selected = (await saved()).wardrobe
  assert.deepEqual(
    [selected.role, selected.sex, selected.skin, selected.suit, selected.gloves],
    ['Claus', 'Female', 'Honey', 'Forest', 'Canyon'],
  )
  await page.reload()
  await page.waitForSelector('#locker:visible')
  assert.equal(await title(), 'Mrs. Claus')
  await observeWardrobe(page, true)
  await category('Kits')
  await page.click('[data-kit="3"] [data-use]')
  assert.equal((await frame()).markings, 'River')
  await page.click('[data-kit="2"] [data-use]')
  verify(await frame(), 'BoxKnight', 'Male')
  await page.click('#locker-revert')
  verify(await frame(), 'Claus', 'Female')
  await category('Crew')
  await group('Originals')
  await edit('crew', 'Vesper')
  const original = await frame()
  assert.equal(original.rig, 'Flint')
  assert.equal(original.role, undefined)
  assert.deepEqual(original.parts, ['Headgear · Fencer', 'Carrier · Harness'])
  await page.click('#locker-back')
  assert.deepEqual((await saved()).wardrobe, selected)
  console.log(
    'Verified every character rig and version, groups, gear, movement, POV, slots, reload and original restoration.',
  )
} finally {
  await done()
}
