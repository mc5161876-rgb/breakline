import { griddy, griddyBeat, loopTick } from './emotes.js'
import { ease, walkingPlane } from './gait.js'

const pulse = (t, a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t))

// Enter once. Only the wardrobe preview collects the feet at the end.
// In a match the last skip carries straight through to the next heel.
export function griddyPose(p) {
  const beat = griddyBeat(p.preview ? p.emoteTick : loopTick(griddy, p.emoteTick))
  const weight = p.preview ? pulse(beat, -0.9, -0.22, 15.24, 16.1) : ease(-0.9, -0.22, beat)
  const sway = Math.cos(Math.PI * (beat - 0.25))
  const load = 0.5 + 0.5 * Math.cos(2 * Math.PI * (beat - 0.225))
  const phrase = (beat + 4) % 4
  const eyes = pulse(phrase, 0.58, 1.69, 2.67, 3.56)
  // Break up the double swing with a low cross on the third phrase.
  const cross = pulse(beat, 8.4, 9.42, 10.72, 11.45)
  const accent = Math.sin((beat * Math.PI) / 4)
  const slope = walkingPlane(p)
  const dip = (slope?.drop ?? 0) + weight * (0.033 + 0.103 * load + 0.014 * (1 - eyes))
  const hip = weight * sway * 0.046
  return {
    speed: 0,
    dip,
    hip,
    lean: weight * (-0.32 + 0.287 * eyes - 0.084 * load + 0.024 * accent - 0.102 * cross),
    twist:
      weight *
      (0.084 +
        (0.191 - 0.093 * eyes + 0.137 * cross) * Math.cos(Math.PI * (beat - 0.16)) +
        0.06 * accent),
    roll: weight * (0.099 * Math.cos(Math.PI * (beat - 0.22)) + 0.022 * accent),
    dance: { beat, weight, cross, hip, exit: p.preview ? ease(15.04, 15.93, beat) : 0 },
  }
}

// Offsets in mm from the actual lowest skinned vertex as each boot rolls
// off the heel. A box pivoted at the ankle floats visibly over the floor.
const heels = [
  [
    [0, 2, 6, 8, 10, 10],
    [0, -9, -5, -2, 0, 1],
  ],
  [
    [0, 6, 11, 15, 17, 19],
    [0, -9, -7, -2, 2, 5],
  ],
]
export function clearance(rig, side, pitch) {
  if (pitch < 0) return -0.14 * pitch
  const curve = heels[+rig][+(side > 0)]
  const t = Math.min(4.999, pitch * 10)
  const i = Math.floor(t)
  return (curve[i] + (curve[i + 1] - curve[i]) * (t - i)) * 0.001
}

// The right and left boot travel the same two-count path a beat apart.
// The body moves forward during stance. Subtract that exact travel at
// the heel, then roll to flat before lifting the back foot into a skip.
export function griddyFoot({ beat, weight }, side, restX, restZ, rig) {
  const t = (beat + (side > 0 ? 2 : 3)) % 2
  const pitch =
    weight *
    (0.424 * (1 - ease(0.035, 0.31, t) + ease(1.5, 1.83, t)) -
      0.487 * pulse(t, 0.61, 0.922, 1.05, 1.406))
  const heelRoll = 0.061 * (1 - ease(0.035, 0.31, t) + ease(1.5, 1.83, t))
  const stride = 0.222 - 0.008 * side
  const plant = t * griddy.step - stride + heelRoll
  const collect = ease(0.8, 1.428, t)
  const reach = ease(1.403, 1.902, t)
  const next = plant - 2 * griddy.step
  const z = plant + (0.008 - plant) * collect + (next - 0.008) * reach
  const skip = 0.083 * pulse(t, 0.66, 0.965, 1.03, 1.445)
  const dig = 0.103 * ease(1.36, 1.743, t) * (1 - ease(1.743, 2, t))
  const height =
    weight * (skip + dig + 0.016 * pulse(t, 1.18, 1.44, 1.49, 1.72)) + clearance(rig, side, pitch)
  const x = side * (0.092 + 0.016 * pulse(t, 0.68, 0.98, 1.12, 1.52))
  return {
    x: restX + (x - restX) * weight,
    z: restZ + (z - restZ) * weight,
    pitch,
    height,
    yaw: -side * weight * (0.081 + 0.101 * pulse(t, 0.78, 1.11, 1.39, 1.94)),
  }
}
