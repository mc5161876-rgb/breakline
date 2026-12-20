import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { gearName } from '../public/gear-names.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1100, 720)
  page.setDefaultTimeout(12000)
  let sockets = 0
  page.on('websocket', () => sockets++)
  await page.goto(url + '/?watch&map=mercato')
  const viewer = page.locator('#watch-view')
  const play = page.locator('#watch-play')
  const seek = page.locator('#watch-seek')
  await viewer.waitFor({ state: 'visible' })
  assert.match(await viewer.innerText(), /scripted preview · local/i)
  assert.match(await viewer.innerText(), /mercato/i)
  assert.equal(await page.locator('#menu:visible, #hud:visible, #aim:visible').count(), 0)

  // Observe the rig that actually reaches the renderer, including its bones
  // and active prop. No preview-only scene or test hooks in the client.
  const observe = () =>
    page.evaluate(async () => {
      const T = await import('/three.js')
      const after = T.Scene.prototype.onAfterRender
      T.Scene.prototype.onAfterRender = function (...args) {
        const body = this.getObjectByName('Pelvis')?.parent
        if (body?.visible) {
          const gear = body.getObjectByName('RivalLooks')
          const camera = args[2]
          window.rendered = {
            character: body.children.find(
              (o) => o.isSkinnedMesh && o.material.name.endsWith(' | Outfit'),
            )?.name,
            primary: gear.children.find((o) => o.visible)?.name,
            socket: gear.position.toArray(),
            x: body.position.x,
            y: body.position.y,
            knee: body.getObjectByName('LeftLeg').quaternion.toArray(),
            lean: body.getObjectByName('Torso').rotation.x,
            flash: this.children.some(
              (o) => o.visible && o.material?.blending === T.AdditiveBlending,
            ),
            angle: camera.rotation.y,
          }
        }
        if (this.getObjectByName('Left')) {
          const model = this.getObjectByName('Karambit')
          const [host, guest] = model.parent.parent.children.filter((o) =>
            o.getObjectByName('Right'),
          )
          window.rendered = {
            primary: model.parent.children
              .filter((o) => o.visible)
              .map((o) => o.name)
              .join(),
            seat: [host.visible, guest.visible],
            pose: model.matrixWorld.toArray(),
            turn: model.rotation.x,
            eye: window.eye,
          }
        } else window.eye = args[2].position.toArray()
        after.apply(this, args)
      }
    })
  await observe()
  await page.waitForFunction(() => window.rendered)
  await play.click()
  assert.equal(await play.getAttribute('aria-label'), 'Play')
  const frozen = await seek.inputValue()
  for (const key of ['b', 'p', 'c', 'm', 'k']) await page.keyboard.press(key)
  assert.equal(await page.locator('dialog[open], #round-picker:visible').count(), 0)
  assert.equal(await seek.inputValue(), frozen)
  const sample = async () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.rendered))),
        ),
    )
  async function action(label) {
    await page.click(`[data-action="${label}"]`)
    const frame = await sample()
    assert.equal(await viewer.locator('[aria-current=true]').getAttribute('data-action'), label)
    return frame
  }

  const offsets = {}
  for (const name of ['Harbor', 'Flint']) {
    await viewer.locator(`[data-character="${name}"]`).click()
    const walk = await action('Walk')
    const run = await action('Run')
    assert.equal(walk.y, 0)
    assert.notDeepEqual(walk.knee, run.knee)
    assert.equal(run.character, name)
    offsets[name] = run.socket
    const jump = await action('Jump')
    assert.ok(jump.y > 0.65 && run.y === 0)
    assert.notEqual(run.x, jump.x)
    assert.notDeepEqual(run.knee, jump.knee)
    for (const style of name === 'Harbor'
      ? ['Delta', 'Ridge', 'Surge']
      : ['Ember', 'Quarry', 'Swift']) {
      await page.selectOption('#watch-primary', style)
      assert.equal(await page.textContent('#watch-primary option:checked'), gearName(style))
      const shot = await action('Shoot')
      assert.equal(shot.primary, style)
      assert.ok(shot.flash)
      if (style === 'Surge' || style === 'Swift') {
        const start = Number(await seek.inputValue())
        for (const offset of [4, 8, 12, 16]) {
          await seek.fill(String(start + offset))
          assert.equal(
            (await sample()).flash,
            style === 'Swift' || offset <= 8,
            style + ' at ' + offset,
          )
        }
      }
      const reload = await action('Reload')
      assert.ok(!reload.flash && reload.lean < shot.lean - 0.1)
    }
    assert.deepEqual((await action('Jump')).knee, jump.knee, 'Seeking back changed the jump')
  }
  await action('Run')
  for (const name of ['Harbor', 'Flint', 'Harbor', 'Flint']) {
    await viewer.locator(`[data-character="${name}"]`).click()
    const frame = await action('Run')
    assert.deepEqual(
      frame.socket,
      offsets[name],
      'The last run pose changed the attachment on ' + name,
    )
  }
  await page.selectOption('#watch-camera', { label: 'Side' })
  assert.ok(Math.abs((await sample()).angle) > 1.5)
  await page.selectOption('#watch-camera', { label: 'Front' })
  assert.equal((await sample()).angle, 0)
  async function layout() {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [480, 320],
      [520, 320],
      [670, 345],
      [1100, 720],
    ]) {
      await page.setViewportSize({ width, height })
      await sample()
      const clipped = await viewer.evaluate((el) =>
        [...el.querySelectorAll('button, input, select')]
          .filter((node) => {
            const r = node.getBoundingClientRect()
            return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight
          })
          .map((node) => node.id || node.textContent),
      )
      assert.deepEqual(clipped, [], `Clipped controls at ${width}x${height}`)
    }
  }
  await layout()
  await page.click('#watch-speed')
  assert.equal(await page.textContent('#watch-speed'), '0.5×')
  const frame = await seek.inputValue()
  await play.click()
  await page.waitForFunction((v) => document.querySelector('#watch-seek').value !== v, frame)
  await seek.press('Home')
  assert.equal(await seek.inputValue(), '0')
  assert.equal(await play.getAttribute('aria-label'), 'Play')
  await seek.press('ArrowRight')
  assert.equal(await seek.inputValue(), '1')
  await page.keyboard.press('Escape')
  await viewer.waitFor({ state: 'hidden' })
  assert.ok(await page.isVisible('#menu'))
  assert.equal(await page.evaluate(() => localStorage.getItem('breakline.loadout')), null)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const id of ['spillway', 'highline']) {
    await page.click(`#maps [data-map="${id}"]`)
    await page.click('#watch')
    await viewer.waitFor({ state: 'visible' })
    assert.equal(await play.getAttribute('aria-label'), 'Play')
    assert.equal((await viewer.locator('.watch-caption small').textContent()).toLowerCase(), id)
    assert.equal((await action('Jump')).character, 'Harbor')
    const bodyFrame = await seek.inputValue()
    await page.selectOption('#watch-camera', { label: 'Karambit POV' })
    const study = await sample()
    assert.equal(study.primary, 'Karambit')
    assert.deepEqual(study.seat, [true, false])
    assert.equal(await play.getAttribute('aria-label'), 'Play')
    assert.ok(await page.isHidden('#watch-primary'))
    const walk = await action('Walk')
    const run = await action('Run')
    const jump = await action('Jump')
    assert.ok(Math.abs(walk.eye[0] - run.eye[0]) > 0.5)
    assert.ok(jump.eye[1] > walk.eye[1] + 0.65)
    assert.deepEqual((await action('Inspect')).pose, study.pose)
    await viewer.locator('[data-character="Flint"]').click()
    const second = await sample()
    assert.deepEqual(second.seat, [false, true])
    assert.deepEqual(second.pose, study.pose)
    await page.selectOption('#watch-camera', { label: 'Front' })
    assert.equal((await sample()).character, 'Flint')
    assert.equal(await seek.inputValue(), bodyFrame)
    await page.click('#watch-close')
    assert.ok(await page.isVisible('#menu'))
  }
  assert.equal(sockets, 0, 'The local viewer opened a room')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url + '/?map=mercato&watch&inspect&look=Ridge&end=1&free')
  await viewer.waitFor({ state: 'visible' })
  assert.equal(await page.inputValue('#watch-camera'), 'pov')
  assert.equal(await play.getAttribute('aria-label'), 'Pause')
  await play.click()
  assert.equal(await viewer.locator('[aria-current=true]').getAttribute('data-action'), 'Inspect')
  await observe()
  const held = await action('Inspect')
  const selectedFrame = Number(await seek.inputValue())
  await seek.fill(String(selectedFrame - 31))
  const spin = await sample()
  assert.notEqual(spin.turn, held.turn)
  await seek.press('End')
  const rest = await sample()
  assert.notEqual(rest.turn, spin.turn)
  await seek.fill(String(selectedFrame - 31))
  assert.deepEqual((await sample()).pose, spin.pose, 'Scrubbing back changed the turn')
  await layout()
  await page.click('#watch-speed')
  await page.click('#watch-repeat')
  assert.equal(await play.getAttribute('aria-label'), 'Pause')
  assert.equal(await page.textContent('#watch-speed'), '0.5×')
  await page.waitForFunction((v) => +document.querySelector('#watch-seek').value > v, selectedFrame)
  await play.click()
  await viewer.locator('[data-character="Flint"]').click()
  assert.deepEqual((await sample()).seat, [false, true])
  await page.keyboard.press('Escape')
  assert.ok(await page.isVisible('#menu'))
  assert.equal(await page.evaluate(() => localStorage.getItem('breakline.loadout')), null)
  assert.equal(sockets, 0, 'The direct inspection opened a room')

  // Confirm the actual foreground after leaving the showcase, including
  // an existing warmup whose current slot differs from the preferred primary.
  await page.click('#practice')
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(() => window.rendered?.primary === 'Ridge')
  assert.deepEqual((await sample()).seat, [true, false])
  assert.equal(await page.getAttribute('#world', 'data-end'), '1')
  await page.keyboard.press('2')
  await page.waitForFunction(() => window.rendered?.primary === 'Cove')
  await page.keyboard.press('Escape')
  await page.click('#watch')
  assert.equal(await page.inputValue('#watch-primary'), 'Ridge')
  assert.ok(await page.isVisible('#watch-primary'))
  await page.selectOption('#watch-camera', 'pov')
  await viewer.locator('[data-character="Flint"]').click()
  assert.equal((await sample()).primary, 'Karambit')
  await page.selectOption('#watch-camera', 'Undertow')
  await page.click('[data-action=Swing]')
  await page.click('#watch-angle')
  assert.equal((await sample()).primary, 'Undertow')
  assert.equal((await sample()).character, 'Flint')
  await page.click('#watch-close')
  await page.click('#action')
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(() => window.rendered?.primary === 'Cove')
  assert.deepEqual((await sample()).seat, [true, false])
  assert.equal(sockets, 1)
  console.log(
    'Character preview passed both rigs, six styles, local POV, inspection, seeking, all maps and warmup restoration',
  )
} finally {
  await done()
}
