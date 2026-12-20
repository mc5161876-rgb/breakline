import * as T from './three.js'
import { emoteGlove } from './emote-gloves.js'

// Counts, wrist centre in torso space (metres), forearm roll and fingers.
// Throw both hands out behind the hips, swing them past the knees, frame
// the eyes for two heel digs, then cast forward on the way back down.
const loop = [
  [0, 0.414, 0.186, 0.33, 1.16, 0],
  [0.35, 0.396, 0.106, 0.263, 1.31, 0],
  [0.73, 0.321, 0.015, 0.078, 1.48, 0],
  [1.02, 0.265, 0.006, -0.197, 1.16, 0.11],
  [1.32, 0.214, 0.245, -0.485, 0.52, 0.58],
  [1.56, 0.144, 0.514, -0.401, 0.12, 0.97],
  [1.8, 0.114, 0.635, -0.306, 0, 1],
  [2.05, 0.114, 0.637, -0.301, 0, 1],
  [2.5, 0.114, 0.636, -0.305, 0, 1],
  [2.68, 0.115, 0.632, -0.314, 0, 1],
  [2.86, 0.155, 0.538, -0.439, 0.16, 0.87],
  [3.13, 0.227, 0.249, -0.516, 0.77, 0.31],
  [3.37, 0.292, 0.036, -0.29, 1.3, 0.02],
  [3.6, 0.36, 0.044, 0.045, 1.51, 0],
  [3.86, 0.397, 0.14, 0.26, 1.26, 0],
]
// Extend each end with its true neighbour for continuous spline tangents.
const keys = [
  [-0.14, ...loop.at(-1).slice(1)],
  ...loop,
  [4, ...loop[0].slice(1)],
  [4.35, ...loop[1].slice(1)],
]
const track = new T.CubicInterpolant(
  keys.map((k) => k[0]),
  keys.flatMap((k) => k.slice(1)),
  5,
)
const ease = T.MathUtils.smoothstep

