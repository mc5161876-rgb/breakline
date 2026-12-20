import * as T from './three.js'
import { armDirection } from './arm-direction.js'
import { rigLeg } from './stride.js'

// Seconds from the first full-body shot. The two soles stay in contact
// through anticipation and compression. During flight the root follows
// one parabola, while the knees and shoulders move on independent beats.
const lift = 0.3,
  touch = 0.71,
  peak = 0.43
const ease = T.MathUtils.smoothstep
const pulse = (t, a, b, c) => ease(t, a, b) * (1 - ease(t, b, c))

// Time, upper-arm elevation and forward sweep, then elbow-to-glove axis.
// Left and right share the jump but split into a lead punch and a counter.
const jump = [
  [0, 0.41, 0.37, -0.22, 0.01, 0.94],
  [0.15, 0.56, -0.54, 0.11, -0.86, 0.43],
  [0.24, 0.7, 0.94, 0.17, -0.32, 0.93],
  [0.33, 1.47, 0.82, 0.16, 0.81, 0.52],
  [0.48, 2.53, 0.26, 0.23, 0.98, 0.07],
  [0.61, 2.27, 0.19, 0.23, 0.96, 0.13],
  [0.707, 1.48, 0.21, 0.59, 0.61, 0.54],
  [0.834, 0.58, -0.08, 0.07, -0.32, 0.94],
]
const lead = [
  ...jump,
  [1.01, 0.92, 0.56, -0.27, 0.78, 0.54],
  [1.17, 2.25, 0.68, 0.19, 0.96, 0.25],
  [1.314, 0.85, 0.21, -0.42, 0.81, 0.47],
  [1.505, 2.51, 0.42, 0.18, 0.98, 0.16],
  [1.73, 1.57, 0.23, -0.23, 0.93, 0.32],
  [1.95, 2.31, 0.37, 0.08, 0.97, 0.23],
  [2.2, 2.12, 0.31, -0.11, 0.95, 0.19],
]
const support = [
  ...jump,
  [1.02, 0.66, 0.54, -0.39, 0.55, 0.78],
  [1.15, 0.58, -0.16, -0.24, 0.06, 0.91],
  [1.36, 0.84, 0.42, -0.31, 0.7, 0.58],
  [1.54, 0.54, 0.18, -0.42, 0.28, 0.94],
  [1.78, 0.92, 0.48, -0.42, 0.72, 0.46],
  [1.97, 0.64, -0.18, -0.43, 0.18, 0.84],
  [2.2, 0.67, -0.11, -0.63, 0.26, 0.8],
]

function arm(body, rig, side) {
  const { point } = armDirection(body, rig, side)
  const keys = side > 0 ? lead : support
  const track = new T.CubicInterpolant(
    keys.map((frame) => frame[0]),
    keys.flatMap((frame) => frame.slice(1)),
    5,
  )
  return (t) => {
    const [arc, sweep, x, y, z] = track.evaluate(t)
    point(
      side * Math.sin(arc) * Math.cos(sweep),
      -Math.cos(arc),
      -Math.sin(arc) * Math.sin(sweep),
      side * x,
      y,
      -z,
    )
  }
}

export function winnerDance(body, rig) {
  const pelvis = body.getObjectByName('Pelvis'),
    torso = body.getObjectByName('Torso')
  const left = arm(body, rig, -1),
    right = arm(body, rig, 1)
  const legs = [-1, 1].map((side) => rigLeg(T, body, side))
  const pad = new T.Object3D(),
    pose = {
      phase: 0,
      speed: 0,
      amount: 0,
      run: 0,
      weight: 0,
      stance: 0.5,
      length: 0,
      stride: 0,
      across: 0,
      forward: 0,
      pivot: 0,
    }
  const actor = { preview: true }
  body.rotation.set(0, Math.PI, 0)
  return function animate(seconds) {
    const t = T.MathUtils.clamp(seconds, 0, 2.2)
    const u = T.MathUtils.clamp((t - lift) / (touch - lift), 0, 1)
    const flight = 4 * u * (1 - u)
    const load = t < 0.163 ? ease(t, 0, 0.163) : t < lift ? 1 - ((t - 0.163) / 0.137) ** 2.45 : 0
    const land =
      t < touch ? 0 : t < 0.834 ? 1 - (1 - (t - touch) / 0.124) ** 2.45 : 1 - ease(t, 0.834, 1.078)
    const first = pulse(t, 0.915, 1.164, 1.321)
    const second = pulse(t, 1.308, 1.516, 1.79)
    const finish = ease(t, 1.773, 1.947)
    const punch = 0.7 * first + second + 0.84 * finish
    const chamber = pulse(t, 1.156, 1.311, 1.519) + pulse(t, 1.517, 1.748, 1.959)
    const dip = 0.017 + 0.234 * load + 0.212 * land + 0.073 * chamber + 0.019 * ease(t, 1.99, 2.2)
    const shift = 0.036 * punch - 0.028 * chamber - 0.012 * load
    body.position.y = peak * flight
    pelvis.position.set(shift, -dip, 0)
    torso.rotation.set(
      -0.33 * load - 0.253 * land + 0.116 * flight + 0.063 * punch - 0.126 * chamber,
      -0.13 + 0.226 * flight + 0.25 * punch - 0.19 * chamber,
      0.075 * punch - 0.061 * chamber + 0.052 * flight,
      'YXZ',
    )
    pose.dip = dip
    pose.hip = shift
    pose.tuck = 0.69 * pulse(t, lift, 0.512, touch)
    pose.grounded = flight === 0
    for (const step of legs) step(pose, pad, actor, t * 1000)
    left(t - 0.024 * pulse(t, 0.155, 0.482, 0.834))
    right(t)
  }
}
