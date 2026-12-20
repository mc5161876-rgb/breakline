// Sample actual surfaces on both exported hand rigs and the two actor
// skeletons. The camera can hide a backward wrist or a bent-through elbow.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const p = await tab(1280, 720)
  await p.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  const sample = async () => {
    const T = await import('/three.js')
    const kit = await import('/loadout.js')
    const { bindGeometry } = await import('/blade-arm.js')
    const { blades, pairedBlade } = await import('/blade-catalog.js')
    const { strikeTick, swingTicks } = await import('/duel.js')
    const { makeScene, loadCenter } = await import('/scene.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const world = new T.Scene(),
      draw = kit.actor(world, assets, 7)
    const { view } = scene
    const v = (...args) => new T.Vector3(...args)
    const palm = v(0.136, -0.122, 1).normalize()
    const cuffOrigin = v(0.407, -0.11, 0.704)
    const bindAxis = v(1.093, -1.31, 2.246).normalize()
    const cuffs = new WeakMap()
    function cuff(hand) {
      if (cuffs.has(hand)) return cuffs.get(hand)
      // A ring of the ribbed wristband in hands.py. Three points
      // determine its normal independently of the active IK solver.
      for (const part of hand.children) {
        const ring = []
        const pos = bindGeometry(part).attributes.position
        const delta = v()
        for (let i = 0; i < pos.count; i++) {
          delta.fromBufferAttribute(pos, i).sub(cuffOrigin)
          if (Math.abs(delta.dot(bindAxis) - 0.344) < 0.0001) ring.push(i)
        }
        if (ring.length < 12) continue
        const x = v(),
          y = v(),
          z = v(),
          normal = v()
        function read(source) {
          x.fromBufferAttribute(source, ring[0])
          y.fromBufferAttribute(source, ring[Math.floor(ring.length / 3)])
          z.fromBufferAttribute(source, ring[Math.floor((2 * ring.length) / 3)])
          return normal.crossVectors(y.sub(x), z.sub(x)).normalize()
        }
        const sign = read(pos).dot(bindAxis)
        if (Math.abs(sign) < 0.99) continue
        const measure = () =>
          read(part.geometry.attributes.position).multiplyScalar(sign).angleTo(palm)
        cuffs.set(hand, measure)
        return measure
      }
      throw Error('Missing cuff cross-section on ' + hand.name)
    }
    function outerPoint(item, curved) {
      let end = 0,
        mesh,
        point = v()
      const direction = curved ? 1 : -1
      item.traverseVisible((m) => {
        if (!m.isMesh) return
        const pos = m.geometry.attributes.position
        for (let i = 0; i < pos.count; i++)
          if (direction * pos.getZ(i) > end) {
            mesh = m
            point.fromBufferAttribute(pos, i)
            end = direction * point.z
          }
      })
      if (!mesh) throw Error('Missing edge on ' + item.name)
      return (out) => mesh.localToWorld(out.copy(point))
    }
    const projection = v()
    let now = 13000,
      count = 0,
      worst = 0,
      nearest = 1
    const period = (swingTicks * 1000) / 60
    for (const seat of [0, 1]) {
      view.setSeat(seat)
      for (const { id, curved } of blades) {
        const player = {
          seat,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          pitch: -0.16,
          gait: 1.7,
          vx: 2,
          vz: -5,
          hp: 100,
          on: true,
          knife: true,
          karambit: curved,
          appearance: { ring: id, blade: id },
        }
        now += 5000
        const rifle = { ...player, knife: false, appearance: { style: 'Delta' } }
        draw(rifle, now - 200)
        const skin = world.getObjectByName(seat ? 'Flint' : 'Harbor').skeleton.bones
        const sleeves = ['RightForeArm', 'LeftForeArm'].map((name) => {
          const bone = world.getObjectByName(name)
          const slot = skin.indexOf(bone)
          if (slot < 0) throw Error('Lost original sleeve after switching to the rifle')
          return { bone, slot }
        })
        view.setBlades(id, id, now - 1600)
        view.setKnife(true, now - 1500, curved)
        view.draw(now - 500, 0, 0, 1, 0)
        const fore = assets.props.parent
        const gloves = []
        fore.traverseVisible((o) => {
          if (o.name === 'Right' || o.name === 'Left fist') gloves.push(o)
        })
        const wrists = gloves.map(cuff)
        if (wrists.length !== (pairedBlade(id) ? 2 : 1)) throw Error(id + ' lost a visible grip')
        for (const reverse of [false, true]) {
          player.swingReverse = reverse
          player.swingProgress = 0
          draw(player, now)
          const left = reverse && pairedBlade(id)
          const torso = world.getObjectByName('Torso')
          const elbow = world.getObjectByName(left ? 'LeftForeArm' : 'RightForeArm')
          const held = world.getObjectByName(left ? id + ' left' : id)
          const tip = outerPoint(held, curved)
          const rotation = new T.Quaternion(),
            previous = new T.Quaternion()
          if (!view.swing(now)) throw Error('Ready strike was rejected')
          const frames = reverse ? Math.ceil(3.08 * swingTicks) : 2 * swingTicks
          for (let j = 0; j < frames; j++) {
            const ms = now + (j * 1000) / 120
            view.draw(ms, 0, 0, 1, 0)
            for (const angle of wrists) {
              const bend = angle()
              if (!(bend < 1.31))
                throw Error(id + ' wrist folded ' + JSON.stringify({ seat, reverse, j, bend }))
              worst = Math.max(worst, bend)
            }
            player.swingProgress = Math.min(1, j / (2 * swingTicks))
            draw(player, ms)
            const arm = torso.worldToLocal(elbow.getWorldPosition(projection))
            if (Math.hypot(arm.x, arm.z) < 0.216)
              throw Error(id + ' elbow entered the vest at ' + j)
            // At an evenly weighted elbow, |w| of the relative rotation
            // bounds how much radius survives linear blend skinning. The
            // old half-turn collapsed the sleeve even with a stable grip.
            for (const { slot } of sleeves) {
              if (!(Math.abs(skin[slot].quaternion.w) > 0.4))
                throw Error(id + ' pinched a sleeve ' + JSON.stringify({ seat, reverse, j }))
            }
            const blade = torso.worldToLocal(tip(projection))
            // At 120 Hz this frame is halfway to the 60 Hz contact tick.
            if (pairedBlade(id) && j === strikeTick) {
              const palm = torso.worldToLocal(held.localToWorld(v(0, 0, 0.77)))
              if (blade.y - palm.y < 0.065) throw Error(id + ' wound up point-down')
            }
            const clearance = Math.hypot(blade.x, blade.z)
            if (blade.y > -0.26 && blade.y < 0.77) {
              if (!(clearance > 0.204))
                throw Error(
                  id + ' tip entered the torso ' + JSON.stringify({ seat, reverse, j, blade }),
                )
              nearest = Math.min(nearest, clearance)
            }
            elbow.getWorldQuaternion(rotation)
            if (j && rotation.angleTo(previous) > 0.34) throw Error(id + ' forearm flip at ' + j)
            previous.copy(rotation)
            count++
          }
          now += period
        }
        if (pairedBlade(id)) {
          // A grip can stay attached but look empty if the entire cutting
          // edge turns behind the glove. Trace from the viewmodel camera
          // through the windup and recovery against the deformed sleeves.
          const arm = fore.getObjectByName(id === 'Shear' ? 'Shear arm' : 'Paired arm')
          const groups = [fore, arm]
          const surfaces = gloves.flatMap((glove) => glove.children)
          const ray = new T.Raycaster()
          for (const left of [false, true]) {
            const hand = left ? arm : assets.props
            const tip = outerPoint(
              hand.getObjectByName(left && id === 'Shear' ? 'Shear hook' : id),
              true,
            )
            view.seekSwing(now, left, now - period)
            for (const frame of [13, 14, 15, 16, 65, 66, 67, 69, 70, 71]) {
              view.draw(now + (frame * 1000) / 120, 0, 0, 1, 0)
              fore.updateWorldMatrix(true, true)
              const point = tip(projection)
              ray.ray.direction.copy(point).normalize()
              ray.far = point.length()
              for (const mesh of surfaces) mesh.geometry.computeBoundingSphere()
              if (ray.intersectObjects(surfaces, false).length)
                throw Error(
                  id + ' edge vanished behind an arm ' + JSON.stringify({ seat, left, frame }),
                )
            }
            if (seat || innerWidth < innerHeight) continue
            // Interrupt a wrist turn with either hand. Changing quaternion
            // hemispheres mid-blend used to snap the palm 82° in one frame.
            for (const delay of [663, 693, 1197, 2104]) {
              view.cancelGesture()
              if (left) view.swing(now - delay - 1600)
              if (!view.inspect(now - delay) || !view.swing(now) || view.swingReverse !== left)
                throw Error(id + ' interrupted attack rejected')
              const previous = groups.map(() => new T.Quaternion())
              for (let j = 0; j <= 24; j++) {
                view.draw(now + (j * 1000) / 120, 0, 0, 1, 0)
                for (const [i, group] of groups.entries()) {
                  if (j && previous[i].angleTo(group.quaternion) > 0.44)
                    throw Error(id + ' wrist flipped after ' + delay + ' ms')
                  previous[i].copy(group.quaternion)
                }
              }
            }
          }
        }
        if (id === 'Undertow' && innerWidth > innerHeight) {
          // Both rigs should carry the forward grip in the left palm.
          // The active edge, rather than the fist, crosses at contact.
          const tether = world.getObjectByName('Undertow tether')
          const link = new T.Matrix4()
          const hands = ['Undertow', 'Undertow left'].map((name) => world.getObjectByName(name))
          const arms = ['RightForeArm', 'LeftForeArm'].map((name) => world.getObjectByName(name))
          const wrists = [new T.Line3(), new T.Line3()]
          const previous = Array.from({ length: tether.count }, () => v())
          const point = v(),
            nearest = v()
          for (const crouch of [0, 1])
            for (const active of [0, 1]) {
              const pose = { ...player, crouch, vx: 0, vz: 0, pitch: 0, swingReverse: !!active }
              for (let j = 0; j <= 2 * swingTicks; j++) {
                pose.swingProgress = j / (2 * swingTicks)
                now += 1000 / 120
                draw(pose, now)
                world.updateMatrixWorld(true)
                for (const [i, hand] of hands.entries()) {
                  arms[i].getWorldPosition(wrists[i].start)
                  hand.localToWorld(wrists[i].end.set(0, 0, 0.77))
                }
                const blade = hands[active]
                const axis = blade
                  .localToWorld(v(0, 0.015, 3.988))
                  .sub(wrists[active].end)
                  .normalize()
                if (j === 0 && axis.x < 0.75) throw Error('Undertow grip reversed at rest')
                if (j === strikeTick * 2) {
                  const cut = blade.localToWorld(v(0, -0.195, 2.81))
                  if (Math.abs(cut.x) > 0.05 || axis.z > 0.35 || axis.x * (active ? 1 : -1) < 0.68)
                    throw Error(
                      'Undertow cut missed center ' +
                        JSON.stringify({ seat, crouch, active, cut, axis }),
                    )
                }
                for (let k = 0; k < tether.count; k++) {
                  tether.getMatrixAt(k, link)
                  point.setFromMatrixPosition(link).applyMatrix4(tether.matrixWorld)
                  if (j && point.distanceTo(previous[k]) > 0.1) throw Error('Undertow link jumped')
                  for (const wrist of wrists) {
                    wrist.closestPointToPoint(point, true, nearest)
                    if (nearest.distanceTo(point) < 0.05)
                      throw Error('Undertow link entered the wrist')
                  }
                  previous[k].copy(point)
                }
              }
            }
        }
        if (id !== 'Undertow' && innerWidth > innerHeight) {
          // Match the first-person bevel point, not the prop's origin.
          // Both the regular and returning cut should sweep it through
          // center as damage resolves on the shared strike tick.
          const [y, z] =
            {
              Sabre: [0.26, -5.19],
              Machete: [-0.17, -3.93],
              Crescent: [-1.86, -3.99],
              Shear: [0.026, 3.14],
            }[id] ?? (curved ? [0.31, 2.39] : [-0.06, -2.38])
          for (const crouch of [0, 1])
            for (const reverse of [false, true]) {
              const name = reverse && pairedBlade(id) ? id + ' left' : id
              const blade = world.getObjectByName(name)
              const pose = { ...player, crouch, vx: 0, vz: 0, pitch: 0, swingReverse: reverse }
              for (const offset of [-2, 0, 2]) {
                pose.swingProgress = (strikeTick + offset) / swingTicks
                draw(pose, (now += (period * 2) / swingTicks))
                const x = blade.localToWorld(v(0, y, z)).x * (reverse ? 1 : -1)
                if (!(offset ? x * offset > 0 : Math.abs(x) <= 0.05))
                  throw Error(
                    name + ' missed center ' + JSON.stringify({ seat, crouch, reverse, offset, x }),
                  )
              }
            }
        }
        // Body-space clearance is the same at both camera sizes. Trace
        // the exposed edge against the moving sleeve, knee and boot.
        if (innerWidth > innerHeight && !pairedBlade(id)) {
          // The crouch correction rotates the upper arms but not the
          // vest. Keep the rear elbow outside it on the high backhand.
          const low = {
            ...player,
            crouch: 1,
            vx: 0,
            vz: -2.8,
            pitch: -0.73,
            swingReverse: true,
            swingProgress: 0.276,
          }
          draw(low, (now += period))
          const torso = world.getObjectByName('Torso')
          const elbow = world.getObjectByName('RightForeArm')
          const arm = torso.worldToLocal(elbow.getWorldPosition(projection))
          if (Math.hypot(arm.x, arm.z) < 0.216)
            throw Error(id + ' backhand elbow entered the vest on rig ' + seat)
          const item = world.getObjectByName(id)
          const tip = outerPoint(item, curved)
          const bodies = []
          world.traverseVisible((o) => {
            if (o.isSkinnedMesh) bodies.push(o)
          })
          if (!bodies.length) throw Error('No skinned actor for ' + id)
          const ray = new T.Raycaster()
          ray.near = 0.13 // Skip the grip inside the right glove.
          for (const [crouch, speed, pitch, phases] of [
            [1, 0, -0.12, [0.58, 0.63, 0.68, 0.74, 0.79]],
            [1, 2.8, 0.48, [0.82]],
            [0, 5.6, -0.68, [0.76, 0.79, 0.82]],
          ]) {
            const pose = {
              ...player,
              swingReverse: false,
              gait: Math.PI,
              crouch,
              vx: 0,
              vz: -speed,
              pitch,
            }
            for (const t of phases) {
              pose.swingProgress = t
              draw(pose, (now += period / swingTicks))
              world.updateMatrixWorld(true)
              const edge = tip(projection)
              item.getWorldPosition(ray.ray.origin)
              ray.ray.direction.subVectors(edge, ray.ray.origin)
              ray.far = ray.ray.direction.length()
              ray.ray.direction.normalize()
              if (edge.y < 0.04 || ray.intersectObjects(bodies, false).length)
                throw Error(id + ' clipped player or floor ' + JSON.stringify({ seat, crouch, t }))
            }
          }
        }
        draw(rifle, (now += period))
        for (const { bone, slot } of sleeves)
          if (skin[slot] !== bone) throw Error('Sleeve override leaked after ' + id)
      }
    }
    return { count, nearest, worst: Math.round((worst * 180) / Math.PI) }
  }
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.goto(url)
    const result = await p.evaluate(sample)
    assert(result.count > 4200)
    console.log(
      width + '×' + height,
      result.count,
      'paired camera and remote poses. Maximum wrist bend',
      result.worst,
      'degrees. Minimum tip clearance from torso axis',
      result.nearest.toFixed(3),
      'metres',
    )
  }
} finally {
  await done()
}
