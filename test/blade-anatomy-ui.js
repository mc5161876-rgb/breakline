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
    const { swingTicks } = await import('/duel.js')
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
        view.setBlades(id, id, now - 1600)
        view.setKnife(true, now - 1500, curved)
        view.draw(now - 500, 0, 0, 1, 0)
        const wrists = []
        assets.props.parent.traverseVisible((o) => {
          if (o.name === 'Right' || o.name === 'Left fist') wrists.push(cuff(o))
        })
        if (wrists.length !== (pairedBlade(id) ? 2 : 1)) throw Error(id + ' lost a visible grip')
        for (const reverse of [false, true]) {
          player.swingReverse = reverse
          player.swingProgress = 0
          draw(player, now)
          const left = reverse && pairedBlade(id)
          const torso = world.getObjectByName('Torso')
          const elbow = world.getObjectByName(left ? 'LeftForeArm' : 'RightForeArm')
          const tip = outerPoint(world.getObjectByName(left ? id + ' left' : id), curved)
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
            const blade = torso.worldToLocal(tip(projection))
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
        // Body-space clearance is the same at both camera sizes. Trace
        // the exposed edge against the moving sleeve, knee and boot.
        if (innerWidth > innerHeight && !pairedBlade(id)) {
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
