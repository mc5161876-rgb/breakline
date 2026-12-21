// Exercise live cloned equipment and replay seeks, including direction changes
// at the same elapsed time. Both render independently of previous frame order.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720)
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  const checks = await page.evaluate(async () => {
    const T = await import('/three.js')
    const kit = await import('/loadout.js')
    const { tempestAction } = await import('/tempest.js')
    const { strikeTick, swingTicks, reloadTicks, duelDefaults, finishFraction } =
      await import('/duel.js')
    const { blades, pairedBlade } = await import('/blade-catalog.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const view = scene.view,
      impact = strikeTick / swingTicks,
      ms = (swingTicks * 1000) / 60
    let count = 0
    function check(ok, message) {
      if (!ok) throw Error(message)
      count++
    }
    const world = new T.Scene(),
      update = kit.actor(world, assets, 3)
    const player = {
      x: 0,
      y: 0,
      z: 0,
      hp: 100,
      on: true,
      yaw: 0,
      pitch: 0,
      vx: 0,
      vz: 0,
      gait: 0,
      knife: true,
      karambit: true,
      appearance: { ring: 'Undertow' },
    }
    let at = 700
    // Remote snapshots and reverse seeks move the same mechanism only on an empty reload.
    for (const style of [...kit.looks, 'Tempest', 'Deagle', 'Cove']) {
      const suffix =
        {
          Spas: 'Pump',
          Belt: 'Slide',
          Lever: 'Slide',
          Tempest: 'Port',
          Ridge: 'Slide',
          Quarry: 'Slide',
          Cove: 'Slide',
          Deagle: 'Slide',
        }[style] ?? 'Handle'
      for (const empty of [true, false]) {
        const total = reloadTicks(duelDefaults, style, empty)
        const ammo = style === 'Spas' ? 7 : empty ? 0 : 2
        let peak = 0
        for (let step = 99; step >= 0; step--) {
          update(
            {
              ...player,
              seat: 0,
              knife: false,
              sidearm: style === 'Cove',
              appearance: { style },
              ammo,
              handgunAmmo: ammo,
              reloadStartAmmo: empty ? 0 : ammo,
              reloadTotal: total,
              reloadProgress: step / 100,
              reloadTail: finishFraction(duelDefaults, total),
              cycleProgress: 1,
            },
            (at += 16),
          )
          const gun = world.getObjectByName(style)
          const part = gun.getObjectByName(style + '_' + suffix)
          peak = Math.max(peak, part.position.z)
        }
        check(peak > 0.1 === (empty && style !== 'Lever'), style + ' world action ' + peak)
      }
    }
    // A seek can jump straight to a backhand hit without the first swing.
    for (const seat of [0, 1, 0]) {
      player.seat = seat
      player.knife = true
      player.appearance.ring = 'Undertow'
      // Both blades remain in their palms, including the second hand
      // after a replay seek. Compare wrist-local transforms throughout.
      player.swingProgress = 1
      player.swingReverse = false
      update(player, (at += 64))
      const held = ['Undertow', 'Undertow left'].map((name) => {
        const mesh = world.getObjectByName(name)
        return { mesh, p: mesh.position.clone(), q: mesh.quaternion.clone() }
      })
      for (const backhand of [true, false]) {
        player.swingReverse = backhand
        const edge = held[Number(backhand)].mesh
        const first = new T.Vector3()
        for (let j = 0; j <= swingTicks; j++) {
          player.swingProgress = j / swingTicks
          update(player, (at += 16.667))
          const point = edge.localToWorld(new T.Vector3(0, -0.195, 2.81))
          if (j === 0) first.copy(point)
          if (j === strikeTick)
            check(point.distanceTo(first) > 0.16, 'Remote blade did not travel during a held cut')
          for (const { mesh, p, q } of held)
            check(
              mesh.position.distanceToSquared(p) < 1e-9 && mesh.quaternion.angleTo(q) < 1e-5,
              mesh.name + ' escaped the remote wrist',
            )
        }
      }
      const tether = world.getObjectByName('Undertow tether')
      check(
        tether.visible && tether.instanceMatrix.array.every(Number.isFinite),
        'Invalid remote links',
      )
      // Both released grips and every link must follow the falling
      // actor through a death, under replay seeks and on respawn.
      const endLink = new T.Matrix4(),
        linkPoint = new T.Vector3(),
        anchor = new T.Vector3()
      const releasePositions = new Map()
      for (const time of [0, 0.037, 0.1, 0.21, 0.32, 0.47, 0.61, 0.78, 1, 1.23, 0.21, 0.51, 0.89]) {
        player.hp = 0
        player.death = { side: seat ? 1 : -1, head: true, dx: 0.7, dz: 0.71, floor: 0, time }
        update(player, (at += 16))
        world.updateMatrixWorld(true)
        for (const [i, { mesh }] of held.entries()) {
          tether.getMatrixAt(i ? tether.count - 1 : 0, endLink)
          linkPoint.setFromMatrixPosition(endLink).applyMatrix4(tether.matrixWorld)
          anchor.set(0, 0, -0.299).applyMatrix4(mesh.matrixWorld)
          if (time === 0.21) {
            const key = releasePositions.get(i)
            if (key)
              check(
                anchor.distanceTo(key) < 0.001,
                mesh.name + ' dropped from a different pose after a replay seek',
              )
            else releasePositions.set(i, anchor.clone())
          }
          const distance = anchor.distanceTo(linkPoint)
          check(
            distance < 0.024,
            'Death separated links from ' + mesh.name + ' at ' + time + ' by ' + distance,
          )
        }
        if (time >= 0.47) {
          let floor = Infinity
          for (let j = 0; j < tether.count; j++) {
            tether.getMatrixAt(j, endLink)
            linkPoint.setFromMatrixPosition(endLink).applyMatrix4(tether.matrixWorld)
            floor = Math.min(floor, linkPoint.y)
          }
          check(floor > 0.004, 'Chain sank through the floor at ' + time)
        }
      }
      player.hp = 100
      delete player.death
      update(player, (at += 60))
      check(
        tether.visible && held[1].mesh.parent.parent.name === 'LeftForeArm',
        'Left knife did not return to its wrist',
      )
      player.appearance.ring = 'Shear'
      update(player, (at += 60))
      const grip = world.getObjectByName('Shear left grip')
      check(grip.visible && !tether.visible, 'Remote pair inherited a chain')
      player.knife = false
      player.appearance.style = 'Tempest'
      player.ammo = 7
      update(player, (at += 60))
      check(
        !grip.visible && world.getObjectByName('Tempest').visible,
        'Inactive remote grips leaked',
      )
    }
    const remote = world.getObjectByName('Tempest')
    const port = (gun) => gun.getObjectByName('Tempest_Port').position
    const starboard = (gun) => gun.getObjectByName('Tempest_Starboard').position
    const cell = (gun) => gun.getObjectByName('Tempest_Mag').position
    const display = (gun) => gun.getObjectByName('Tempest_Charge').material.uniforms
    view.setSeat(1)
    view.select('Tempest', true)
    view.setKnife(false, at)
    at += 700
    view.draw(at, 0.78, 0, 1, 0, 0, 1, { ammo: 22, shot: 2 })
    const front = assets.props.getObjectByName('Tempest')
    check(!view.status().suppressed && view.status().style === 'Tempest', 'Bot carbine selection')
    check(
      display(remote).cells.value === 7 && display(front).cells.value === 22,
      'Shared counter state',
    )
    check(port(front).z > starboard(front).z, 'First rail never recoils')
    view.draw((at += 100), 0.76, 0, 1, 0, 0, 1, { ammo: 21, shot: 3 })
    check(port(front).z < starboard(front).z, 'Second rail never recoils')
    view.inspect((at += 80))
    view.draw((at += 530), 0, 0, 1, 0)
    check(port(front).x < -0.05 && starboard(front).x > 0.05, 'Inspection did not open the rails')
    tempestAction(front, at, 0, 0.42, 0, 4)
    check(cell(front).y < -0.9 && display(front).cells.value === 0, 'Removed cell still present')
    tempestAction(front, at, 0, 0.84, 0, 4)
    check(display(front).cells.value === 24, 'Replacement cell is empty')
    tempestAction(front, at, 0, 1, 24, 4)
    check(
      cell(front).length() < 0.001 && port(front).length() < 0.001,
      'Charge cycle failed to reset',
    )
    for (const { id, curved } of blades) {
      at += 6000
      view.setBlades(id, id, at - 700)
      view.setKnife(true, at - 650, curved)
      view.draw(at, 0, 0, 1, 0)
      const item = assets.props.getObjectByName(id)
      const rig = assets.props.parent
      function sample(time) {
        view.draw(time, 0, 0, 1, 0)
        item.updateWorldMatrix(true, true)
        return item.matrixWorld.clone()
      }
      view.swing(at)
      view.swing(at + ms)
      check(view.swingReverse, id + ' missing backhand')
      const expected = sample(at + ms * 1.138)
      view.seekSwing(at, false)
      sample(at + 0.88 * ms)
      view.seekSwing(at + ms, true, at)
      const actual = sample(at + ms * 1.138)
      check(
        expected.elements.every((n, i) => Math.abs(n - actual.elements[i]) < 1e-6),
        id + ' seek changed the pose',
      )
      if (id === 'Undertow') {
        const held = [item, rig.getObjectByName('Paired arm').getObjectByName('Undertow')].map(
          (mesh) => ({ mesh, p: mesh.position.clone(), q: mesh.quaternion.clone() }),
        )
        // A click in the middle of a chain orbit collects the airborne
        // blade while the opposite hand stays wrapped around its own grip.
        view.cancelGesture()
        view.inspect(at - 2104)
        sample(at)
        const fist = rig.getObjectByName('Paired arm').getObjectByName('Left fist')
        const fingers = fist.children.filter((m) => m.morphTargetDictionary?.Open != null)
        check(
          fingers.length &&
            fingers.every((m) => !m.morphTargetInfluences[m.morphTargetDictionary.Open]),
          'The supporting hand opened during a chain toss',
        )
        const previous = held[1].mesh.quaternion.clone()
        const chain = rig.getObjectByName('Undertow tether')
        const end = new T.Vector3(),
          ring = new T.Vector3(),
          matrix = new T.Matrix4()
        view.swing(at)
        for (let k = 0; k <= 48; k++) {
          sample(at + (k * 1000) / 120)
          rig.updateWorldMatrix(true, true)
          check(previous.angleTo(held[1].mesh.quaternion) < 0.34, 'Support blade snapped to guard')
          previous.copy(held[1].mesh.quaternion)
          for (const [i, grip] of held.entries()) {
            chain.getMatrixAt(i ? chain.count - 1 : 0, matrix)
            end.setFromMatrixPosition(matrix).applyMatrix4(chain.matrixWorld)
            ring.set(0, 0, -0.299).applyMatrix4(grip.mesh.matrixWorld)
            check(end.distanceTo(ring) < 0.108, 'Chain endpoint disconnected during a catch')
            if (k >= 21)
              check(
                grip.mesh.position.distanceToSquared(grip.p) < 1e-9 &&
                  grip.mesh.quaternion.angleTo(grip.q) < 1e-5,
                'Missed the catch before a cut',
              )
          }
        }
        for (const reverse of [false, true]) {
          view.seekSwing(at, reverse, at - ms)
          for (let j = 0; j <= 2 * swingTicks; j++) {
            sample(at + (j * ms) / (2 * swingTicks))
            for (const { mesh, p, q } of held)
              check(
                mesh.position.distanceToSquared(p) < 1e-9 && mesh.quaternion.angleTo(q) < 1e-5,
                'Left click released an Undertow handle at ' + j,
              )
          }
        }
      }
      const glint = rig.getObjectByName('Edge glint')
      view.seekSwing(at, false)
      sample(at + ms * 0.265)
      check(
        glint.visible && glint.geometry.attributes.position.array.every(Number.isFinite),
        id + ' missing edge reflection',
      )
      sample(at + ms * 1.65)
      check(!glint.visible, id + ' reflection visible after recovery')
      // Separated clicks still alternate the two weapons. A holster
      // resets the leading hand, a failed repeat leaves it untouched.
      view.setKnife(true, at + 1900, curved)
      const first = at + 2600
      view.swing(first)
      check(!view.swingReverse, id + ' first cut must be a forehand')
      check(!view.swing(first + 45) && !view.swingReverse, id + ' repeat changed the hand')
      for (let j = 1; j <= 2; j++) {
        const when = first + j * 4400
        view.swing(when)
        check(view.swingReverse === (pairedBlade(id) && j === 1), id + ' delayed handedness')
        if (!pairedBlade(id)) continue
        const guard = view.swingReverse
          ? item
          : rig.getObjectByName(id === 'Shear' ? 'Shear arm' : 'Paired arm')
        const side = view.swingReverse ? 1 : -1
        for (const u of [0.265, impact, 0.65]) {
          sample(when + u * ms)
          const pos = guard.getWorldPosition(new T.Vector3())
          check(pos.x * side > 0.09, id + ' guarding hand swept across the centre')
          const cuts = [],
            stars = []
          rig.traverseVisible((m) => {
            if (m.name === 'Cut reflection') cuts.push(m)
            if (m.name === 'Edge glint') stars.push(m)
          })
          if (u === impact) check(cuts.length === 1, id + ' expected just one active trail')
          else check(stars.length === 1, id + ' expected just one active glint')
        }
      }
      if (pairedBlade(id)) {
        const arm = rig.getObjectByName(id === 'Undertow' ? 'Paired arm' : 'Shear arm')
        const tether = id === 'Undertow' ? rig.getObjectByName('Undertow tether') : null
        const holster = first + 9100
        sample(holster)
        view.setSidearm(true, holster)
        for (const delay of [0, 16, 32, 50, 78, 85, 86, 107, 255]) {
          sample(holster + delay)
          const outgoing = delay < 86
          check(
            item.visible === outgoing && arm.parent.visible === outgoing,
            id + ' offhand disappeared during holster ' + delay,
          )
          if (tether) check(tether.visible === outgoing, 'Unequipped tether at ' + delay)
        }
      }
      at += 11900
    }
    return count
  })
  assert(checks >= 65)
  console.log(checks, 'weapon motion and replay checks passed')
} finally {
  await done()
}
