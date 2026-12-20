// Cycle the Locker past the warm cache. Two actors, a paused preview and
// two recolours of the same model must never lose a shared texture.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(480, 640)
  const requests = []
  page.on('request', (r) => {
    if (/\/crew-.*\.glb$/.test(r.url())) requests.push(r.url())
  })
  await page.clock.install()
  await page.route('**/studio', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/studio')
  const initial = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { prepareRole, roleBody } = await import('/role-models.js')
    const { loadKit, actor } = await import('/loadout.js')
    const { withRole, characterPoses } = await import('/wardrobe.js')
    const assets = await loadKit()
    const scene = new T.Scene()
    const renderer = new T.WebGLRenderer()
    renderer.setSize(480, 640)
    const eye = new T.PerspectiveCamera(35, 0.75, 0.1, 30)
    eye.position.set(0, 1, 4)
    const render = () => renderer.render(scene, eye)
    const actors = [actor(scene, assets, 0), actor(scene, assets, 1)]
    const show = async (wardrobe, seat = 1) => {
      if (!(await prepareRole(wardrobe))) throw Error('Load failed ' + wardrobe.role)
      actors[seat](
        {
          seat,
          preview: true,
          on: true,
          hp: 100,
          x: seat - 0.5,
          y: 0,
          z: 0,
          vy: 0,
          yaw: 0,
          pitch: 0,
          gait: 0,
          appearance: { style: 'Delta', wardrobe },
        },
        100,
      )
      render()
      return roleBody(wardrobe)
    }
    const looks = characterPoses
      .filter((k) => k.sex === 'Male')
      .map((k) => withRole({}, k.role, k.sex))
    const pinned = await show(looks[0], 0)
    const shared = await show({ ...looks[0], suit: 'Abyss' })
    if (shared !== pinned) throw Error('Duplicate rig for dye')
    const old = await show(looks[2])
    let released = 0
    for (const object of [old.geometry, old.material.map, ...old.variants.values()]) {
      object.addEventListener('dispose', () => released++)
    }
    const names = new Set([old.id, pinned.id])
    for (const look of looks.slice(3)) names.add((await show(look)).id)
    window.revisit = async () => {
      const before = renderer.info.memory.textures
      const retained = roleBody(looks[0])
      const cold = roleBody(looks[2])
      const again = await show(looks[2])
      return {
        before,
        released,
        unique: names.size,
        stillWorn: retained === pinned && pinned.material.map.image.width > 0,
        cold: !cold && again !== old && again.material.map.image.width > 0,
        error: renderer.getContext().getError(),
      }
    }
    return renderer.info.memory.textures
  })
  // Advance only the browser clock so inactive preview resources become eligible.
  await page.clock.fastForward(20000)
  const v = await page.evaluate(() => window.revisit())
  assert(v.released >= 3 && v.before < initial, v)
  assert(v.stillWorn && v.cold, v)
  assert.equal(v.error, 0)
  assert.equal(requests.length, v.unique)
  console.log(
    'Locker texture count',
    initial,
    '→',
    v.before,
    'after browsing',
    v.unique,
    'models. Cold revisit reuses downloaded bytes. A second player kept the active material.',
  )
} finally {
  await done()
}
