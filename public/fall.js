import { ease, walkingPlane } from './gait.js'
import { maps } from './maps.js'

// Choose room for the shoulders and boots before committing to a landing.
// Rotate toward the open side if a wall or tall piece of cover is behind us.
function landing(p) {
  const { side, dx, dz, floor } = p.death
  const across = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
  const turn = 0.42 * across + 0.17 * side
  const walls = maps[p.map]?.boxes.filter((b) => b.y + b.h > floor + 0.08 && b.y < floor + 0.42)
  if (!walls) return turn
  for (const angle of [turn, 0, 0.7 * side, -0.7 * side, 1.15 * side, -1.15 * side, 1.55, -1.55]) {
    const yaw = p.yaw + angle
    if (
      [-0.53, 0.45, 0.99].every(
        (step) =>
          !walls.some(
            (b) =>
              Math.abs(p.x + Math.sin(yaw) * step - b.x) < b.w / 2 + 0.22 &&
              Math.abs(p.z + Math.cos(yaw) * step - b.z) < b.d / 2 + 0.22,
          ),
      )
    )
      return angle
  }
  return turn
}

const clamp = (v) => Math.max(0, Math.min(1, v))
const bounce = (t, duration) => {
  const x = clamp(t / duration)
  return x * (1 - x) * 4
}

