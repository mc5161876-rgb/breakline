// Reuse the duel skeleton across outfits and a bot challenge, then test an
// independent team actor through conversion and respawn on both body types.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(500, 500)
  await page.route('**/studio', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const issues = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { loadKit, actor } = await import('/loadout.js')
    const { champion } = await import('/champion.js')
    const { prepareRole, roleBody } = await import('/role-models.js')
    const { sanitizeWardrobe, withRole } = await import('/wardrobe.js')
    const assets = await loadKit()
    const renderer = new T.WebGLRenderer()
    renderer.setSize(500, 500)
    const eye = new T.PerspectiveCamera(30, 1, 0.1, 20)
    eye.position.set(0, 0.9, 4)
    const errors = []
    function room(team) {
      const scene = new T.Scene()
      scene.add(new T.HemisphereLight(0xffffff, 0xffeedd, 2))
      const draw = actor(scene, assets, team)
      let tick = 0
      return (wardrobe, infected = false, hp = 100) => {
        draw(
          {
            x: 0,
            y: 0,
            z: 0,
            vy: 0,
            on: true,
            seat: team ?? 1,
            gait: 0,
            yaw: Math.PI,
            pitch: 0,
            hp,
            infected,
            preview: true,
            appearance: { style: 'Delta', wardrobe },
          },
          100 + tick++ * 32,
        )
        renderer.render(scene, eye)
        return scene.children.find((o) => o.visible && o.getObjectByName('Pelvis'))
      }
    }
    const check = (ok, message) => {
      if (!ok) errors.push(message)
    }
    const named = (id, sex) => ({
      ...withRole({}, id, sex),
      skin: 'Bronze',
      suit: 'Glacier',
      gloves: 'Graphite',
    })
    const original = (rig) => sanitizeWardrobe({ rig })
    const custom = (body, kit, when) => {
      const mesh = body.getObjectByName(kit.rig)
      check(mesh.userData.role === kit.role && mesh.userData.skin === kit.skin, when + ' role')
      check(mesh.geometry === roleBody(kit).geometry, when + ' skin')
      check(mesh.material.map === roleBody(kit).material.map, when + ' texture')
      check(!body.getObjectByName('Filter hood')?.visible, when + ' hood')
      check(!body.getObjectByName('Champion')?.visible, when + ' crown')
    }
    const female = named('Samurai', 'Female')
    const next = named('Football', 'Female')
    const standard = original('Flint')
    await Promise.all([prepareRole(female), prepareRole(next)])
    const skin = assets.flint.getObjectByName('Flint')
    const { geometry, material } = skin
    const duel = room()
    // Selecting Flint adds a stitched insignia to his original fabric.
    // Switching back must restore that exact material, including the badge.
    duel(standard)
    const flint = skin.material
    check(flint.map === material.map && flint !== material, 'missing Flint insignia')
    custom(duel(female), female, 'before challenge')
    for (const look of [female, next]) {
      champion(assets.flint, true)
      for (const kit of [standard, look, next]) {
        const bot = duel(kit)
        check(bot.getObjectByName('Champion')?.visible, 'missing helmet')
        check(!skin.userData.role && skin.geometry === geometry, 'leaked role')
        check(skin.material.name === 'Flint | Champion', 'lost costume')
        check(skin.material.map === material.map, 'champion inherited opponent texture')
      }
      champion(assets.flint, false)
      custom(duel(look), look, 'after challenge')
      duel(standard)
      check(skin.geometry === geometry && skin.material === flint, 'ordinary Flint not restored')
    }
    const team = room(3)
    for (const sex of ['Male', 'Female']) {
      const look = named('Football', sex)
      const swap = named('Ninja', sex)
      const start = team(original(look.rig))
      const mesh = start.getObjectByName(look.rig)
      const base = mesh.geometry
      await prepareRole(look)
      custom(team(look), look, 'survivor ' + sex)
      // A second body begins loading as the survivor gets converted.
      team(swap)
      const infected = team(swap, true)
      await prepareRole(swap)
      const hood = infected.getObjectByName('Filter hood')
      check(hood?.visible && !mesh.userData.role && mesh.geometry === base, 'infection ' + sex)
      check(!team(swap, true, 0), 'dead player still visible')
      custom(team(swap), swap, 'respawn ' + sex)
      team(look, true)
      check(hood.visible && mesh.geometry === base, 'second infection ' + sex)
      custom(team(look), look, 'second respawn ' + sex)
      check(start.getObjectsByProperty('name', 'Filter hood').length === 1, 'stacked hoods')
    }
    return errors
  })
  assert.deepEqual(issues, [])
  console.log(
    'Both rigs recovered their clothes after conversion, respawn, challenge and a late model load.',
  )
} finally {
  await done()
}
