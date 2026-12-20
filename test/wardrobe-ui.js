import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'
import { outfits, wardrobeOptions } from '../public/wardrobe.js'
import { primaryChoices } from '../public/gear-names.js'
import { blades } from '../public/blade-catalog.js'
import { cosmeticsKey } from '../public/cosmetics.js'

const { url, tab, done } = await setup()
try {
  const p = await tab(1100, 720, { reducedMotion: 'reduce' })
  p.setDefaultTimeout(12000)
  let sockets = 0
  const wire = []
  p.on('websocket', (ws) => {
    sockets++
    ws.on('framesent', ({ payload }) => {
      if (typeof payload === 'string' && payload.includes('wardrobe'))
        wire.push(JSON.parse(payload))
    })
  })
  await p.goto(url + '/?customize&map=mercato')
  const locker = p.locator('#locker')
  await locker.waitFor({ state: 'visible' })
  const edit = (field, id) => p.click(`#locker [data-field="${field}"][data-option="${id}"]`)
  const category = (value) => p.click(`#locker [data-tab="${value}"]`)
  const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), cosmeticsKey)
  const kits = () => p.evaluate(() => JSON.parse(localStorage.getItem('breakline.kits.guest')))
  const kit = (i, action) => p.click(`#locker [data-kit="${i}"] [data-${action}]`)
  const frame = (name = 'subject') =>
    p.evaluate(
      (name) =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => ok(window[name]))),
        ),
      name,
    )

  await observeWardrobe(p)
  for (const { name, kit } of outfits) {
    await edit('crew', name)
    const model = await frame()
    assert.equal(model.rig, kit.rig)
    assert.deepEqual(model.parts, [
      ...(kit.head === 'Standard' ? [] : ['Headgear · ' + kit.head]),
      ...(kit.vest === 'Standard' ? [] : ['Carrier · ' + kit.vest]),
    ])
  }
  await edit('crew', 'Vesper')
  const initial = await frame()
  await p.locator('#locker-model').press('ArrowLeft')
  assert.notDeepEqual((await frame()).pose, initial.pose)
  await p.click('#locker-zoom')
  await category('Gear')
  assert.equal(
    await p.locator('[data-gear][aria-pressed=true]').getAttribute('data-gear'),
    'Outfit',
  )
  await p.waitForFunction(() => {
    const cards = [...document.querySelectorAll('#gear-Outfit canvas')]
    return (
      cards.length === 9 &&
      cards.every((c) => c.style.visibility !== 'hidden') &&
      new Set(cards.map((c) => c.toDataURL())).size === 9
    )
  })
  assert.equal((await frame()).armed, false)
  await p.click('[data-gear=Character]')
  assert.equal((await frame()).armed, true)
  assert.equal(await p.locator('#locker-Gear [data-field=suit]:visible').count(), 0)
  await edit('head', 'Diver')
  await edit('vest', 'Signal')
  await p.click('[data-gear=Outfit]')
  await edit('suit', 'Marine')
  await p.click('[data-gear=Gloves]')
  await edit('gloves', 'Glacier')
  await p.click('#locker-preview')
  const cast = await frame()
  assert.deepEqual(cast.parts, ['Headgear · Diver', 'Carrier · Signal'])
  assert.deepEqual(new Set(cast.cloth), new Set(['Marine', 'Glacier']))
  await p.keyboard.press('Escape')
  assert.ok(await locker.isVisible())
  await category('Guns')
  for (const paint of wardrobeOptions.paint) {
    await edit('paint', paint)
    assert.deepEqual(new Set((await frame()).paint), new Set(paint === 'Standard' ? [] : [paint]))
  }
  await edit('paint', 'Koi')
  await p.selectOption('#locker-gun', 'Cove')
  assert.deepEqual((await frame()).paint, [])
  await p.selectOption('#locker-gun', 'Delta')
  assert.deepEqual(new Set((await frame()).paint), new Set(['Koi']))
  await p.click('#locker-copy')
  assert.ok(await p.isDisabled('#locker-copy'))
  async function inHand(id) {
    await p.click('#locker-preview')
    const result = await frame('hands')
    assert.equal(result.item, id)
    assert.equal(result.rig, 1)
    assert.ok(result.cloth.includes('Glacier'))
    assert.ok(result.cloth.includes('Marine'))
    await p.click('#watch-close')
    assert.ok(await locker.isVisible())
    return result
  }
  for (const gun of [...primaryChoices, 'Cove']) {
    await p.selectOption('#locker-gun', gun)
    const shot = await inHand(gun)
    assert.deepEqual(new Set(shot.paint), new Set(['Koi']))
  }
  await edit('paint', 'Circuit')
  assert.deepEqual(new Set((await inHand('Cove')).paint), new Set(['Circuit']))
  await p.selectOption('#locker-gun', 'Ridge')
  await edit('paint', 'Standard')
  assert.deepEqual((await inHand('Ridge')).paint, [])
  await p.selectOption('#locker-gun', 'Delta')
  assert.deepEqual(new Set((await frame()).paint), new Set(['Koi']))
  await category('Blades')
  assert.deepEqual(await locker.locator('[data-blade-key]').allTextContents(), ['3', '6'])
  for (const blade of blades) {
    const field = blade.curved ? 'ring' : 'blade'
    await edit(field, blade.id)
    assert.equal(await locker.locator('[data-equipped=' + field + ']').textContent(), blade.name)
    assert.equal(await locker.locator('[data-showing]').getAttribute('data-option'), blade.id)
    assert.equal(await locker.locator('#locker-Blades [aria-pressed=true]').count(), 2)
    await inHand(blade.id)
  }
  await edit('blade', 'Sabre')
  await edit('ring', 'Orbit')
  assert.equal(await saved(), null)
  await category('Kits')
  assert.equal(await locker.locator('[data-empty]').count(), 3)
  await kit(1, 'save')
  await category('Crew')
  await edit('crew', 'Emberfall')
  await category('Blades')
  await edit('blade', 'Butterfly')
  await edit('ring', 'Switchclaw')
  await category('Guns')
  await edit('paint', 'Regatta')
  await category('Kits')
  await kit(2, 'save')
  await category('Crew')
  await edit('crew', 'Parry')
  await category('Kits')
  await kit(3, 'save')
  await kit(1, 'use')
  assert.equal((await frame()).rig, 'Flint')
  assert.equal(
    await locker.locator('[data-kit="1"] [data-use]').getAttribute('aria-pressed'),
    'true',
  )
  assert.equal(await kits(), null)
  const portraits = await locker
    .locator('#locker-Kits canvas')
    .evaluateAll((list) => list.map((canvas) => canvas.toDataURL()))
  assert.equal(new Set(portraits).size, 3, 'every kit should have its own 3D portrait')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [480, 320],
    [670, 345],
    [768, 970],
    [935, 684],
    [1366, 768],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    for (const heading of ['Crew', 'Gear', 'Guns', 'Blades', 'Kits']) {
      await category(heading)
      const clipped = await locker.evaluate((el) =>
        [...el.querySelectorAll('button,select,#locker-model,#locker-Blades .locker-label')]
          .filter((node) => {
            const r = node.getBoundingClientRect()
            // Shelves scroll vertically. The action strip, tabs and stage stay fixed.
            return (
              node.scrollWidth > node.clientWidth + 1 ||
              r.left < 0 ||
              r.right > innerWidth ||
              (!node.closest('.locker-shelf') && (r.top < 0 || r.bottom > innerHeight))
            )
          })
          .map((node) => node.id || node.textContent),
      )
      assert.deepEqual(clipped, [], heading + ' ' + width + 'x' + height)
    }
  }
  await p.click('#locker-equip')
  const expected = {
    wardrobe: {
      rig: 'Flint',
      head: 'Diver',
      vest: 'Signal',
      suit: 'Marine',
      gloves: 'Glacier',
      paint: 'Koi',
      paintCove: 'Circuit',
      paintRidge: 'Standard',
    },
    blade: 'Sabre',
    ring: 'Orbit',
  }
  assert.deepEqual(await saved(), expected)
  const stored = await kits()
  assert.deepEqual(stored[0], expected)
  assert.equal(stored[1].wardrobe.paintDelta, 'Regatta')
  assert.equal(stored[1].ring, 'Switchclaw')
  assert.equal(stored[2].wardrobe.head, 'Fencer')
  assert.equal(
    await p.evaluate(async () => {
      const { snapshot } = await import('/profile-settings.js')
      return Object.keys(snapshot()).some((k) => k.startsWith('breakline.kits.'))
    }),
    false,
    'only the equipped kit can be included in the profile',
  )
  assert.equal(await p.evaluate(() => localStorage.getItem('breakline.loadout')), null)
  assert.equal(sockets, 0)
  await p.reload()
  await locker.waitFor({ state: 'visible' })
  assert.equal(await locker.locator('.locker-title strong').textContent(), 'Custom')
  await category('Kits')
  await kit(3, 'use')
  assert.equal(await locker.locator('.locker-title strong').textContent(), 'Parry')
  await kit(2, 'save')
  await kit(1, 'clear')
  assert.equal(await locker.locator('[data-empty]').count(), 1)
  await p.click('#locker-revert')
  assert.equal(await locker.locator('[data-empty]').count(), 0)
  assert.equal(await locker.locator('[data-kit="2"] strong').textContent(), 'Emberfall')
  assert.equal(await locker.locator('.locker-title strong').textContent(), 'Custom')
  assert.ok(await p.isDisabled('#locker-revert'))
  await kit(2, 'use')
  await category('Guns')
  assert.equal(await locker.locator('.locker-title strong').textContent(), 'Regatta')
  await category('Blades')
  assert.deepEqual(await locker.locator('[data-equipped]').allTextContents(), [
    'Butterfly',
    'Switchclaw',
  ])
  assert.equal(
    await locker.locator('[data-field=blade][aria-pressed=true]').textContent(),
    'Butterfly',
  )
  assert.equal(
    await locker.locator('[data-field=ring][aria-pressed=true]').textContent(),
    'Switchclaw',
  )
  await category('Kits')
  await kit(1, 'clear')
  await p.click('#locker-back')
  assert.deepEqual(await kits(), stored)
  assert.deepEqual(await saved(), expected)
  await p.click('#customize')
  await edit('crew', 'Mariner')
  await p.click('#locker-revert')
  assert.equal(await locker.locator('.locker-title strong').textContent(), 'Custom')
  await edit('crew', 'Kite')
  await p.keyboard.press('Escape')
  assert.deepEqual(await saved(), expected)
  // Discarded previews cannot change weapon shortcuts or their labels.
  await p.click('#open-loadout')
  assert.deepEqual(await p.locator('.pick-play [data-blade-slot]').allTextContents(), [
    'Sabre',
    'Orbit',
  ])
  await p.click('#pick-confirm')
  await observeWardrobe(p)
  await p.click('#practice')
  await p.waitForSelector('#hud:visible')
  await p.waitForFunction(() => window.hands?.paint.includes('Koi'))
  assert.match(await p.textContent('#look'), /3 Sabre.*6 Orbit/)
  await p.keyboard.press('6')
  await p.waitForFunction(() => window.hands?.item === 'Orbit')
  assert.match(await p.textContent('#look'), /3 Sabre.*6 Orbit/)
  await p.keyboard.press('Escape')
  await p.click('#customize')
  await edit('crew', 'Lookout')
  await category('Blades')
  await edit('ring', 'Talon')
  await category('Kits')
  for (const i of [1, 2, 3]) await kit(i, 'clear')
  await p.click('#locker-equip')
  assert.equal(await kits(), null)
  await p.click('#action')
  await p.waitForSelector('#hud:visible')
  await p.waitForFunction(() => window.hands?.item === 'Talon' && window.hands.rig === 0)
  assert.match(await p.textContent('#look'), /3 Sabre.*6 Talon/)
  assert.doesNotMatch(await p.textContent('#look'), /Orbit/)
  assert.ok(
    wire.some((m) => m.type === 'cosmetics' && m.wardrobe.head === 'Scout' && m.ring === 'Talon'),
  )
  assert.equal(sockets, 1)
  console.log(
    'Locker passed outfits, weapon and blade previews, three local kits, undo, mobile layouts, live slot and rig changes.',
  )
} finally {
  await done()
}