// The rig has no neck or wrists. Drive the actual pelvis and spine joints
// separately, solve bent knees to sliding heels and release the gun socket.
export function fallRig(T, body, equipment, contacts, seat) {
  const get = (name) => body.getObjectByName(name)
  const root = get('Pelvis')
  const spine = get('Torso')
  // Flint's rucksack supports the shoulders above the hip line.
  const pack = seat === 1
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const Q = () => new T.Quaternion()
  const limbs = ['Left', 'Right'].map((prefix, i) => {
    const thigh = get(prefix + 'UpLeg')
    const shin = get(prefix + 'Leg')
    const boot = get(prefix + 'Foot')
    const arm = get(prefix + 'Arm')
    const wrist = get(prefix + 'ForeArm')
    const sign = i ? 1 : -1
    const glove = V(i ? 0.103 : 0.045, 1.38, i ? -0.39 : -0.65)
      .sub(spine.position)
      .sub(arm.position)
      .sub(wrist.position)
    const a = shin.position.length(),
      b = boot.position.length()
    const upper = shin.position.clone().normalize()
    const lower = boot.position.clone().normalize()
    const elbow = wrist.position.clone().normalize()
    const hand = glove.normalize()
    return (t, side, drop, air) => {
      const near = sign === side
      const release = ease(near ? 0.14 : 0.35, near ? 0.53 : 0.77, t)
      const spread = ease(0.04, 0.55, t)
      const hip = thigh.position.clone().applyQuaternion(root.quaternion).add(root.position)
      const foot = V(
        sign * (0.192 + spread * (near ? 0.19 : 0.07)),
        0.134 -
          0.044 * release +
          air * 0.14 +
          (pack ? 0.03 : 0.004) +
          0.035 * Math.sin(release * Math.PI),
        sign * 0.11 * (1 - release) - (near ? 0.51 : 0.285) * release,
      )
      const toward = foot.sub(hip)
      const length = Math.min(a + b - 0.001, toward.length())
      const along = (a * a - b * b + length * length) / (2 * length)
      toward.normalize()
      const bend = V(sign * (0.12 + 0.55 * release), drop, drop - 1)
      bend
        .addScaledVector(toward, -bend.dot(toward))
        .setLength(Math.sqrt(Math.max(0, a * a - along * along)))
      const knee = bend.addScaledVector(toward, along)
      const top = Q().setFromUnitVectors(upper, knee.clone().normalize())
      const bottom = Q().setFromUnitVectors(
        lower,
        toward.multiplyScalar(length).sub(knee).normalize(),
      )
      const blend = ease(0, 0.21, t)
      thigh.quaternion.slerp(root.quaternion.clone().invert().multiply(top), blend)
      shin.quaternion.slerp(top.invert().multiply(bottom), blend)
      const toes = Q().setFromEuler(
        new T.Euler(1.4 * release, -0.21 * sign, -0.55 * sign * release, 'YXZ'),
      )
      boot.quaternion.slerp(bottom.invert().multiply(toes), blend)

      // The support hand opens first. Let each forearm settle independently.
      const fling = Math.sin(Math.PI * ease(0.08, 0.72, t))
      const target = V(
        sign * (near ? (i ? 0.24 : 0.17) : 0.13),
        (near ? -0.06 : -0.23) + 0.15 * fling,
        i ? 0.094 : 0.32,
      )
      const shoulder = Q().setFromUnitVectors(elbow, target.normalize())
      const forearm = Q().setFromUnitVectors(
        hand,
        V(
          sign * (near ? 0.13 : 0.22),
          near ? 0.23 : -0.25,
          (i ? -0.02 : 0.055) - 0.21 * fling - 0.05 * bounce(t - 0.64, 0.18),
        ).normalize(),
      )
      arm.quaternion.slerp(shoulder, ease(0.04, 0.51, t))
      wrist.quaternion.slerp(shoulder.invert().multiply(forearm), ease(i ? 0.08 : 0, 0.57, t))
    }
  })
  const socket = equipment.parent
  const grip = equipment.position.clone(),
    aim = equipment.quaternion.clone()
  const pad = contacts[0].clone()
  pad.rotation.set(-Math.PI / 2, 0, 0)
  pad.visible = false
  body.add(pad)
  let active = false,
    turn,
    start,
    rotation
  return {
    reset() {
      if (!active) return
      active = false
      pad.visible = false
      body.rotation.x = 0
      root.quaternion.identity()
      root.position.set(0, 0, 0)
      socket.add(equipment)
      equipment.position.copy(grip)
      equipment.quaternion.copy(aim)
    },
    draw(p) {
      const { time, side, floor, head } = p.death
      if (!active) {
        active = true
        turn = landing(p)
        body.attach(equipment)
        start = equipment.position.clone()
        rotation = equipment.quaternion.clone()
      }
      const t = time * (head ? 1.09 : 1)
      const stagger = ease(0, 0.12, t) - ease(0.12, 0.36, t)
      const slide = ease(0.025, 0.57, t)
      const drop = clamp((t - 0.055) / 0.405) ** 1.85
      const hit = bounce(t - 0.46, 0.135)
      const recoil = bounce(t - 0.64, 0.16)
      const air = Math.max(0, p.y - floor + Math.min(2, p.vy ?? 0) * time - 10 * time ** 2)
      body.position.y = floor + air
      body.rotation.set(-Math.atan(walkingPlane(p)?.fall ?? 0) * slide, p.yaw + turn * slide, 0)
      const pitch = 1.55 * ease(0.095, 0.59, t)
      const angle =
        (head ? 0.39 : 0.2) * stagger +
        (pack ? 1.525 : 1.635) * clamp((t - 0.11) / 0.53) ** 1.65 -
        0.14 * recoil
      root.rotation.x = pitch
      const pivot = V(0, 0.89, 0).applyQuaternion(root.quaternion)
      const ready = ease(0, 0.17, t)
      // Retain the low start until the hips roll back to the floor.
      const settle = p.crouch ? drop : ready
      root.position
        .set(
          root.position.x * (1 - ready) + side * 0.075 * slide,
          0.89 + root.position.y * (1 - settle) - (pack ? 0.668 : 0.689) * drop + 0.03 * hit,
          root.position.z * (1 - slide) + 0.31 * slide,
        )
        .sub(pivot)
      spine.quaternion.slerp(
        Q().setFromEuler(
          new T.Euler(
            angle - pitch,
            0.18 * side * stagger,
            -side * (0.11 * stagger + 0.055 * slide),
            'YXZ',
          ),
        ),
        ease(0, 0.1, t),
      )
      for (const pose of limbs) pose(t, side, drop, air)
      for (const foot of contacts) foot.visible = false
      pad.visible = drop > 0.18 && air < 0.03
      pad.scale.set(3.4 * drop, 4 * drop, 1)
      pad.position.set(0, 0.009, 0.37)

      const u = Math.max(0, time - 0.055)
      const ground = Math.sqrt(Math.max(0.01, (start.y - 0.045 + p.y - floor) / 5))
      const travel = 1 - (1 - clamp(u / (ground + 0.18))) ** 1.35
      const skip = bounce(u - ground, 0.195)
      equipment.position.copy(start).lerp(V(0.76, 0, -0.28), travel)
      equipment.position.y = Math.max(0.045, start.y + p.y - floor - 5 * u * u) - air + 0.058 * skip
      equipment.quaternion
        .copy(rotation)
        .slerp(
          Q().setFromEuler(new T.Euler(0, -0.51, 1.57 + skip * 0.31, 'YXZ')),
          clamp(u / ground),
        )
    },
  }
}
