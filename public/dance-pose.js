import { danceTime, emotes, loopTick } from './emotes.js'
import { ease, walkingPlane } from './gait.js'
import { clearance } from './griddy-pose.js'

const unit = Math.PI / 180
const mix = (a, b, w) => a + (b - a) * w
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))

// Shape-preserving Hermite segments avoid foot penetration and hand overshoot.
// A hold stays perfectly still. A reversal passes through the exact accent.
function tangent(a, b) {
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
}
function sample(frames, t) {
  let lo = 0,
    hi = frames.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (frames[mid][0] <= t) lo = mid
    else hi = mid
  }
  const a = frames[lo],
    b = frames[hi],
    before = frames[lo - 1],
    after = frames[hi + 1]
  const duration = b[0] - a[0],
    f = clamp((t - a[0]) / duration, 0, 1),
    u = 1 - f
  const out = [t]
  for (let i = 1; i < a.length; i++) {
    const delta = (b[i] - a[i]) / duration
    const start = before ? tangent((a[i] - before[i]) / (a[0] - before[0]), delta) : 0
    const end = after ? tangent(delta, (after[i] - b[i]) / (after[0] - b[0])) : 0
    out.push(mix(a[i], b[i], f * f * (3 - 2 * f)) + duration * u * f * (u * start - f * end))
  }
  return out
}

// Inversion passes through two hand contacts. Position the wrists against a
// fixed patch of floor while the centre of mass stacks over the shoulders.
// Time, torso pitch, hip height, forward offset, pelvis pitch, left and
// right ankle positions in the approach plane, and half the straddle width.
const balance = [
  [0.49, 48, 71, 0, 0, 14, 0, 14, 0, 15],
  [0.64, 97, 64, 0, 0, 23, -17, 15, 10, 15],
  [0.73, 122, 72, 3, 10, 60, -44, 14, 14, 17],
  [0.85, 145, 84, 23, 31, 114, -40, 15, 20, 19],
  [0.98, 164, 96, 47, 77, 158, 18, 69, -15, 20],
  [1.1, 173, 101, 64, 131, 170, 59, 132, 8, 22],
  [1.26, 181, 102, 78, 177, 174, 88, 169, 67, 21],
  [1.53, 178, 101, 74, 181, 169, 83, 167, 65, 32],
  [1.9, 182, 101, 79, 179, 170, 87, 158, 61, 33],
  [2.16, 180, 102, 76, 180, 173, 78, 160, 47, 21],
  [2.42, 179, 101, 75, 178, 174, 73, 174, 70, 13],
  [2.84, 181, 102, 78, 181, 174, 80, 174, 80, 12],
  [3.02, 179, 102, 75, 177, 173, 76, 173, 70, 12],
  [3.14, 163, 95, 50, 151, 157, 20, 129, 1, 15],
  [3.26, 135, 82, 18, 81, 93, -50, 47, -34, 18],
  [3.36, 103, 71, 2, 17, 27, -27, 14, 6, 18],
  [3.47, 52, 69, 0, 0, 14, 0, 14, 0, 15],
]
function invert(data, t, pose) {
  if (t < 0.49 || t > 3.47) return
  const [, angle, h, forward, root, ly, lz, ry, rz, width] = sample(balance, t)
  const w = ease(0.49, 0.68, t) * (1 - ease(3.3, 3.47, t))
  const rise = angle * unit
  pose.lean = mix(pose.lean, -rise, w)
  pose.twist *= 1 - w
  pose.roll *= 1 - w
  pose.hip *= 1 - w
  pose.dip = mix(pose.dip, 0.916 - h * 0.01, w)
  const d = pose.dance
  d.hip = pose.hip
  d.rootPitch = -root * unit * w
  d.forward = forward * 0.01 * w
  d.balance = w
  d.bend = pose.lean
  const delta = 77 - forward
  const u = -(h - 5)
  const cos = Math.cos(rise),
    sin = Math.sin(rise)
  for (const i of [7, 12]) {
    const wt = i === 12 ? w * (1 - ease(3.22, 3.37, t)) : w
    data[i] = mix(data[i], 23, wt)
    data[i + 1] = mix(data[i + 1], cos * u + sin * delta, wt)
    data[i + 2] = mix(data[i + 2], cos * delta - sin * u, wt)
    data[i + 3] = mix(data[i + 3], 0.32, wt)
    data[i + 4] = mix(data[i + 4], 1, wt)
  }
  d.ankles = [
    [width, ly, lz],
    [width, ry, rz],
  ]
}
// Spend the two 12-tick weapon blends joining adjacent performances instead.
// The keyed endpoints have zero tangent. Match that with a smoothstep, turning
// only the residual angle even if the move already spun several full turns.
function join(frames, blend) {
  const start = frames[0],
    end = frames.at(-1)
  const values = end.map((value, i) => mix(value, start[i], blend))
  values[6] += Math.round((end[6] - start[6]) / 360) * 360 * blend
  return values
}

export function dancePose(p) {
  const definition = emotes[p.emote]
  const tick = p.preview ? p.emoteTick : loopTick(definition, p.emoteTick)
  const t = danceTime(definition, tick)
  const offset = tick < 12 && p.emoteTick >= definition.ticks ? tick : tick - definition.ticks
  // The authored clip may finish a fraction of a tick either side of the
  // rounded network duration. Start the bridge at the exact final key.
  const finish = 12 + 60 * definition.seconds - definition.ticks
  const v =
    !p.preview && offset >= finish
      ? join(definition.frames, ease(finish, 12, offset))
      : sample(definition.frames, t)
  const entering = ease(0, 12, p.emoteTick)
  const weight = p.preview
    ? entering * (1 - ease(definition.ticks - 12, definition.ticks, tick))
    : entering
  const hip = v[1] * 0.01 * weight
  const end = definition.frames.at(-1)[6]
  const spin =
    -(p.preview && tick > definition.ticks - 12
      ? mix(Math.round(end / 360) * 360, v[6], weight)
      : v[6] * weight) * unit
  const slope = walkingPlane(p)
  const pose = {
    speed: 0,
    hip,
    dip: (slope?.drop ?? 0) + weight * v[2] * 0.01,
    lean: -weight * v[3] * unit,
    twist: -weight * v[4] * unit,
    roll: -weight * v[5] * unit,
    dance: { weight, hip, spin, values: v, air: Math.max(0, -v[2]) * 0.01 },
  }
  if (definition.special === 'handstand') invert(v, t, pose)
  return pose
}
export function danceFoot(d, side, restX, restZ, rig) {
  const i = side < 0 ? 17 : 22
  const v = d.values,
    w = d.weight
  const pitch = v[i + 3] * unit * w
  const foot = {
    x: mix(restX, side * 0.01 * v[i], w),
    height: w * (v[i + 1] * 0.01 + d.air) + clearance(rig, side, pitch),
    z: mix(restZ, -0.01 * v[i + 2], w),
    pitch,
    yaw: -side * w * unit * v[i + 4],
  }
  if (d.ankles) {
    const [width, y, f] = d.ankles[+(side > 0)]
    const angle = pitch + d.rootPitch
    const bottom = 0.151 + Math.abs(Math.sin(angle)) * 0.18
    foot.target = [side * width * 0.01, Math.max(y * 0.01, bottom), f * 0.01]
  }
  return foot
}
