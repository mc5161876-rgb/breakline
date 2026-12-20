import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import * as T from 'three'
import { load } from './kit-model.js'
import { spawn } from '../public/arena.js'
import { dances } from '../public/dance-library.js'
import { followDancer, visibleToDancer } from '../public/emote-camera.js'
import { griddy, griddyBeat, griddyDistance } from '../public/emotes.js'
import { stridePose } from '../public/gait.js'
import { headCenter, torsoPose } from '../public/pose.js'
import { rigLeg } from '../public/stride.js'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './three.js' ? 'three' : specifier, context)
  },
})
const { griddyArms } = await import('../public/griddy.js')
hooks.deregister()

// Measure the bottom of each actual boot as it rocks from heel to toe.
function soles(body, feet, suit) {
  const points = [[], []]
  const pos = body.getObjectByName(suit).geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.08) continue
    const side = Number(pos.getX(i) > 0)
    points[side].push(feet[side].worldToLocal(new T.Vector3().fromBufferAttribute(pos, i)))
  }
  return (side) => {
    const m = feet[side].matrixWorld.elements
    let height = Infinity
    for (const v of points[side])
      height = Math.min(height, m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13])
    return height
  }
}

for (const [file, suit] of [
  ['rival', 'Harbor'],
  ['flint', 'Flint'],
]) {
  test(
    suit + ' travels heel first with stable joints, planted soles and visible eye circles',
    async () => {
      const body = await load(file)
      const get = (name) => body.getObjectByName(name)
      body.updateMatrixWorld()
      const torso = get('Torso'),
        pelvis = get('Pelvis')
      const legs = [-1, 1].map((side) => rigLeg(T, body, side))
      const pads = [new T.Object3D(), new T.Object3D()]
      const arms = griddyArms(body)
      const feet = ['Left', 'Right'].map((side) => get(side + 'Foot'))
      const height = soles(body, feet, suit)
      const p = { ...spawn(0), yaw: 0.22, hp: 100, emote: griddy.id }
      let previous, lock
      const strikes = new Set()
      // Quarter ticks catch elbow flips and sole movement between rendered frames.
      for (let tick = 0; tick <= griddy.ticks + 24; tick += 0.25) {
        p.emoteTick = tick
        p.z = -Math.cos(p.yaw) * griddyDistance(tick, true)
        p.x = -Math.sin(p.yaw) * griddyDistance(tick, true)
        body.position.set(p.x, 0, p.z)
        body.rotation.y = p.yaw
        const { hip, dip, dance, lean, twist, roll } = torsoPose(p)
        pelvis.position.set(hip, -dip, 0)
        torso.rotation.set(lean, twist, roll, 'YXZ')
        const gait = { ...stridePose(p, 0), dance, hip, dip, amount: 0, pivot: 0, tuck: 0 }
        legs.forEach((leg, i) => leg(gait, pads[i], p, (tick * 1000) / 60))
        for (const part of ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'])
          get(part).quaternion.identity()
        arms(dance)
        body.updateMatrixWorld(true)
        const gloves = [get('Left emote glove'), get('Right emote glove')]
        const head = torso.localToWorld(new T.Vector3(0.026, 0.749, -0.1))
        const center = headCenter(p)
        assert(head.distanceTo(new T.Vector3(center.x, center.y, center.z)) < 0.00001)
        if (tick === 70) {
          assert(!get('Gloves').visible)
          for (const hand of gloves) {
            assert(hand.visible && hand.morphTargetInfluences[0] > 0.98)
            const ring = hand.localToWorld(new T.Vector3(-62, 100, 0))
            const offset = torso.worldToLocal(ring)
            assert(
              Math.abs(offset.x - 0.026) < 0.07 &&
                Math.abs(offset.y - 0.749) < 0.04 &&
                offset.z < -0.23,
            )
          }
        }
        const joints = [...get('Gloves').skeleton.bones, ...gloves]
        const current = joints.map((j) => ({
          pos: j.getWorldPosition(new T.Vector3()),
          q: j.getWorldQuaternion(new T.Quaternion()),
        }))
        if (previous)
          current.forEach(({ pos, q }, i) => {
            assert(pos.distanceTo(previous[i].pos) < 0.04, joints[i].name + ' position at ' + tick)
            assert(q.angleTo(previous[i].q) < 0.3, joints[i].name + ' rotation at ' + tick)
          })
        previous = current
        const beat = griddyBeat(tick)
        const count = Math.floor(beat)
        const phase = beat - count
        const side = Number(count % 2 === 0)
        const floor = [height(0), height(1)]
        assert(Math.min(...floor) > -0.002, 'boot below floor at ' + tick)
        if (count >= 0 && phase < 0.045) {
          assert(Math.abs(floor[side]) < 0.002, 'floating heel at ' + tick)
          strikes.add(count)
        }
        if (beat > 0 && phase > 0.31 && phase < 0.6) {
          const point = feet[side].getWorldPosition(new T.Vector3())
          lock ??= point
          assert(point.distanceTo(lock) < 0.00001, 'sliding at ' + tick)
        } else lock = null
      }
      assert.equal(strikes.size, 18)
      arms(null)
      assert(get('Gloves').visible)
      assert(!get('Left emote glove').visible && !get('Right emote glove').visible)
    },
  )
  test(
    suit + ' keeps feet above ground and the head volume aligned through every routine',
    async () => {
      const body = await load(file)
      const get = (name) => body.getObjectByName(name)
      body.updateMatrixWorld()
      const torso = get('Torso'),
        pelvis = get('Pelvis')
      const legs = [-1, 1].map((side) => rigLeg(T, body, side))
      const pads = legs.map(() => new T.Object3D())
      const height = soles(
        body,
        ['Left', 'Right'].map((side) => get(side + 'Foot')),
        suit,
      )
      const arms = griddyArms(body)
      const upper = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'].map(get)
      const head = new T.Vector3(),
        point = new T.Vector3(),
        scale = new T.Vector3()
      const axis = new T.Vector3(1, 0, 0),
        counter = new T.Quaternion(),
        rotation = new T.Quaternion()
      const bones = get('Gloves').skeleton.bones
      const prev = Array.from({ length: bones.length + 2 }, () => ({
        pos: new T.Vector3(),
        q: new T.Quaternion(),
      }))
      for (const d of dances) {
        const p = { ...spawn(0), x: 0, y: 0, z: 0, yaw: 0.35, hp: 100, emote: d.id }
        // Probe the fractional ticks used by the renderer, including the two
        // hand contacts, the inverted torso and the landing.
        let minWrist = Infinity
        for (let tick = 0; tick < d.ticks + 15; tick += 0.5) {
          p.emoteTick = tick
          const { hip, dip, dance, lean, twist, roll } = torsoPose(p)
          if (tick >= 12) assert.equal(dance.weight, 1, d.name)
          body.rotation.y = p.yaw + dance.spin
          const pitch = dance.rootPitch ?? 0
          pelvis.rotation.x = pitch
          pelvis.position.set(
            hip,
            -dip + 0.916 * (1 - Math.cos(pitch)),
            -(dance.forward ?? 0) - 0.916 * Math.sin(pitch),
          )
          torso.rotation.set(lean, twist, roll, 'YXZ')
          torso.quaternion.premultiply(counter.setFromAxisAngle(axis, -pitch))
          const gait = { ...stridePose(p, 0), dance, hip, dip, amount: 0, pivot: 0, tuck: 0 }
          legs.forEach((leg, i) => leg(gait, pads[i], p, (tick * 1000) / 60))
          for (const joint of upper) joint.quaternion.identity()
          arms(dance)
          body.updateMatrixWorld(true)
          const center = headCenter(p)
          torso.localToWorld(head.set(0.026, 0.749, -0.1))
          assert(
            head.distanceTo(point.set(center.x, center.y, center.z)) < 1e-5,
            d.name + ' head ' + tick,
          )
          if (tick % 2 === 0)
            assert(Math.min(height(0), height(1)) > -0.002, d.name + ' boots ' + tick)
          const joints = [...bones, get('Left emote glove'), get('Right emote glove')]
          for (const [i, n] of joints.entries()) {
            n.matrixWorld.decompose(point, rotation, scale)
            if (
              tick > 0 &&
              !(rotation.angleTo(prev[i].q) < 0.75 && point.distanceTo(prev[i].pos) < 0.18)
            )
              assert.fail(d.name + ' discontinuity in ' + n.name + ' at ' + tick)
            prev[i].pos.copy(point)
            prev[i].q.copy(rotation)
            if (i >= bones.length) minWrist = Math.min(minWrist, point.y)
          }
        }
        if (d.special === 'handstand') assert(Math.abs(minWrist - 0.05) < 0.002)
      }
    },
  )
}

test('chase view stays in front of cover and hides players behind it or behind the dancer', () => {
  const p = { ...spawn(0), x: 0, z: 5 }
  const front = { ...p, z: 4 }
  const behind = { ...p, z: 6 }
  const hidden = { ...p, z: -3 }
  assert.deepEqual(visibleToDancer(p, [front, behind, hidden]), [front])
  assert.equal(visibleToDancer(p, hidden), null)
  const camera = new T.PerspectiveCamera(65, 16 / 9)
  p.yaw = Math.PI
  p.z = 3.3
  assert(followDancer(camera, p, null, false))
  assert(camera.position.z > 1.5 && camera.position.z < p.z)
  assert(followDancer(camera, p, null, true))
  assert(Math.abs(camera.position.x) < 1e-6)
  p.z = 2
  assert.equal(followDancer(camera, p, null, false), false)
})