function arm(body, side) {
  const prefix = side < 0 ? 'Left' : 'Right'
  const upper = body.getObjectByName(prefix + 'Arm')
  const lower = body.getObjectByName(prefix + 'ForeArm')
  const torso = upper.parent
  const wrist =
    side < 0 ? new T.Vector3(-0.017, 1.345, -0.573) : new T.Vector3(0.199, 1.312, -0.323)
  wrist.y -= torso.position.y
  wrist.sub(upper.position).sub(lower.position)
  const a = lower.position.length(),
    b = wrist.length()
  const base = lower.position.clone().normalize()
  wrist.normalize()
  const relax = new T.Vector3(),
    goal = new T.Vector3(),
    elbow = new T.Vector3(),
    axis = new T.Vector3()
  const swivel = new T.Quaternion(),
    relaxed = new T.Quaternion()
  const forward = new T.Vector3(0.42 * side, -0.21, -0.87).normalize(),
    plane = new T.Vector3(),
    palm = new T.Vector3(),
    basis = new T.Matrix4()
  // Express each bone's rest twist in the plane containing its two segments.
  // Matching both direction and roll prevents a 180-degree flip at full reach.
  const bindNormal = new T.Vector3().crossVectors(base, wrist).normalize()
  function frame(normal, direction) {
    palm.crossVectors(normal, direction).normalize()
    return swivel.setFromRotationMatrix(basis.makeBasis(normal, direction, palm))
  }
  const upperBind = frame(bindNormal, base).clone().invert()
  const foreBind = frame(bindNormal, wrist).clone().invert()
  let hand, cloth
  return (dance, fabric) => {
    if (!dance) {
      if (hand) hand.visible = false
      return
    }
    if (!hand || fabric !== cloth) {
      if (hand) torso.remove(hand)
      cloth = fabric
      hand = emoteGlove(side, fabric)
      torso.add(hand)
    }
    hand.visible = true
    const { weight, cross = 0, values } = dance
    const shoulder = upper.position
    let atFace = 0,
      roll = 0,
      curl = 0,
      flare = 0,
      open = 0
    if (values) {
      const i = side < 0 ? 7 : 12
      goal
        .set(0.024 + side * values[i] * 0.01, values[i + 1] * 0.01, -values[i + 2] * 0.01)
        .sub(shoulder)
      // Route the wrist around the shoulder rather than through it.
      const clearance = 1 - ease(Math.hypot(goal.x, goal.y), 0.095, 0.367)
      goal.z += clearance * (Math.min(goal.z, -0.195) - goal.z)
      flare = values[i + 3]
      curl = values[side < 0 ? 27 : 28]
      open = values[i + 4] * (1 - curl)
      if (curl) goal.lerp(relax.set(0.024 + side * 0.114, 0.635, -0.304).sub(shoulder), curl)
      // Transport the elbow guide with the wrist. A fixed pole would flip
      // the elbow at the top of each circle and during cross-body throws.
      swivel.setFromUnitVectors(forward, axis.copy(goal).normalize())
      elbow.set(side * (0.16 + flare), -1 + flare * 0.84, 0)
      elbow.addScaledVector(forward, -forward.dot(elbow)).normalize().applyQuaternion(swivel)
      plane.crossVectors(elbow, axis).normalize()
    } else {
      const { beat } = dance
      const count = (beat + 4 - side * 0.034) % 4
      const [x, y, z, r, c] = track.evaluate(count)
      roll = r
      curl = c
      atFace = ease(curl, 0.7, 1) * (1 - cross)
      const sweep = Math.sin((beat * Math.PI) / 4 + side * 0.6) * (1 - atFace)
      const pull = 0.5 + 0.5 * side * Math.cos(Math.PI * (beat - 0.18))
      // Solve an elbow circle around the shoulder-to-wrist line. The pole
      // stays outside the rib cage, even during a tight turn past the vest.
      goal
        .set(0.024 + side * (x + 0.029 * sweep), y + 0.028 * sweep, z + 0.039 * sweep)
        .sub(shoulder)
      if (cross) {
        goal.x += cross * side * (0.269 - 0.34 * pull - x)
        goal.y += cross * (0.055 + 0.345 * pull - y)
        goal.z += cross * (-0.335 - 0.059 * pull - z)
      }
      const exit = ease(beat, 15.04, 15.93)
      if (exit) goal.lerp(relax.set(side * 0.27 + 0.02, 0.191, -0.369).sub(shoulder), exit)
    }
    const d = T.MathUtils.clamp(goal.length(), Math.abs(a - b) + 0.003, a + b - 0.004)
    goal.setLength(d)
    const along = (a * a - b * b + d * d) / (2 * d)
    if (!values)
      elbow.set(side * (0.66 - 0.24 * atFace), -0.16 - 0.84 * ease(-goal.z, -0.11, 0.15), 0.95)
    elbow.addScaledVector(goal, -goal.dot(elbow) / (d * d))
    elbow.setLength(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(goal, along / d)
    axis.subVectors(goal, elbow).normalize()
    if (values) {
      // The forearm plane stays continuous through overhead reaches.
      hand.quaternion.copy(frame(plane, axis))
      hand.rotateY(side * (0.5 - flare * 0.65))
      if (curl) hand.quaternion.slerp(relaxed.identity(), curl)
      if (dance.balance) {
        const wt = dance.balance * (side < 0 ? 1 : 1 - ease(dance.values[0], 3.22, 3.37))
        const inv = rotation.set(-Math.PI / 2 - dance.bend, 0, 0)
        hand.quaternion.slerp(relaxed.setFromEuler(inv), wt)
      }
    } else {
      // A stable wrist frame keeps the hands facing out at eye level.
      let angle = Math.atan2(-axis.z, axis.y)
      if (angle < -0.7) angle += 2 * Math.PI
      relaxed.setFromEuler(
        rotation.set(-angle, side * (roll + cross * 0.85), -Math.asin(axis.x), 'XZY'),
      )
      hand.quaternion.copy(relaxed).slerp(swivel.identity(), atFace)
    }
    hand.morphTargetInfluences[1] = T.MathUtils.clamp(open, 0, 1)
    hand.morphTargetInfluences[0] = T.MathUtils.clamp(curl, 0, 1) * (1 - cross)
    hand.position.copy(shoulder).add(goal)
    elbow.normalize()
    if (values) frame(plane, elbow).multiply(upperBind)
    else swivel.setFromUnitVectors(base, elbow)
    upper.quaternion.slerp(swivel, weight)
    if (values) frame(plane, axis).multiply(foreBind)
    else swivel.setFromUnitVectors(wrist, axis)
    swivel.premultiply(relaxed.copy(upper.quaternion).invert())
    lower.quaternion.slerp(swivel, weight)
    if (weight < 1) {
      // Recompute the cuff from the blended elbow when entering or leaving.
      goal.copy(wrist).multiplyScalar(b).applyQuaternion(lower.quaternion)
      goal.add(lower.position).applyQuaternion(upper.quaternion)
      hand.position.copy(shoulder).add(goal)
    }
  }
}
const rotation = new T.Euler()
export function griddyArms(body) {
  const left = arm(body, -1),
    right = arm(body, 1)
  const grip = body.getObjectByName('Gloves')
  return (dance, fabric = 'Standard') => {
    grip.visible = !dance
    left(dance, fabric)
    right(dance, fabric)
  }
}
