// Exercise both live skeletons and the separate first-person glove meshes.
// Compare the moving floor plate with actual deformed support-hand vertices.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  const samples = await page.evaluate(async () => {
    const T = await import('/three.js')
    const kit = await import('/loadout.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const frame = new T.Box3().setFromObject(assets.props.getObjectByName('Cove_Body'))
    if (Math.abs(frame.min.z + 1.5525) > 1e-5) throw Error('Changed the original Glock muzzle')
    const { view } = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const world = new T.Scene(),
      update = kit.actor(world, assets, 3)
    const q = new T.Vector3(),
      matrix = new T.Matrix4()
    let time = 1000,
      count = 0
    for (const rig of ['Harbor', 'Flint'])
      for (const name of ['Cove', 'Deagle']) {
        const heavy = name === 'Deagle'
        const player = {
          x: 0,
          y: 0,
          z: 0,
          seat: 1,
          hp: 100,
          on: true,
          vx: 0,
          vz: 0,
          gait: 0,
          pitch: 0.06,
          yaw: 1.2,
          appearance: { style: heavy ? name : 'Delta', wardrobe: { rig } },
          cycleProgress: 1,
          sidearm: !heavy,
          ammo: heavy ? 0 : 19,
          handgunAmmo: 0,
        }
        const label = rig + ' ' + name
        view.setSeat(1)
        view.setWardrobe({ rig })
        view.select(player.appearance.style, false)
        view.setSidearm(!heavy, -1000)
        view.cancelGesture()
        const own = assets.props.getObjectByName(name)
        const glove = (rig === 'Harbor' ? assets.hands : assets.guestHands).getObjectByName('Left')
        function pose(t) {
          time += 17
          player.reloadProgress = t
          view.draw(time, 0, 0, t, 0, 0, 1, player)
          assets.props.parent.updateMatrixWorld(true)
          update(player, time)
          world.updateMatrixWorld(true)
        }
        function distance(plate, mesh, bone) {
          matrix.copy(plate.matrixWorld).invert().multiply(mesh.matrixWorld)
          const vertices = mesh.geometry.attributes
          let gap = Infinity
          for (let i = 0; i < vertices.position.count; i++) {
            if (bone !== undefined && vertices.skinIndex.getX(i) !== bone) continue
            mesh.getVertexPosition(i, q).applyMatrix4(matrix)
            gap = Math.min(
              gap,
              Math.max(
                Math.abs(q.x) - (heavy ? 0.27 : 0.24),
                Math.abs(q.y + (heavy ? 1.877 : 1.534)) - (heavy ? 0.076 : 0.064),
                Math.abs(q.z - (heavy ? 0.793 : 0.718)) - (heavy ? 0.464 : 0.336),
              ),
            )
          }
          return gap * 0.095
        }
        pose(1)
        const remote = world.getObjectByName(name)
        const hands = world.getObjectByName('Gloves')
        const bone = hands.skeleton.bones.indexOf(world.getObjectByName('LeftForeArm'))
        const slide = (id) => id.getObjectByName(name + '_Slide').position.z
        const mag = (id) => id.getObjectByName(name + '_Mag')
        if (slide(own) < 0.3 || slide(remote) < 0.3)
          throw Error(label + ' did not lock back on empty')
        for (let i = 32; i <= 65; i++) {
          pose(i / 100)
          const gaps = [
            Math.min(
              ...glove.children
                .filter((o) => o.isMesh && !/Sleeve|Forearm|shirt/.test(o.material.name))
                .map((o) => distance(mag(own), o)),
            ),
            distance(mag(remote), hands, bone),
          ]
          if (Math.abs(mag(own).position.y - mag(remote).position.y) > 1e-6)
            throw Error(label + ' desynchronized')
          if (gaps.some((g) => Math.abs(g) > 0.005))
            throw Error(label + ' grip at ' + i + ': ' + gaps.join(', '))
          count += 2
        }
        pose(0.82)
        if (slide(own) || slide(remote) || mag(own).position.lengthSq())
          throw Error(label + ' failed to seat')
        pose(0.47)
        if (mag(own).position.y > -1.8) throw Error(label + ' backward seek')
        player.handgunAmmo = player.ammo = 7
        pose(1)
        for (const g of [own, remote]) {
          if (slide(g) || mag(g).position.lengthSq()) throw Error(label + ' stale reload')
        }
      }
    return count
  })
  assert.equal(samples, 272)
  console.log(
    samples +
      ' moving pistol contacts within 5 mm on both rigs and views, slide and seek checks passed',
  )
} finally {
  await done()
}
