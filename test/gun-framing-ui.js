// Project actual inspection poses through the gameplay hand camera. The
// world camera and simulation should never need a per-weapon correction.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  await page.evaluate(async () => {
    const T = await import('/three.js')
    const kit = await import('/loadout.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const { tempestMuzzle } = await import('/tempest.js')
    const { inspectMs } = await import('/gestures.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const { view } = scene
    const rig = assets.props.parent
    const player = {
      x: -1,
      y: 1.65,
      z: 3,
      yaw: 0.27,
      pitch: 0.04,
      hp: 100,
      gait: 0,
      on: true,
      shot: 1,
      ammo: 19,
      reloadProgress: 1,
      cycleProgress: 1,
    }
    let camera,
      now = 0
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (renderer, s, c, ...args) {
      if (s === rig.parent) camera = c
      after.call(this, renderer, s, c, ...args)
    }
    scene.render(player, null, now, 0, null, false, null, 1 / 60)
    T.Scene.prototype.onAfterRender = after
    const point = new T.Vector3(),
      matrix = new T.Matrix4()
    const armEnds = new Map()
    function checkArms(id) {
      const hands = rig.children.find((o) => o.visible && o.getObjectByName('Right'))
      for (const side of ['Left', 'Right']) {
        const mesh = hands.getObjectByName(side + '_glove_and_forearm_2')
        if (!armEnds.has(mesh)) {
          // Sleeve ends are rings in different local coordinate frames on
          // each hand. Project only those vertices furthest from the cuff.
          const axis = new T.Vector3(side === 'Left' ? -0.645 : 0.45, -0.41, 0.721).normalize()
          const vertices = mesh.geometry.attributes.position
          const pts = Array.from({ length: vertices.count }, (_, i) =>
            new T.Vector3().fromBufferAttribute(vertices, i),
          )
          const end = Math.max(...pts.map((q) => q.dot(axis)))
          armEnds.set(
            mesh,
            pts.filter((q) => q.dot(axis) > end - 0.18),
          )
        }
        matrix.multiplyMatrices(camera.projectionMatrix, mesh.matrixWorld)
        for (const p of armEnds.get(mesh)) {
          point.copy(p).applyMatrix4(matrix)
          if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1) {
            throw Error(id + ' detached ' + side + ' sleeve')
          }
        }
      }
    }
    function checkWeapon(gun, id) {
      let left = Infinity,
        right = -Infinity,
        bottom = Infinity
      gun.traverseVisible((o) => {
        if (!o.isMesh) return
        matrix.multiplyMatrices(camera.projectionMatrix, o.matrixWorld)
        const a = o.geometry.attributes.position
        for (let i = 0; i < a.count; i++) {
          point.fromBufferAttribute(a, i).applyMatrix4(matrix)
          left = Math.min(left, point.x)
          right = Math.max(right, point.x)
          bottom = Math.min(bottom, point.y)
        }
      })
      // The low butt plate of the SPAS trails out of the bottom edge.
      if (!(
        left < 0 &&
        right > 0 &&
        left >= -1 &&
        right <= 1 &&
        (gun.name === 'Spas' || bottom >= -1)
      ))
        throw Error(id + ' cropped gun ' + [left, right, bottom].join(', '))
    }
    window.checkGuns = () => {
      let count = 0
      const aspect = innerWidth / innerHeight
      if (Math.abs(camera.aspect - aspect) > 1e-6) throw Error('Stale hand camera')
      for (const name of [...kit.looks, 'Cove', 'Tempest', 'Deagle']) {
        const bot = name === 'Tempest' || name === 'Deagle'
        for (const rigName of ['Harbor', 'Flint']) {
          view.setSeat(bot ? 1 : 0)
          view.setWardrobe({ rig: rigName, paint: 'Koi' })
          view.select(name === 'Cove' ? 'Delta' : name, true)
          view.setSidearm(name === 'Cove', 0)
          view.cancelGesture()
          const gun = assets.props.getObjectByName(name)
          const label = [innerWidth, innerHeight, name, rigName].join(' ')
          now += 4000
          const frame = (elapsed, kick = 0) => {
            view.draw(now + elapsed, kick, 0, 1, 0, 0, 1, player)
            rig.updateMatrixWorld(true)
          }
          frame(0)
          if (!gun.visible) throw Error(label + ' missing')
          if (name === 'Tempest') {
            // The rear display pivots towards the player on narrow views.
            // Keep the original barrel centre fixed through that rotation.
            const tip = new T.Vector3(0, tempestMuzzle.y, tempestMuzzle.z)
            const expected = tip
              .clone()
              .applyEuler(new T.Euler(0.125, 0.218, -0.052, 'YXZ'))
              .add(new T.Vector3(1.46 * Math.min(1, aspect / 1.48), -1.39, -4.97))
            if (tip.applyMatrix4(rig.matrixWorld).distanceTo(expected) > 1e-6)
              throw Error(label + ' shifted muzzle')
          }
          const rest = rig.matrix.clone()
          view.inspect(now)
          for (let t = 0; t < inspectMs; t += 50) {
            frame(t)
            checkArms(label + ' ' + t)
            if (t >= 400 && t <= 1800 && t % 100 === 0) checkWeapon(gun, label + ' ' + t)
            count++
          }
          frame(inspectMs)
          if (!rest.equals(rig.matrix)) throw Error(label + ' changed rest pose')
          for (const start of [2500, 3200]) {
            if (start === 2500) view.redraw(now + start)
            else view.setKnife(false, now + start)
            for (let t = 0; t < 600; t += 20) {
              frame(start + t)
              checkArms(label + ' draw ' + t)
              if (t === 180 && rest.equals(rig.matrix)) throw Error(label + ' missing draw')
            }
            if (!rest.equals(rig.matrix)) throw Error(label + ' draw did not settle')
          }
          frame(3900, 1)
          const fire = rig.matrix.clone()
          view.inspect(now + 4100)
          frame(4640)
          frame(4650, 1)
          if (!fire.equals(rig.matrix)) throw Error(label + ' delayed firing pose')
        }
      }
      return count
    }
  })
  let total = 0
  for (const [width, height] of [
    [320, 844],
    [390, 844],
    [360, 640],
    [768, 1024],
    [320, 300],
    [1280, 720],
    [1440, 580],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
    )
    total += await page.evaluate(() => window.checkGuns())
  }
  assert(total >= 4000)
  console.log(
    total + ' projected firearm poses, both arm sets, rest and immediate shot checks passed',
  )
} finally {
  await done()
}
