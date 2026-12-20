import * as T from './three.js'
import { pairedBlade } from './blade-catalog.js'
import { strikeTick, swingTicks } from './duel.js'

const vector = () => new T.Vector3()
const rotation = () => new T.Quaternion()
const smooth = T.MathUtils.smoothstep

// The exported skeleton joins each glove to the forearm. Use its real
// grip line as the roll reference and solve the elbow on a circle around
// the shoulder-to-grip vector. Both outfits keep their own bone lengths.
function grip(upper, forearm, socket, side) {
  const palm = side > 0 ? vector().set(0.009, -0.116, 0.043) : vector().set(-0.048, -0.016, -0.205)
  palm.add(socket)
  const a = forearm.position.length(),
    b = palm.length()
  const sleeve = forearm.position.clone().normalize()
  const rail = side > 0 ? vector().set(0.056, -0.968, 0.242) : vector().set(0.225, 0.176, 0.959)
  const x = vector(),
    y = vector(),
    z = vector()
  const frame = new T.Matrix4()
  function basis(arm, edge, out) {
    z.copy(arm).normalize()
    x.crossVectors(edge, z).normalize()
    y.crossVectors(z, x)
    return out.setFromRotationMatrix(frame.makeBasis(x, y, z))
  }
  const bind = basis(palm, rail, rotation()).invert()
  const goal = vector(),
    elbow = vector(),
    axis = vector(),
    turn = rotation(),
    edge = vector()
  const ahead = vector().set(0, 0, -1),
    aim = rotation()
  return (px, py, pz, dx, dy, roll = 0, tuck = 0) => {
    goal.set(px, py, pz).sub(upper.position)
    const d = T.MathUtils.clamp(goal.length(), Math.abs(a - b) + 0.005, a + b - 0.032)
    goal.setLength(d)
    const along = (a * a - b * b + d * d) / (2 * d)
    // Outward in the horizontal plane of the reach, not in camera
    // space. A cross-body grip brings the elbow in front of the vest.
    elbow.set(-side * goal.z, 0, side * goal.x).normalize()
    // Fold the reverse-grip elbow down as the forearm rolls inward.
    // This turns the cutting edge across the target without moving the hilt.
    if (tuck) elbow.multiplyScalar(1 - 1.29 * tuck)
    elbow.y = -0.56 - 0.5 * tuck
    elbow.addScaledVector(goal, -goal.dot(elbow) / (d * d))
    elbow.setLength(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(goal, along / d)
    axis.subVectors(goal, elbow).normalize()
    upper.quaternion.setFromUnitVectors(sleeve, elbow.normalize())
    // Transport the guide into the plane of the palm. Projecting a
    // fixed blade direction could flip the wrist when the two align.
    aim.setFromUnitVectors(ahead, axis)
    edge
      .set(dx, dy, 0)
      .applyAxisAngle(ahead, side * roll)
      .applyQuaternion(aim)
    basis(axis, edge, forearm.quaternion)
    forearm.quaternion.multiply(bind).premultiply(turn.copy(upper.quaternion).invert())
  }
}

// Palm relative to the torso, then a guide for the outside edge. Each
// paired weapon stays attached to its own forearm through both cuts.
// prettier-ignore
const keys=[
  [0,.237,.233,-.425,.83,-.41],
  [.127,.386,.421,-.329,.72,-.56],
  [.243,.496,.649,-.202,.31,-.99],
  [.33,.45,.673,-.307,-.32,-.83],
  [strikeTick/swingTicks,.141,.492,-.574,-.82,-.43],
  [.607,-.072,.316,-.494,-.84,-.47],
  [.712,-.121,.227,-.427,-.65,-.62],
  [.829,.007,.157,-.388,.22,-.78],
  [.946,.189,.195,-.418,.74,-.51],
  [1,.237,.233,-.425,.83,-.41],
]
// Wind the backhand across the chest with the grip in front of the vest.
// prettier-ignore
const returnKeys=[
  [.237,.233,-.425,.83,-.41],
  [.037,.459,-.454,.24,-.78],
  [-.123,.639,-.464,-.31,-.99],
  [-.17,.67,-.517,.32,-.83],
  [-.225,.477,-.604,.82,-.43],
  [.159,.335,-.526,.84,-.47],
  [.352,.234,-.427,.65,-.62],
  [.334,.167,-.377,.41,-.76],
  [.252,.204,-.402,.74,-.51],
  [.237,.233,-.425,.83,-.41],
]
const keyTimes = keys.map((k) => k[0])
const returnPath = new T.CubicInterpolant(keyTimes, returnKeys.flat(), 5)
const track = new T.CubicInterpolant(
  keyTimes,
  keys.flatMap((k) => k.slice(1)),
  5,
)
// The chained pair has opposite grips. The left edge carries through
// from above the thumb, while the right cuts below the little finger.
// Angles guide the forearms, so the handles never slide through the gloves.
// prettier-ignore
const rolls = [
  [0, 0.024, -2.41],
  [0.132, -0.845, -2.13],
  [0.249, -1.41, -1.74],
  [0.332, -2.04, -2.06],
  [strikeTick / swingTicks, -2.73, -2.96],
  [0.592, -1.89, -3.18],
  [0.73, -0.73, -2.75],
  [0.852, -0.12, -2.51],
  [1, 0.024, -2.41],
]
const tide = new T.CubicInterpolant(
  rolls.map((k) => k[0]),
  rolls.flatMap((k) => k.slice(1)),
  2,
)

// Offset the hilt at contact by the reach of each straight edge.
// The first column clears space for the forehand. The second keeps
// the backhand in front of the vest until the bevel crosses center.
const reach = {
  Knife: [0.068, 0.108],
  Butterfly: [0.068, 0.108],
  Crescent: [0.104, 0.121],
  Sabre: [0.248, 0.094],
  Machete: [0.164, 0.087],
}

export function bladeArms(left, leftLower, right, rightLower, sockets) {
  const first = grip(right, rightLower, sockets.get(rightLower), 1)
  const other = grip(left, leftLower, sockets.get(leftLower), -1)
  return (name, ring, t, reverse, walk) => {
    const dual = pairedBlade(name),
      chain = name === 'Undertow'
    const high = name === 'Crescent',
      long = name === 'Sabre' || name === 'Machete'
    const [px, py, pz, dx, dy] = (reverse && !dual ? returnPath : track).evaluate(t)
    const weight = smooth(t, 0, 0.219) - smooth(t, 0.753, 1)
    const power = smooth(t, 0.148, 0.341) - smooth(t, 0.694, 0.95)
    const lift = high ? 0.064 : long ? 0.023 : 0
    // Roll the long reverse-grip tips outboard as the elbow closes.
    // Orbit needs the opposite roll to clear its spinning return.
    const guide = dual ? -1.22 : name === 'Orbit' ? (reverse ? 0.54 : 1.78) : 0
    const roll = guide * (smooth(t, 0.414, 0.651) - smooth(t, 0.832, 0.99))
    const cross = smooth(t, 0.243, 0.45) - smooth(t, 0.467, 0.633)
    function arm(solve, side, moving) {
      const swing = 0.051 * side * walk
      if (chain) {
        const hand = side > 0 ? 0 : 1
        if (!moving) {
          // Keep the resting blade below the other wrist until its
          // eyelet has cleared the return. The guard never takes a cut.
          const dip = smooth(t, 0.021, 0.23) - smooth(t, 0.867, 1)
          const angle = rolls[0][1 + hand] - (side > 0 ? 0.84 : 0.76) * dip
          solve(
            side * (0.237 + 0.109 * dip),
            0.233 - 0.18 * dip + swing,
            -0.425 + 0.12 * dip,
            Math.cos(angle),
            Math.sin(angle),
          )
          return
        }
        const angle = tide.evaluate(t)[hand]
        const clear = smooth(t, 0.53, 0.77) - smooth(t, 0.832, 1)
        solve(
          side * (0.237 + (px - 0.237) * 0.95 + (side < 0 ? 0.059 * cross : 0)),
          0.233 + (py - 0.233) * 0.94 + swing * (1 - weight) + 0.1 * clear,
          pz - 0.16 * clear,
          Math.cos(angle),
          Math.sin(angle),
          0,
          side > 0 ? cross : 0,
        )
        return
      }
      if (!moving) {
        solve(
          side * (0.237 + 0.103 * power),
          0.233 - 0.117 * power + swing,
          -0.425 + 0.064 * power,
          side * 0.83,
          -0.41 - 0.12 * power,
        )
        return
      }
      const hand = reverse ? 1 : 0
      const offset = ring ? 0 : (reach[name]?.[hand] ?? reach.Knife[hand])
      const center = strikeTick / swingTicks
      const contact = smooth(t, 0.274, center) - smooth(t, center, 0.68)
      // Roll the back of the sword down so that the long curved edge
      // stays visible as it turns toward a head-on observer.
      const tilt = reverse && name === 'Sabre' ? 0.21 * contact : 0
      const seat = side * px + offset * contact
      const low = py + swing * (1 - weight)
      // Arc out above the forward knee and boot after contact. Long
      // blades need more lift through the bottom of the return.
      const clearance =
        !dual && !reverse ? (long ? 0.17 : 0.067) * (smooth(t, 0.56, 0.79) - smooth(t, 0.81, 1)) : 0
      solve(
        seat,
        low + lift * weight + clearance,
        pz - clearance,
        (ring ? 1 : -1) * side * dx,
        dy * (ring ? 1 : -1),
        roll + tilt,
        ring && (dual || !reverse) ? cross : 0,
      )
    }
    arm(first, 1, !dual || !reverse)
    if (dual) arm(other, -1, reverse)
    else {
      left.rotation.x -= 0.31 * weight
      leftLower.rotation.z += 0.36 * weight
      if (!reverse) {
        // Draw the open hand outside the cutting arc, damping its gait
        // until the wrist has passed the raised knee and sleeve.
        const tuck = smooth(t, 0.24, 0.5) - smooth(t, 0.76, 0.985)
        left.rotation.x += (-0.28 - 0.33 * walk) * tuck
        left.rotation.y += 0.46 * tuck
        leftLower.rotation.x += (0.35 - leftLower.rotation.x) * tuck
        leftLower.rotation.y += 0.63 * tuck
        leftLower.rotation.z += 0.62 * tuck
      }
    }
  }
}
