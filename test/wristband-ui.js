// The same animated hands appear in play, Watch and replay. Exercise
// live material changes while alternating the held and mirrored weapons.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(720, 405)
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  await page.evaluate(async () => {
    const T = await import('/three.js')
    const kit = await import('/loadout.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const { withRole, tones, characterPoses } = await import('/wardrobe.js')
    const { sleeveArt } = await import('/sleeve-art.js')
    const { roleModel } = await import('/role-models.js')
    const { complexion } = await import('/role-cloth.js')
    const { blades } = await import('/blade-catalog.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(
      document.querySelector('#world'),
      pilot,
      { ...kit, assets, name: 'Delta' },
      'canopy',
    )
    const { view } = scene
    const original = assets.hands.children.slice()
    const rig = assets.props.parent
    const player = {
      x: -1.24,
      y: 1.65,
      z: 2.8,
      yaw: 0,
      pitch: -0.08,
      hp: 100,
      gait: 0,
      seat: 1,
      on: true,
      ammo: 17,
      shot: 1,
      reloadProgress: 1,
      cycleProgress: 1,
    }
    const after = T.Scene.prototype.onAfterRender
    let renderer,
      now = 0,
      short
    T.Scene.prototype.onAfterRender = function (r, ...args) {
      if (this === rig.parent) renderer = r
      after.call(this, r, ...args)
    }
    const roles = ['Tracker', 'Swimmer', 'Football', 'Farmer']
    function draw(wardrobe, blade, swing = false, pistol = false) {
      now += 6100
      view.setWardrobe(wardrobe)
      view.setSeat(1)
      view.setBlades(
        blade && !blade.curved ? blade.id : 'Knife',
        blade?.curved ? blade.id : 'Karambit',
        -1000,
      )
      view.setKnife(!!blade, -1000, !!blade?.curved)
      view.setSidearm(pistol, -1000)
      view.cancelGesture()
      if (swing) view.swing(now - 245)
      else if (!pistol) view.inspect(now - (blade ? 1050 : 680))
      player.reloadProgress = pistol ? 0.55 : 1
      scene.render(player, null, now, 0, null, false, null, 1 / 60)
      const male = wardrobe.sex === 'Male'
      const band = male && wardrobe.role === 'Toymaker' ? 4 : roles.indexOf(wardrobe.role)
      const character = wardrobe.rig
      const label = [
        character,
        wardrobe.role,
        wardrobe.skin,
        blade?.id ?? (pistol ? 'Glock' : 'M4'),
        swing ? 'swing' : pistol ? 'reload' : 'inspect',
      ].join(' ')
      const verify = (ok, why) => {
        if (!ok) throw Error(label + ' ' + why)
      }
      verify(
        view.status().seat === 1 && view.status().character === character,
        'changed seat or body',
      )
      const item = blade?.id ?? (pistol ? 'Cove' : 'Delta')
      verify(assets.props.getObjectByName(item).visible, 'held weapon disappeared')
      verify(
        assets.hands.visible === (character === 'Harbor') &&
          assets.guestHands.visible === (character === 'Flint'),
        'wrong rig',
      )
      const rolled = male && band >= 0
      if (rolled) short ??= assets.hands.children.slice()
      const expected = rolled ? short : original
      verify(
        assets.hands.children.length === expected.length &&
          expected.every((o, i) => assets.hands.children[i] === o),
        'arm meshes failed to restore',
      )
      let arms = 0,
        gloves = 0
      rig.traverseVisible((o) => {
        if (!o.isMesh) return
        if (o.material.name === 'Graphite weave') {
          verify((o.material.userData.cloth ?? 'Standard') === wardrobe.gloves, 'wrong gloves')
          gloves++
        }
        if (!/Forearm|Sleeve/.test(o.material.name)) return
        const uniform = renderer.properties.get(o.material).uniforms
        verify(
          (uniform?.sleeveStyle?.value ?? 0) === (band >= 0 ? 0 : sleeveArt(wardrobe)),
          'incorrect or stale sleeve detail',
        )
        if (band >= 0) {
          verify(uniform?.wrapStyle?.value === band, 'wrong band')
          const tone = tones[wardrobe.skin] ?? complexion[roleModel(wardrobe)]
          verify(uniform.armTone.value.getHex() === tone, 'wrong skin')
        } else verify(!uniform?.armTone, 'stale skin on fabric')
        verify(o.matrixWorld.elements.every(Number.isFinite), 'invalid pose')
        arms++
      })
      verify(arms === 2 && gloves === 2, 'missing grip or sleeve ' + arms + ' / ' + gloves)
    }
    window.checkArms = (full) => {
      let n = 0
      for (const sex of ['Male', 'Female']) {
        for (const [i, b] of blades.entries()) {
          const wardrobe = {
            ...withRole({}, roles[i % roles.length], sex),
            suit: 'Marine',
            gloves: 'Forest',
          }
          draw(wardrobe, b, false)
          draw(wardrobe, b, true)
          draw({ rig: wardrobe.rig, gloves: 'Glacier' }, b, false)
          n += 3
        }
        if (full)
          for (const role of roles)
            for (const skin of Object.keys(tones)) {
              const wardrobe = { ...withRole({}, role, sex), skin, gloves: 'Canyon' }
              draw(wardrobe)
              draw(wardrobe, null, false, true)
              n += 2
            }
      }
      // Reuse the very same arm materials between consecutive previews.
      // Long-sleeve trim must clear for every exposed arm and default suit.
      const distinct = new Set()
      const pair = blades.find((b) => b.id === 'Undertow')
      for (const { role, sex } of characterPoses) {
        const wardrobe = withRole({}, role, sex)
        const detail = sleeveArt(wardrobe)
        if (detail && !(wardrobe.role === 'Toymaker' && sex === 'Male')) distinct.add(detail)
        draw(wardrobe, pair)
        draw({ ...wardrobe, suit: 'Forest', gloves: 'Rally' })
        draw({ rig: wardrobe.rig, gloves: 'Standard' }, pair, true)
        n += 3
      }
      if (distinct.size < 12) throw Error('missing sleeve design')
      return n
    }
  })
  let count = 0
  for (const [width, height] of [
    [720, 405],
    [640, 480],
    [840, 360],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
    )
    count += await page.evaluate((full) => window.checkArms(full), width === 720)
  }
  assert(count >= 700)
  console.log(
    count,
    'glove, sleeve, tone and wrap checks passed through both rigs, alternate grips and resets.',
  )
} finally {
  await done()
}
