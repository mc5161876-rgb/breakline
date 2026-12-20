import { danceFoot } from './dance-pose.js'
import { griddyFoot } from './griddy-pose.js'
import { ease, footCurve } from './gait.js'

const xAxis = { x: 1, y: 0, z: 0 },
  yAxis = { x: 0, y: 1, z: 0 }

// Two-bone IK in the exported skeleton's native metre space. The ankle
// goal follows a straight world-space path throughout each planted step.
export function rigLeg(T, body, side) {
  const prefix = side < 0 ? 'Left' : 'Right'
  const thigh = body.getObjectByName(prefix + 'UpLeg')
  const shin = body.getObjectByName(prefix + 'Leg')
  const boot = body.getObjectByName(prefix + 'Foot')
  const rig = !!body.getObjectByName('Flint')
  const heel = shin.position.clone().add(boot.position)
  const hip = thigh.position.clone()
  const thighLength = shin.position.length(),
    shinLength = boot.position.length()
  const upper = shin.position.clone().normalize(),
    lower = boot.position.clone().normalize()
  const target = new T.Vector3(),
    bend = new T.Vector3(),
    knee = new T.Vector3()
  const lowerRotation = new T.Quaternion(),
    turn = new T.Quaternion()
  const pole = shin.position
    .clone()
    .addScaledVector(heel, -shin.position.dot(heel) / heel.lengthSq())
    .normalize()

  const center = new T.Vector3(),
    axis = new T.Vector3()
  const level = new T.Quaternion()
  let prevBrace = 0,
    last,
    before,
    locked,
    lockX,
    lockZ,
    wasStill = false,
    lastAngle = 0
  return function step(p, pad, actor, now) {
    const { yaw = 0, x: rootX = 0, z: rootZ = 0 } = actor
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    const dt = now - last
    // At rest brace on the right toe and left sole. During takeoff release
    // with the tuck. On grades use a two-foot squat so both soles match the ramp.
    const low = p.crouch || 0
    const transfer = !p.slope ? low * (1 - p.tuck) : 0
    const brace = side > 0 ? transfer * (1 - ease(0.23, 1.31, p.speed)) : 0
    const leadSupport = side < 0 ? transfer * (1 - ease(0.94, 1.43, p.speed)) : 0
    const home =
      leadSupport && p.speed > 0.04 && p.speed >= Math.hypot(actor.vx || 0, actor.vz || 0)
        ? ease(0.26, 0.035, p.speed)
        : 0
    const release = brace > 0.018 || prevBrace > 0.018
    prevBrace = brace
    const follow =
      !release &&
      !p.dance &&
      dt >= 0 &&
      (dt <= 115 || wasStill) &&
      p.phase >= before &&
      (p.phase - before < 1.85 || (wasStill && leadSupport > 0.75)) &&
      !actor.preview &&
      Math.hypot(rootX - lockX, rootZ - lockZ) < 1.1
    const seconds = Math.min(0.055, wasStill ? 1 / 60 : dt / 1000)
    last = now
    before = p.phase
    const { across, forward, hip: weight, pivot, amount, tuck, grounded } = p
    const tap =
      p.dance &&
      (p.dance.values ? danceFoot : griddyFoot)(p.dance, side, hip.x + heel.x, hip.z + heel.z, rig)
    const { offset = 0, height, pitch, planted } = tap || footCurve(p, side)
    // Narrow the running stance. A sideways step keeps its two tracks
    // offset in depth, so the returning shoe passes the supporting leg.
    const sideTravel = Math.abs(across)
    const ankleX = side * (0.121 + 0.043 * sideTravel + 0.057 * low) + across * offset
    const ankleZ = -offset * forward + side * (0.02 + 0.104 * sideTravel + 0.014 * low)
    // Shift the rear hip to keep the kneecap just above ground on both
    // exported thigh lengths, including while the player looks up and down.
    const rearTilt = brace * Math.max(-0.07, Math.min(0.07, (hip.y - 0.409) * low - p.dip))
    const rock = side * 0.01 * amount * Math.sin(p.phase + 0.32) - rearTilt
    thigh.position.copy(hip)
    thigh.position.z -= side * 0.111 * pivot
    thigh.position.y += rock
    let x = (hip.x + heel.x) * (1 - amount) + ankleX * amount + side * 0.012 * tuck
    // Carry the last stride into the jump instead of always folding the
    // same knee. A running start separates the ankles more than a hop.
    const lead = Math.cos(p.phase) * p.weight
    const split = (0.024 + side * (0.071 + 0.12 * lead)) * tuck
    let z = (hip.z + heel.z) * (1 - amount) + ankleZ * amount + split
    if (brace) {
      x += (hip.x + heel.x - x) * brace
      z += ((rig ? 0.391 : 0.365) - z) * brace
    }

    // Keep the support foot at its world contact as velocity and facing
    // change. A short weight transfer releases the foot back to rest.
    const supportWeight = side * Math.sin(p.phase) >= 0 ? 1 - p.run : 0
    const levelOfContact = height * amount * (1 - 0.43 * low) * (1 - leadSupport)
    let recovery = 0
    if (follow && grounded && p.speed > 0.04) {
      const dx = lockX - rootX,
        dz = lockZ - rootZ
      const prevX = dx * cos - dz * sin,
        prevZ = dx * sin + dz * cos
      const distance = Math.hypot(prevX - x, prevZ - z)
      // Keep all planted vertices travelling together as the support side
      // changes. Free the returning foot rapidly once the sole is clear.
      const clearance = ease(0, 0.065, levelOfContact)
      const support = (locked && planted) || leadSupport > 0.45
      const allowed = seconds * (support ? 0 : 2.7 + 13.2 * clearance)
      const followAmount = distance > 0.0001 ? Math.min(1, allowed / distance) : 1
      // Support the trailing knee until it clears the floor. Step the
      // front boot back to neutral only once the rear toe bears weight.
      const followRate = support ? leadSupport : 0
      const alpha =
        1 -
        (1 - followAmount) *
          (ease(0.04, 0.53, p.speed) * (1 - followRate) + followRate * (1 - home))
      x = prevX + (x - prevX) * alpha
      z = prevZ + (z - prevZ) * alpha
      if (!support && !planted && leadSupport < 0.38)
        recovery = Math.min(0.038, Math.max(0, distance - 0.055) * 0.4) * (1 - supportWeight)
      recovery = Math.max(
        recovery,
        low * Math.min(0.026, Math.max(0, distance * alpha - 0.003) * 0.64),
      )
    }
    if (home) recovery = Math.max(recovery, 0.032 * leadSupport * Math.sin(Math.PI * home))
    wasStill = p.speed < 0.04
    locked = grounded && (planted || wasStill || (levelOfContact < 0.012 && recovery < 0.008))
    const turnAngle = -across * amount * (1 - 0.55 * low) * (0.64 + 0.19 * side * across)
    let direction = turnAngle * 0.93 - side * 0.056 * amount
    if (follow && grounded && locked && !wasStill) {
      const diff = Math.atan2(
        Math.sin(lastAngle - yaw - direction),
        Math.cos(lastAngle - yaw - direction),
      )
      direction +=
        Math.max(-0.72, Math.min(0.72, diff)) *
        (leadSupport > 0.48 ? 1 - home : ease(0.02, 0.61, p.speed))
    }
    if (tap) {
      x = tap.x
      z = tap.z
      direction = tap.yaw
    }
    lastAngle = yaw + direction
    const soleZ = z * cos - x * sin
    const slope = p.slope
    let surface = 0,
      grade = 0
    if (slope) {
      const plane = (q) =>
        Math.max(slope.bottom, Math.min(slope.top, slope.intercept + slope.fall * q))
      const a = plane(soleZ - 0.193),
        b = plane(soleZ + 0.106)
      surface = (b - a) / 0.299
      // At a change of grade put the sole on the upper tangent.
      grade = Math.max(plane(soleZ), a + 0.193 * surface)
      const crest = (slope.top - slope.intercept) / slope.fall
      if (crest >= soleZ - 0.193 && crest <= soleZ + 0.106)
        grade = Math.max(grade, slope.top + (soleZ - crest) * surface)
    }
    const soleHeight = hip.y + heel.y
    const lift = soleHeight * (Math.hypot(1, surface) - 1)
    const rise = Math.max(levelOfContact, recovery) + (0.17 - side * (0.035 + 0.054 * lead)) * tuck
    const toe = tap
      ? pitch
      : pitch * amount * (1 - 0.52 * low) * (1 - leadSupport) -
        (side < 0 ? 0.31 : 0.46) * tuck -
        1.1 * brace
    let clearance = Math.max(
      rise,
      (toe < 0 ? 0.205 + (rig ? 0.009 : 0.002) * brace : 0.094) * Math.abs(Math.sin(toe)) -
        soleHeight * (1 - Math.cos(toe)),
    )
    // Lift the boot while bringing it under the knee.
    if (brace) clearance += 0.075 * Math.sin(Math.PI * brace)
    if (tap) clearance = tap.height
    // The pelvis drops during the stride, then straightens in flight.
    const dip = p.dip
    target.set(
      x - thigh.position.x - weight,
      heel.y + dip + clearance + grade + lift - rock,
      z - thigh.position.z - (p.push || 0),
    )
    if (tap?.target) {
      const [lateral, height, forward] = tap.target
      const d = p.dance
      center
        .set(lateral - weight, height - 0.916 + dip, d.forward - forward)
        .applyAxisAngle(xAxis, -d.rootPitch)
      center.y += 0.916
      target.lerp(center.sub(thigh.position), d.balance)
    }
    // Stay a fraction short of a straight knee at full extension.
    const reach = thighLength + shinLength - 0.0016
    if (follow && grounded && target.lengthSq() > reach * reach && p.speed > 0.8) {
      // Let the heel unweight when the planted leg is about to straighten.
      const lift =
        Math.min(0.072, Math.max(0, target.length() - reach) * 1.17) * (1 - supportWeight)
      target.y += lift
      clearance += lift
    }
    if (tap?.target) target.clampLength(Math.abs(thighLength - shinLength) + 0.001, reach)
    else if (target.lengthSq() > reach * reach) {
      // Intersect the leg's reach sphere with the current support plane.
      // A horizontal clamp would push the downhill foot through the ramp.
      center.set(sin * surface, 1, -cos * surface)
      center.multiplyScalar(center.dot(target) / center.lengthSq())
      const sq = reach * reach - center.lengthSq()
      if (sq <= 0) target.copy(center).setLength(reach)
      else target.sub(center).setLength(Math.sqrt(sq)).add(center)
    }
    const actualX = target.x + thigh.position.x + weight,
      actualZ = target.z + thigh.position.z + (p.push || 0)
    lockX = rootX + cos * actualX + sin * actualZ
    lockZ = rootZ + cos * actualZ - sin * actualX
    const distance = target.length()
    const along = (thighLength ** 2 - shinLength ** 2 + distance ** 2) / (2 * distance)
    // The knee follows the direction of travel when cutting sideways.
    bend.copy(pole).applyAxisAngle(yAxis, turnAngle - side * 0.355 * low)
    if (brace) bend.lerp(axis.set(0.11, -0.94, -1), brace)
    bend.addScaledVector(target, -bend.dot(target) / distance ** 2)
    bend.setLength(Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2)))
    knee
      .copy(target)
      .multiplyScalar(along / distance)
      .add(bend)
    lowerRotation.setFromUnitVectors(lower, bend.subVectors(target, knee).normalize())
    thigh.quaternion.setFromUnitVectors(upper, knee.normalize())
    shin.quaternion.copy(thigh.quaternion).invert().multiply(lowerRotation)
    boot.quaternion.copy(lowerRotation).invert()
    level.setFromAxisAngle(axis.set(cos, 0, sin), -Math.atan(surface))
    level.multiply(turn.setFromAxisAngle(yAxis, direction))
    boot.quaternion.multiply(level).multiply(turn.setFromAxisAngle(xAxis, toe))
    pad.visible = grounded && !tap?.target && clearance < 0.036
    pad.position.set(
      actualX - 0.05 * Math.sin(direction),
      0.009 + grade + surface * (lockZ - rootZ - soleZ - 0.05 * Math.cos(yaw + direction)),
      actualZ - 0.05 * Math.cos(direction),
    )
    pad.quaternion.copy(level).multiply(turn.setFromAxisAngle(xAxis, -Math.PI / 2))
  }
}
