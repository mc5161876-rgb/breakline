// Project actual inspection and draw poses through the gameplay hand camera. The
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
    const { drawTiming, drawSettleMs, lowerMs } = await import('/draw-timing.js')
    const { duelDefaults, finishFraction, reloadTicks } = await import('/duel.js')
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
            throw Error(id + ' detached ' + side + ' sleeve ' + [point.x, point.y])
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
          now += 10000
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
          frame(0)
          view.inspect(now)
          for (let t = 0; t < inspectMs; t += 50) {
            frame(t)
            checkArms(label + ' ' + t)
            if (t >= 400 && t <= 1800 && t % 100 === 0) checkWeapon(gun, label + ' ' + t)
            count++
          }
          frame(inspectMs)
          if (!rest.equals(rig.matrix)) throw Error(label + ' changed rest pose')
          const suffix =
            {
              Spas: 'Pump',
              Tempest: 'Port',
              Ridge: 'Slide',
              Quarry: 'Slide',
              Deagle: 'Slide',
              Cove: 'Slide',
            }[name] ?? 'Handle'
          const part = gun.getObjectByName(name + '_' + suffix)
          if (!part) throw Error(label + ' missing ' + suffix)
          const seated = part.matrix.clone()
          for (const empty of [false, true]) {
            const total = reloadTicks(duelDefaults, name, empty)
            const tail = finishFraction(duelDefaults, total)
            let travel = 0
            const ammo = name === 'Spas' ? 7 : empty ? 0 : 2
            const loading = {
              ...player,
              ammo,
              handgunAmmo: ammo,
              reloadStartAmmo: empty ? 0 : ammo,
              reloadTotal: total,
            }
            for (let step = 1; step < 100; step++) {
              const t = step / 100
              view.draw(now + step, 0, 0, t, tail, 0, 1, loading)
              rig.updateMatrixWorld(true)
              checkArms(label + (empty ? ' empty ' : ' partial ') + step)
              const distance = part.position.z - seated.elements[14]
              travel = Math.max(travel, distance)
              if (
                empty &&
                !['Deagle', 'Cove'].includes(name) &&
                distance > 0.1 &&
                t * total < reloadTicks(duelDefaults, name) * 0.72
              )
                throw Error(label + ' charged before insertion')
            }
            // Tempest latches the cell on both takes, with a longer rail stroke from empty.
            if (travel > 0.1 !== empty) throw Error(label + ' wrong reload action ' + travel)
            frame(0)
            if (!rest.equals(rig.matrix) || !part.matrix.equals(seated))
              throw Error(label + ' reload did not settle')
          }
          const [contact, release] = drawTiming[name]
          for (const start of [2500, 4500]) {
            const repeat = start === 2500
            if (repeat) view.redraw(now + start)
            else {
              // Actually change slots, including the lower before raising the new gun.
              view.setSidearm(name !== 'Cove', now + 3500)
              frame(4480)
              if (gun.visible) throw Error(label + ' never switched away')
              view.setSidearm(name === 'Cove', now + start)
            }
            const id = label + (repeat ? ' redraw' : ' switch')
            let travel = 0
            const finish = release + drawSettleMs + (repeat ? 0 : lowerMs)
            for (let t = 0; t < finish; t += 20) {
              frame(start + t)
              checkArms(id + ' ' + t)
              if (t === 180 && (!gun.visible || rest.equals(rig.matrix)))
                throw Error(id + ' missing')
              const age = t - (repeat ? 0 : lowerMs)
              if (age >= contact && age <= release)
                travel = Math.max(travel, part.position.z - seated.elements[14])
            }
            frame(start + finish)
            if (!(travel > 0.05)) throw Error(id + ' stationary ' + suffix)
            if (!rest.equals(rig.matrix) || !part.matrix.equals(seated))
              throw Error(id + ' did not settle')
          }
          frame(5600, 1)
          const fire = rig.matrix.clone()
          const firedPart = part.matrix.clone()
          frame(5650)
          view.redraw(now + 5700)
          frame(5700 + release - 55)
          if (part.matrix.equals(seated)) throw Error(label + ' missing mid-draw motion')
          frame(5700 + release - 45, 1)
          if (!fire.equals(rig.matrix) || !part.matrix.equals(firedPart))
            throw Error(label + ' draw blocked shot')
          frame(5700 + release - 25)
          if (!rest.equals(rig.matrix) || !part.matrix.equals(seated))
            throw Error(label + ' resumed draw after shot')
          // A wheel notch during the pull restarts from the exact visible pose.
          view.redraw(now + 6600)
          const restart = 6600 + release - 55
          frame(restart)
          const pulled = part.position.z
          const interrupted = rig.matrix.clone()
          view.redraw(now + restart)
          frame(restart)
          if (
            part.position.z !== pulled ||
            interrupted.elements.some((v, i) => Math.abs(v - rig.matrix.elements[i]) > 1e-6)
          )
            throw Error(label + ' popped on redraw')
          frame(restart + release - 55)
          if (part.matrix.equals(seated)) throw Error(label + ' failed to replay draw')
          frame(restart + release + drawSettleMs)
          if (!rest.equals(rig.matrix) || !part.matrix.equals(seated))
            throw Error(label + ' queued extra draw')
          view.inspect(now + 8200)
          frame(8740)
          if (rest.equals(rig.matrix)) throw Error(label + ' failed to inspect after draw')
          frame(8750, 1)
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
    total + ' inspection poses, both rigs, draw travel, return and shot interruptions passed',
  )
} finally {
  await done()
}
