// Use the actual animated hand meshes and physical magazine surfaces.
// The camera is sampled once per viewport, the poses run without readbacks.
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
    const { duelDefaults, finishFraction, isSniper, reloadTicks } = await import('/duel.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const { view } = scene
    const rig = assets.props.parent
    const player = {
      x: 0,
      y: 1.65,
      z: 3,
      yaw: 0,
      pitch: 0,
      hp: 100,
      on: true,
      gait: 0,
      shot: 1,
      ammo: 7,
      handgunAmmo: 0,
      cycleProgress: 1,
      reloadProgress: 1,
    }
    let now = 3000,
      camera
    const after = T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender = function (renderer, s, c, ...args) {
      if (s === rig.parent) camera = c
      after.call(this, renderer, s, c, ...args)
    }
    scene.render(player, null, now, 0, null, false, null, 1 / 60)
    T.Scene.prototype.onAfterRender = after
    const point = new T.Vector3(),
      matrix = new T.Matrix4()
    function fingers(left, part) {
      const groups = [[], [], []]
      for (const mesh of left.children) {
        const g = mesh.geometry
        if (!g || /Sleeve|Forearm|shirt/.test(mesh.material.name)) continue
        matrix.copy(part.matrixWorld).invert().multiply(mesh.matrixWorld)
        const { position } = g.attributes
        for (let i = 0; i < position.count; i++) {
          const fixed = point.fromBufferAttribute(g.morphAttributes.position[0], i).length() < 0.012
          const group = fixed ? 0 : position.getX(i) < 0 ? 1 : 2
          groups[group].push(mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(matrix))
        }
      }
      return groups
    }
    function wraps(left, mag) {
      // Each region of the glove needs a point within 3 mm of a real triangle.
      const regions = fingers(left, mag)
      const tri = new T.Triangle(),
        box = new T.Box3()
      mag.traverse((mesh) => {
        if (!mesh.isMesh || !regions.length) return
        matrix.copy(mag.matrixWorld).invert().multiply(mesh.matrixWorld)
        const {
          index,
          attributes: { position },
        } = mesh.geometry
        const vertex = (p, i) =>
          p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix)
        for (let i = 0; i < (index?.count ?? position.count) && regions.length; i += 3) {
          vertex(tri.a, i)
          vertex(tri.b, i + 1)
          vertex(tri.c, i + 2)
          box.setFromPoints([tri.a, tri.b, tri.c]).expandByScalar(0.03)
          for (let j = regions.length - 1; j >= 0; j--)
            if (
              regions[j].some(
                (p) =>
                  box.containsPoint(p) && tri.closestPointToPoint(p, point).distanceTo(p) < 0.03,
              )
            )
              regions.splice(j, 1)
        }
      })
      return regions.length === 0
    }
    // Compare real feed lip vertices with the mounted magazine surface,
    // not the overlapping bounding boxes of two curved magazines.
    function noseContact(mag, spent) {
      const relative = new T.Matrix4().copy(spent.matrixWorld).invert()
      const lip = []
      mag.traverse((mesh) => {
        if (!mesh.isMesh) return
        matrix.multiplyMatrices(relative, mesh.matrixWorld)
        const a = mesh.geometry.attributes.position
        for (let i = 0; i < a.count; i++) {
          if (a.getY(i) > -0.51)
            lip.push(new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(matrix))
        }
      })
      let contact = false
      const triangle = new T.Triangle()
      const box = new T.Box3()
      spent.traverse((mesh) => {
        if (contact || !mesh.isMesh) return
        matrix.multiplyMatrices(relative, mesh.matrixWorld)
        const {
          index,
          attributes: { position },
        } = mesh.geometry
        const vertex = (v, i) =>
          v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix)
        for (let i = 0; i < (index?.count ?? position.count) && !contact; i += 3) {
          vertex(triangle.a, i)
          vertex(triangle.b, i + 1)
          vertex(triangle.c, i + 2)
          box.setFromPoints([triangle.a, triangle.b, triangle.c]).expandByScalar(0.004)
          contact = lip.some(
            (v) =>
              box.containsPoint(v) && triangle.closestPointToPoint(v, point).distanceTo(v) < 0.004,
          )
        }
      })
      return contact
    }
    function inFrame(mag) {
      let count = 0
      mag.traverse((mesh) => {
        if (!mesh.isMesh) return
        matrix.multiplyMatrices(camera.projectionMatrix, mesh.matrixWorld)
        const a = mesh.geometry.attributes.position
        for (let i = 0; i < a.count; i++) {
          point.fromBufferAttribute(a, i).applyMatrix4(matrix)
          if (Math.abs(point.x) < 0.97 && Math.abs(point.y) < 0.94) count++
        }
      })
      return count > 3
    }
    window.checkGrips = () => {
      let count = 0
      if (Math.abs(camera.aspect - innerWidth / innerHeight) > 1e-6) throw Error('Stale projection')
      for (const body of ['Harbor', 'Flint']) {
        view.setWardrobe({ rig: body, gloves: 'Apex' })
        const left = (body === 'Harbor' ? assets.hands : assets.guestHands).getObjectByName('Left')
        for (const name of [...kit.looks, 'Cove', 'Tempest', 'Deagle']) {
          const check = (ok, reason) => {
            if (!ok) throw Error([body, name, innerWidth, reason].join(' '))
          }
          view.setSeat(1)
          view.select(name === 'Cove' ? 'Delta' : name)
          view.setSidearm(name === 'Cove', -1000)
          view.cancelGesture()
          const gun = assets.props.getObjectByName(name)
          const mag = gun.getObjectByName(name === 'Spas' ? 'Spas_Shell' : name + '_Mag')
          const duration = reloadTicks(duelDefaults, name)
          const tail = isSniper(name) ? finishFraction(duelDefaults, duration) : 0
          function frame(t, ammo = 7, kick = 0) {
            now += 17
            player.ammo = ammo
            player.reloadProgress = t
            player.reloadTail = tail
            view.draw(now, kick, 0, t, tail, 0, 1, player)
            rig.updateMatrixWorld(true)
            check(gun.visible && left.visible, 'wrong item or hand')
          }
          frame(1, 7, 1)
          const shot = rig.matrix.clone(),
            hold = left.matrix.clone()
          frame(1)
          if (name === 'Spas') {
            for (let i = 22; i <= 50; i += 2) {
              frame(i / 100, 6)
              check(mag.visible, 'shell missing')
              const d = Math.min(
                ...fingers(left, mag)
                  .flat()
                  .map((p) => Math.max(-0.273 - p.z, p.z - 0.391, Math.hypot(p.x, p.y) - 0.112)),
              )
              check(Math.abs(d) < 0.03, 'shell contact at ' + i)
            }
            frame(0.999, 6)
            const next = left.matrix.clone()
            frame(0, 7)
            check(left.matrix.equals(next), 'jump between shells')
            for (const t of [0.51, 0.58, 0.7, 0.8, 0.9, 0.999]) {
              frame(t)
              check(left.position.y > -1.13, 'reached for extra shell')
            }
          } else {
            let grip
            for (const i of [30, 35, 41, 46, 50, 56, 62, 68, 42]) {
              frame((i / 100) * (1 - tail))
              if (!grip) {
                check(wraps(left, mag), 'missing palm, thumb or finger contact')
                grip = matrix.copy(mag.matrixWorld).invert().multiply(left.matrixWorld).clone()
              }
              matrix.copy(mag.matrixWorld).invert().multiply(left.matrixWorld)
              check(
                matrix.elements.every((x, j) => Math.abs(x - grip.elements[j]) < 1e-6),
                'hand drift at ' + i,
              )
              if (i === 35 || i === 62) check(inFrame(mag), 'cropped reload')
            }
            if (name === 'Ember') {
              const spent = gun.getObjectByName('Ember_Spent')
              frame(0.36)
              check(spent.visible && inFrame(spent) && inFrame(mag), 'strike hidden')
              check(!spent.position.lengthSq() && noseContact(mag, spent), 'missed knock-out')
              const strike = mag.matrix.clone()
              frame(0.5)
              check(spent.position.y < -1 && spent.rotation.x > 0.75, 'old magazine did not tumble')
              const clone = kit.arrangeRival({ rival: assets.cloneMember(1), props: assets.props })
              check(!clone.getObjectByName('Ember_Spent'), 'clone inherited loose magazine')
              frame(0.36)
              check(strike.equals(mag.matrix) && !spent.position.lengthSq(), 'nonrepeatable strike')
              frame(0.8)
              check(!spent.visible && mag.position.length() < 1e-6, 'magazine did not seat')
            }
            if (name === 'Swift') {
              const copy = kit
                .arrangeRival({ rival: assets.cloneMember(1), props: assets.props })
                .getObjectByName('Swift_Mag')
              check(
                !copy.position.lengthSq() && copy.quaternion.w === 1 && mag.quaternion.w < 1,
                'clone inherited moving magazine',
              )
            }
            if (name !== 'Deagle') {
              frame(Math.round(duration * (name === 'Cove' ? 0.55 : 0.46)) / duration)
              check(inFrame(mag), 'missing magazine at preview beat')
            }
          }
          frame(0.45)
          frame(1, 7, 1)
          check(shot.equals(rig.matrix) && hold.equals(left.matrix), 'stale firing pose')
          check(
            name === 'Spas' ? !mag.visible : !mag.position.lengthSq() && mag.quaternion.w === 1,
            'detached part',
          )
          count++
        }
      }
      return count
    }
  })
  let total = 0
  for (const [width, height] of [
    [1366, 768],
    [321, 879],
    [390, 844],
    [1560, 575],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
    )
    total += await page.evaluate(() => window.checkGrips())
  }
  assert.equal(total, 80)
  console.log(
    total +
      ' reloads across both rigs, magazine contacts, shell continuity, framing and firing passed',
  )
} finally {
  await done()
}
