// Confirm actual WebGL materials, including the reflected second grip, at
// the wardrobe, movement preview and live local practice boundaries.
import assert from 'node:assert/strict'
import { cosmeticsKey } from '../public/cosmetics.js'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const touch = process.argv[2] === 'touch'
  const p = await tab(touch ? 390 : 1366, touch ? 844 : 768, {
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(15000)
  const tap = (selector) => (touch ? p.tap(selector) : p.click(selector))
  const category = (id) => tap('#locker [data-tab=' + id + ']')
  const select = (key, id) => tap('#locker [data-field=' + key + '][data-option=' + id + ']')
  const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), cosmeticsKey)
  await p.goto(url + '/?customize&map=mercato')
  await p.waitForSelector('#locker:not([hidden])')
  const original = await saved()
  await p.evaluate(async () => {
    const T = await import('/three.js')
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (renderer, ...args) {
      const parts = []
      this.traverseVisible((o) => {
        if (
          !o.isMesh ||
          !(
            o.name === 'Gloves' ||
            ['Graphite weave', 'Leather', 'Rubber trim'].includes(o.material.name)
          )
        )
          return
        const map = renderer.properties.get(o.material).uniforms?.embroidered?.value
        parts.push({
          grip: o.name === 'Gloves' ? 'Body' : o.parent.name,
          uv: o.geometry.hasAttribute('gloveUv'),
          style: o.material.userData.cloth,
          texture: map?.uuid,
        })
      })
      if (parts.length) window.drawnGloves = parts
      after.call(this, renderer, ...args)
    }
  })
  const textures = new Map()
  async function check(style, ...grips) {
    await p.waitForFunction(
      ([style, grips]) =>
        grips.every((g) => window.drawnGloves?.some((o) => o.style === style && o.grip === g)),
      [style, grips],
    )
    const parts = await p.evaluate(() => window.drawnGloves)
    assert.equal(parts.length, grips.length === 1 ? 1 : 6)
    for (const part of parts) {
      assert.equal(part.style, style)
      assert.equal(part.uv, true)
      assert.ok(part.texture)
      if (!textures.has(style)) textures.set(style, part.texture)
      assert.equal(textures.get(style), part.texture)
    }
  }
  await category('Blades')
  await select('blade', 'Butterfly')
  await select('ring', 'Shear')
  await category('Gear')
  assert.equal(await p.locator('#locker [data-field=gloves]').count(), 12)
  assert.equal(await p.locator('#locker [data-field=suit]').count(), 9)
  const sizes = touch
    ? [
        [390, 844],
        [844, 390],
        [320, 568],
      ]
    : [
        [1366, 768],
        [1024, 600],
        [1280, 720],
      ]
  for (const [i, style] of ['Relay', 'Breaker', 'Apex'].entries()) {
    const [width, height] = sizes[i]
    await p.setViewportSize({ width, height })
    await tap('[data-gear=Character]')
    await select('rig', i === 1 ? 'Flint' : 'Harbor')
    await tap('[data-gear=Gloves]')
    await select('gloves', style)
    await check(style, 'Body')
    const exposed = await p.evaluate(() => {
      const shelf = document.querySelector('#locker-Gear').getBoundingClientRect()
      const button = document.querySelector('#locker-try').getBoundingClientRect()
      return button.top >= shelf.top && button.bottom <= shelf.bottom
    })
    assert.ok(exposed, 'Try on outside view at ' + width)
    assert.match(await p.getAttribute('#locker-try', 'aria-label'), new RegExp(style + '.*Shear'))
    if (touch) await tap('#locker-try')
    else await p.locator('#locker-try').press('Enter')
    await check(style, 'Left fist', 'Right')
    assert.equal(await p.inputValue('#watch-camera'), 'pov')
    await p.selectOption('#watch-camera', 'blade')
    await check(style, 'Free', 'Right')
    await p.selectOption('#watch-camera', 'gun')
    await check(style, 'Left', 'Right')
    await p.selectOption('#watch-camera', 'Undertow')
    await check(style, 'Left fist', 'Right')
    if (touch) await tap('#watch-close')
    else await p.keyboard.press('Escape')
    await check(style, 'Body')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'locker-try')
    assert.equal(
      await p.getAttribute('#locker [data-field=gloves][aria-pressed=true]', 'data-option'),
      style,
    )
    assert.deepEqual(await saved(), original)
  }
  assert.equal(new Set(textures.values()).size, 3)
  await tap('#locker-equip')
  const result = await saved()
  assert.equal(result.wardrobe.gloves, 'Apex')
  assert.equal(result.ring, 'Shear')
  assert.equal(result.blade, 'Butterfly')
  await tap('#customize')
  await category('Gear')
  await tap('[data-gear=Gloves]')
  await select('gloves', 'Relay')
  await check('Relay', 'Body')
  await tap('#locker-back')
  assert.deepEqual(await saved(), result)
  if (!touch) {
    await tap('#practice')
    await p.waitForSelector('#hud:visible')
    await check('Apex', 'Left', 'Right')
    await p.keyboard.press('6')
    await check('Apex', 'Left fist', 'Right')
  }
  console.log(
    'Matched all three stitched gloves, equipped slots, draft, cancellation and focus on ' +
      (touch ? 'touch' : 'desktop'),
  )
} finally {
  await done()
}
