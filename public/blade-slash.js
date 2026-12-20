import * as T from './three.js'
import { wristLimit } from './blade-arm.js'
import { strikeTick, swingTicks } from './duel.js'

const v = () => new T.Vector3()
const q = () => new T.Quaternion()
const tau = 2 * Math.PI
const identity = q()
const impact = strikeTick / swingTicks
const bind = new T.Quaternion().setFromEuler(new T.Euler(1.32, 0, Math.PI))
const root = v().set(0.01, -0.42, 0.23)
const smooth = T.MathUtils.smoothstep
export const hingeKick = (t) => smooth(t, 0.583, 0.836) - smooth(t, 0.836, 1.08)
export const cutWeight = (t) => smooth(t, 0, 0.304) - smooth(t, 0.909, 1.526)

// The forearm moves across a shallow plane under the eyes. Keep its
// depth independent of wrist rotation so that turning a longer blade
// through the crosshair cannot shove the hand forward. Each family has
// a different shoulder height, width, timing, follow-through and roll.
//                    depth   high   wide  apex   low  finish   lag    twist
// prettier-ignore
const elbows = {
  Knife:       [5.42,   .489,  .937,  .263,  .672,   .546,  .005,   .07],
  Butterfly:   [5.35,   .593,  .877,  .257,  .643,   .554, -.016,  -.12],
  Sabre:       [7.04,   .445,  1.04,  .255,  .585,   .674,  .012,  -.14],
  Machete:     [6.39,   .516,  .927,  .259,  .696,   .679,  .034,   .04],
  Crescent:    [6.54,   .447,  .927,  .273,  .757,   .593,  .019,   .19],
  Karambit:    [5.66,   .707,  .922,  .256,  .588,   .527,  .007,   .01],
  Talon:       [5.71,   .647,  .968,  .234,  .574,   .566, -.014,   .21],
  Orbit:       [5.71,   .639,  .913,  .244,  .534,   .499, -.012,  -.16],
  Switchclaw:  [5.83,   .801,  .859,  .251,  .611,   .546,  .019,   .08],
}

// Unit direction of each edge at the eight phases of the cut. The
// sword passes overhead. The machete tips late, the axe drives almost
// straight down, and the two shorter blades roll over the knuckles.
// prettier-ignore
const headings = {
  Sabre:     [[.927,.291],[.694,.398],[.185,.459],[-.258,.426],[-.494,.415],[-.426,.562],[-.162,.768],[.154,.836]],
  Machete:   [[.727,.5],[.566,.431],[.173,.559],[-.211,.391],[-.555,.331],[-.523,.51],[-.225,.62],[.185,.71]],
  Crescent:  [[.887,.301],[.759,.397],[.131,.657],[-.321,.419],[-.667,.425],[-.452,.581],[-.042,.763],[.252,.789]],
  Knife:     [[.59,.488],[.456,.409],[.105,.481],[-.176,.393],[-.354,.439],[-.294,.561],[.083,.68],[.287,.741]],
  Butterfly: [[.497,.528],[.422,.509],[.037,.371],[-.239,.28],[-.481,.416],[-.301,.46],[.034,.66],[.287,.71]],
}

// Contact and tip are in model coordinates. Solving for the grip here,
// once per path, keeps the bevel leading and the hit exactly centred.
const features = {
  Knife: [-0.06, -2.38, 0.103, -3.44, 0xddedff],
  Butterfly: [-0.06, -2.38, 0.042, -3.041, 0xc98aff],
  Machete: [-0.17, -3.93, 0.115, -5.69, 0xffb348],
  Sabre: [0.26, -5.19, 0.968, -7.749, 0x88cbff],
  Crescent: [-1.86, -3.99, -1.212, -5.12, 0xff9354],
  Talon: [0.31, 2.39, 1.743, 2.8, 0xff7d37],
  Orbit: [0.31, 2.39, 1.194, 3.081, 0x72ffdf],
  Switchclaw: [0.31, 2.39, 1.235, 2.865, 0xff639c],
  Karambit: [0.31, 2.39, 1.45, 2.915, 0x83deff],
}
function authored(item, ring, reverse) {
  const name = item.name
  if (name === 'Shear' || name === 'Shear hook') return shearCut(item, reverse)
  const [y, z, pointY, pointZ, tint] = features[name]
  const contact = v().set(0, y, z),
    tip = v().set(0, pointY, pointZ)
  const grip = ring ? bind : new T.Quaternion().setFromEuler(new T.Euler(1.34, 0, -1.96))
  for (const point of [contact, tip]) point.multiply(item.scale).applyQuaternion(grip)
  const [depth, high, wide, peak, low, finish, lag, twist] = elbows[name]
  const side = reverse ? -1 : 1
  const long = name === 'Machete' || name === 'Sabre' || name === 'Crescent'
  const turn = long ? 0.38 : 0.26
  const stroke = ring
    ? [
        // The blade is drawn from the little-finger side of the fist. Allow
        // the ring to catch the light before the forearm pulls its hook in.
        [peak, wide * 0.94, high * 0.18, 1.02, -0.18, 3.63],
        [0.354, wide * 0.91, high * 0.68, 1.13, -0.08, 4.38],
        [impact, 0, 0, 0.94, 0.11, 4.96],
        [0.59 + lag * 0.45, -0.078, -low * 0.54, 0.84, 0.26, 5.23],
        [0.733 + lag, -finish, -low, 0.81, 0.28, 5.18],
        [0.849 + lag, -finish * 0.92, -low * 1.15, 0.86, 0.14, 4.68],
        [1.021, -finish * 0.62, -low * 1.15, 0.9, 0.08, 4.03],
        [1.26, -0.07, -0.63, 0.63, 0.12, 3.22],
      ]
    : [
        // Wind up beside the ear. The elbow cuts inward ahead of the wrist,
        // allowing the long blades to keep turning after the shoulder stops.
        [peak, wide, high, 0.35, -0.21, reverse ? -1.36 : 1.4],
        [0.352, wide * 0.9, high * 0.72, 0.37, -0.38, reverse ? -1.66 : 1.55],
        [impact, 0, 0, 0.42, -turn, reverse ? -1.87 : 1.85],
        [
          0.593 + lag * 0.4,
          long ? -0.117 : -0.063,
          -low * 0.65,
          0.38,
          -turn * 0.95,
          reverse ? -1.95 : 1.97,
        ],
        [0.751 + lag, -finish, -low, 0.29, -turn * 0.68, reverse ? -1.74 : 1.76],
        [0.862 + lag, -finish * 0.99, -low * 1.08, 0.35, -0.21, reverse ? -1.42 : 1.44],
        [1.005, -finish * 0.57, -low * 1.21, 0.49, -0.07, reverse ? -0.52 : 0.72],
        [1.23, -0.017, -0.626, 0.57, -0.23, reverse ? 0.71 : 0.66],
      ]
  let previous
  const keys = stroke.map(([t, x, y, pitch, yaw, roll], i) => {
    const lift = ring ? (reverse ? 0.27 : 0.07) : reverse ? 0.015 : 0.66
    const heading = ring
      ? yaw * side + (reverse ? -0.41 : 0.07)
      : reverse
        ? -0.32 - yaw
        : 0.31 - yaw
    const wrist = new T.Euler(
      pitch + lift,
      heading,
      (ring && reverse ? 2 * Math.PI - roll : roll) + twist * side,
      'YXZ',
    )
    const point = contact.clone().applyEuler(wrist)
    const orientation = q().setFromEuler(wrist)
    if (!ring) {
      let [climb, away] = headings[name][i]
      // The supinated return rolls the point clear of the outside of
      // the right sleeve as the elbow sinks below the field of view.
      if (reverse && i >= 3) {
        climb = [0.026, 0.106, 0.237, 0.313, 0.311][i - 3]
        away = Math.min(0.715, away + 0.124)
      }
      const dir = v().set(-side * Math.sqrt(1 - climb * climb - away * away), climb, -away)
      const tilt = q().setFromUnitVectors(point.clone().normalize(), dir)
      point.applyQuaternion(tilt)
      const twistGrip = reverse ? (long ? -0.91 : -0.39) : -0.56
      tilt.premultiply(q().setFromAxisAngle(dir, twistGrip))
      orientation.premultiply(tilt)
    }
    // Make neighbours share a hemisphere, then interpolate the four
    // quaternion components continuously through a vertical forearm.
    if (previous && previous.dot(orientation) < 0) {
      const { x, y, z, w } = orientation
      orientation.set(-x, -y, -z, -w)
    }
    previous = orientation
    const angles = orientation.toArray()
    const at = t === impact
    return [
      t,
      at ? -point.x : side * x * depth * 0.84,
      at ? -point.y : y * depth * 0.47,
      -depth,
      ...angles,
    ]
  })
  // The animation blend is the wind-up. Keep the shoulder target
  // fixed until the arc begins, including on a queued backhand.
  keys.unshift([0, ...keys[0].slice(1)])
  const tail = [...keys.at(-1)]
  tail[0] = 1.531
  keys.push(tail)
  const path = { sample: curve(keys), contact, tip, tint }
  // Carry the folding blade's pivot and hinge axis into the hand frame.
  if (name === 'Butterfly') {
    path.pin = item
      .getObjectByName('Butterfly edge')
      .position.clone()
      .multiply(item.scale)
      .applyQuaternion(grip)
    path.axis = v().set(1, 0, 0).applyQuaternion(grip)
  }
  return path
}

// Both weapons need the same minimum camera distance on a narrow screen.
// Fitting them separately magnifies the crossing tip over the other hand.
// Keep the authored horizontal reach and drop only the guarding wrist.
function separatePair(p, offset, drop) {
  if (offset >= 1) return
  p.z = Math.min(p.z, -4.22 / Math.max(0.18, offset))
  p.y -= drop * (1 - smooth(offset, 0.8, 1))
}

// An interrupted inspection can still be turning the hand as the new
// cut comes up. Slerping those two moving targets across a half turn
// changes direction abruptly. Add the cut relative to the resting grip.
function turnPair(hand, goal, rest, t, weight, delta) {
  if (t >= 0.304) return hand.slerp(goal, weight)
  // Let the previous catch settle before fading its last few degrees.
  hand.slerp(rest, smooth(t, 0.222, 0.304))
  delta
    .copy(rest)
    .invert()
    .multiply(goal)
    .slerp(identity, 1 - weight)
  return hand.multiply(delta)
}

// Mirror one cut between the hands. The opposing arm only turns the
// knuckles outward, keeping the tip clear of the descending blade.
function shearCut(item, guard) {
  const contact = v().set(0, 0.026, 3.14)
  const tip = v().set(0, 0.5, 4.93)
  for (const pt of [contact, tip]) pt.multiply(item.scale).applyQuaternion(bind)
  // Roll up over the cuff, keeping the leading edge in view on both
  // sides of the cut instead of hiding it behind the forearm.
  const angle = [1.13, 0.12, tau - 1.07]
  const point = contact.clone().applyEuler(new T.Euler(...angle, 'YXZ'))
  const rest = [1.25, -1.61, -5.59, 0.56, 0.36, 2.07]
  const keys = guard
    ? [
        [0, ...rest],
        [0.25, 1.41, -1.67, -5.67, 0.59, 0.41, 2.01],
        [0.55, 2.31, -2.32, -5.44, 0.66, 0.47, 1.54],
        [0.77, 2.29, -2.33, -5.41, 0.65, 0.42, 1.51],
        [1.08, ...rest],
        [1.531, ...rest],
      ]
    : [
        [0, ...rest],
        [0.124, 2.26, -0.06, -5.75, 1.02, 0.13, 3.32],
        [0.248, 3.48, 2.17, -5.91, 1.25, 0.24, 4.12],
        [0.333, 3.56, 2.29, -5.99, 1.23, 0.24, 4.53],
        [impact, -point.x, -point.y, -5.77, ...angle],
        [0.594, 0.78, -0.54, -5.73, 1.23, 0.12, tau - 1.56],
        [0.688, 0.58, -0.89, -5.83, 1.31, 0.13, tau - 1.68],
        [0.749, 1.52, -0.79, -6.21, 0.93, 0.11, 4.34],
        [0.82, 2.26, -1.15, -6.06, 0.59, 0.05, 3.76],
        [0.961, 2.66, -1.38, -5.53, 0.59, 0.03, 2.88],
        [1.164, 1.44, -1.37, -5.38, 0.82, 0.34, 2.14],
        [1.531, ...rest],
      ]
  const restTurn = q().setFromEuler(new T.Euler(...rest.slice(3), 'YXZ'))
  return { sample: curve(keys), contact, tip, tint: 0xff513e, guard, paired: true, restTurn }
}

export function slashes(group) {
  const cache = new Map()
  const soften = wristLimit()
  const centre = v(),
    point = v(),
    position = v(),
    edge = v(),
    tip = v()
  const angle = q(),
    wrist = q(),
    ready = q(),
    inverse = q()
  const sampledWrist = { position, quaternion: angle }
  const slash = cutTrail(group)
  function stroke(item, ring, offset, t, weight, reverse) {
    if (!weight) return
    if (!cache.has(item)) cache.set(item, [authored(item, ring, false), authored(item, ring, true)])
    const path = cache.get(item)[Number(reverse)]
    ready.copy(group.quaternion)
    // Keep the instant of contact at the centre in a portrait window.
    const narrow = Math.max(0.11, offset)
    const warp = (p, turn, time) => {
      if (narrow < 1) {
        // Roll about the contact line to relax the wrist and show
        // the crescent face as the camera fits the axe in portrait.
        if (item.name === 'Crescent' && !reverse) {
          const roll = 0.55 * (1 - smooth(narrow, 0.28, 0.94))
          turn.multiply(wrist.setFromAxisAngle(point.copy(path.contact).normalize(), roll))
        }
        if (path.paired) {
          // Hold the guard above the cuff and bring the returning hand
          // in a little sooner so the phone framing doesn't push it back.
          if (path.guard) p.x *= 0.44 + 0.56 * smooth(narrow, 0.27, 0.68)
          else p.x *= 1 - 0.54 * (1 - smooth(narrow, 0.26, 0.71)) * smooth(time, 0.697, 0.939)
          separatePair(p, narrow, path.guard ? 1.75 : 0)
        } else {
          point.copy(path.contact).applyQuaternion(turn)
          p.x = (p.x + point.x) * (0.34 + 0.66 * narrow) - point.x
        }
        p.x /= narrow
      }
    }
    // Route the point up over the wrist as it returns to guard. The
    // rotations are almost a half-turn apart. Shortest-path interpolation
    // alone can flip the tip down behind the sleeve on a different blade.
    function aim(time) {
      path.sample(time, position, angle)
      warp(position, angle, time)
      if (ring || !reverse || time <= 0.676) return
      path.sample(0.676, point, angle)
      const lift = smooth(time, 0.676, 1.265)
      wrist
        .set(angle.x + ready.x, angle.y + ready.y, angle.z + ready.z, angle.w + ready.w)
        .normalize()
      if (lift < 0.5) angle.slerp(wrist, 2 * lift)
      else angle.copy(wrist).slerp(ready, 2 * lift - 1)
    }
    function relax(target, time, gain) {
      if (ring) return
      const free = 1 - (smooth(time, 0.19, 0.41) - smooth(time, 0.51, 0.73))
      soften(target, offset, free * smooth(gain, 0, 0.54))
    }
    aim(t)
    group.position.lerp(position, weight)
    if (path.paired) turnPair(group.quaternion, angle, path.restTurn, t, weight, wrist)
    else group.quaternion.slerp(angle, weight)
    relax(group, t, weight)
    if (path.guard) return
    const sword = item.name === 'Sabre'
    // Fade the rotor's cutting arc as its spinning afterimage takes over.
    const fade =
      sword && !reverse
        ? smooth(t, 0.652, 0.918)
        : item.name === 'Orbit'
          ? smooth(t, 0.592, 0.716)
          : smooth(t, 0.616, 0.839)
    const power = smooth(t, 0.289, 0.472) - fade
    if (!power) return
    inverse.copy(group.quaternion).invert()
    centre.copy(group.position)
    slash.show(path.tint, power * 0.98, false, (fraction, index) => {
      const past = t - fraction * (path.paired ? 0.109 : sword ? 0.296 : 0.167)
      // The leading edge of the trail follows the same wrist correction
      // and hinge angle as the blade, even during the backhand return.
      aim(past)
      if (!ring) relax(sampledWrist, past, cutWeight(past))
      position.sub(centre)
      position.x *= narrow
      position.applyQuaternion(inverse).add(item.position)
      angle.premultiply(inverse)
      tip.copy(path.tip)
      edge.copy(path.contact)
      if (path.pin) {
        wrist.setFromAxisAngle(path.axis, -0.18 * hingeKick(past))
        tip.sub(path.pin).applyQuaternion(wrist).add(path.pin)
        edge.sub(path.pin).applyQuaternion(wrist).add(path.pin)
      }
      tip.applyQuaternion(angle).add(position)
      edge.applyQuaternion(angle).add(position)
      slash.row(index, tip, edge, sword)
    })
  }
  function strike(item, ring, offset, t, weight, reverse, prior = Infinity) {
    slash.hide()
    if (prior + t < 1.526 && t < 0.304)
      stroke(item, ring, offset, prior + t, cutWeight(prior + t), !reverse)
    stroke(item, ring, offset, t, weight, reverse)
  }
  return { strike, clear: slash.hide }
}

function cutTrail(group) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const geometry = new T.BufferGeometry()
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
  })
  material.forceSinglePass = true
  const streak = new T.Mesh(geometry, material)
  streak.visible = streak.frustumCulled = false
  streak.name = 'Cut reflection'
  group.add(streak)
  const segments = 27
  // A second caustic at the trailing edge plus separated beads. Keep
  // both effects in the same draw call and collapse the extra vertices
  // on a dry blade.
  const stride = 10
  const positions = new T.BufferAttribute(new Float32Array(3 * stride * (segments + 1)), 3)
  positions.setUsage(T.DynamicDrawUsage)
  const tint = [],
    indices = []
  for (let i = 0; i <= segments; i++) {
    for (const alpha of [0.18, 0.96, 0.37, 0])
      tint.push(1, 1, 1, alpha * (1 - i / segments) ** 1.65)
    const k = i * stride
    const fade = (1 - i / segments) ** 0.64
    for (const alpha of [0.46, 0.03, 0.02, 0.86, 0.63, 0.01]) tint.push(0.36, 0.87, 1, fade * alpha)
    if (i < segments)
      for (const j of [k, k + 1, k + 2, k + 4])
        indices.push(j, j + 1, j + stride, j + 1, j + stride + 1, j + stride)
    indices.push(k + 6, k + 7, k + 8, k + 7, k + 9, k + 8)
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 4))
  geometry.setIndex(indices)
  const point = v()
  let water = false
  return {
    hide() {
      streak.visible = false
    },
    show(color, opacity, chained, fill) {
      water = chained
      if (reduced?.matches) return
      streak.visible = true
      material.color.setHex(color)
      material.opacity = opacity
      for (let i = 0; i <= segments; i++) fill(i / segments, i)
      positions.needsUpdate = true
    },
    row(i, tip, base, sword = false) {
      let k = i * stride
      const taper = 1 - (0.92 * i) / segments
      for (const d of sword ? [-0.056, 0.008, 0.084, 0.39] : [0, 0.022, 0.094, 1]) {
        const t = water ? d : d * taper
        point.copy(tip).lerp(base, t)
        positions.setXYZ(k++, point.x, point.y, point.z)
      }
      if (!water) {
        for (let j = 0; j < 6; j++) positions.setXYZ(k++, point.x, point.y, point.z)
        return
      }
      const u = i / segments
      const curl = 0.27 + 0.17 * Math.sin(u * 9)
      const bead = i % 2 ? 0.37 + 0.17 * Math.sin(i * 3.46) : -0.08 - 0.17 * u
      for (const t of [
        curl,
        curl + 0.061,
        bead - 0.014,
        bead - 0.025,
        bead + 0.026,
        bead + 0.042,
      ]) {
        point.copy(tip).lerp(base, t)
        if (k % stride === 6) point.x += 0.082 * u
        if (k % stride === 9) point.x -= 0.089 * u
        positions.setXYZ(k++, point.x, point.y, point.z)
      }
    },
  }
}

function curve(keys) {
  const slopes = keys.map((key, i) =>
    key.map((value, j) => {
      const a = keys[i - 1],
        b = keys[i + 1]
      if (!a || !b) return 0
      const l = (value - a[j]) / (key[0] - a[0]),
        r = (b[j] - value) / (b[0] - key[0])
      return l * r > 0 ? (2 * l * r) / (l + r) : 0
    }),
  )
  const channels = []
  const orientation = new T.Euler()
  const sample = (time, p, turn) => {
    let i = 0
    while (keys[i + 1][0] < time) i++
    const a = keys[i],
      b = keys[i + 1],
      d = b[0] - a[0],
      t = (time - a[0]) / d
    const u = t * t * (3 - 2 * t),
      v = t * (1 - t) ** 2 * d,
      w = t * t * (t - 1) * d
    for (let j = 1; j < a.length; j++)
      channels[j] = a[j] + (b[j] - a[j]) * u + slopes[i][j] * v + slopes[i + 1][j] * w
    p.set(channels[1], channels[2], channels[3])
    if (a.length === 8) turn.set(channels[4], channels[5], channels[6], channels[7]).normalize()
    else turn.setFromEuler(orientation.set(channels[4], channels[5], channels[6], 'YXZ'))
  }
  return sample
}

// Undertow's right hand has a reverse grip. The left carries a forward
// edge. Neither hand releases during an attack. Each cuts from its own
// shoulder, while the other lowers to leave a lane for the passing wrist.
function tidePath(forward) {
  const contact = v().set(0, -0.195, 2.81)
  const tip = v().set(0, 0.015, 3.988)
  for (const vertex of [contact, tip]) {
    vertex.multiplyScalar(0.75)
    if (forward) {
      vertex.y *= -1
      vertex.z = 1.16 - vertex.z
    }
    vertex.applyQuaternion(bind)
  }
  const home = forward
    ? [1.88, -1.58, -5.47, 0.52, 0.18, 1.12]
    : [0.78, -1.48, -5.27, 0.58, 0.13, 2.07]
  const grip = forward ? [0.65, 0.31, 1.68] : [0.89, 0.29, tau - 1.09]
  const hit = contact.clone().applyEuler(new T.Euler(...grip, 'YXZ'))
  const cut = curve(
    forward
      ? [
          [0, ...home],
          [0.131, 2.53, -0.54, -5.61, 0.59, 0.23, 0.87],
          [0.236, 3.53, 1.01, -5.83, 0.69, 0.06, 0.42],
          [0.307, 3.68, 1.26, -5.91, 0.74, 0.15, 0.68],
          [impact, -hit.x, -hit.y, -5.62, ...grip],
          [0.58, 0.048, -0.33, -5.52, 0.68, 0.31, 1.98],
          [0.697, -0.29, -0.79, -5.83, 0.67, 0.19, 2.29],
          [0.796, -0.17, -1.1, -5.94, 0.67, 0.27, 2.23],
          [0.937, 0.62, -1.59, -5.72, 0.63, 0.27, 1.81],
          [1.093, 1.64, -1.74, -5.41, 0.64, 0.18, 1.39],
          [1.269, ...home],
          [1.531, ...home],
        ]
      : [
          [0, ...home],
          [0.122, 1.77, -0.23, -5.5, 0.95, 0.12, 3.36],
          [0.235, 3.21, 1.67, -5.71, 1.09, 0.24, 4.13],
          [0.315, 3.39, 2.11, -5.88, 1.16, 0.19, 4.45],
          [impact, -hit.x, -hit.y, -5.77, ...grip],
          [0.592, 0.97, -0.23, -5.92, 0.87, 0.28, tau - 1.35],
          [0.697, 0.67, -0.73, -6.21, 0.81, 0.24, tau - 1.47],
          [0.779, 0.89, -0.93, -6.23, 0.87, 0.25, 4.24],
          [0.879, 1.68, -1.21, -6.13, 0.94, 0.31, 3.32],
          [1.009, 1.82, -1.43, -5.63, 0.74, 0.34, 2.51],
          [1.159, 0.93, -1.39, -5.33, 0.61, 0.21, 2.13],
          [1.314, ...home],
          [1.531, ...home],
        ],
  )
  const brace = curve(
    forward
      ? [
          [0, ...home],
          [0.237, 2.15, -1.52, -5.43, 0.67, 0.24, 1.09],
          [0.49, 3.49, -1.85, -5.55, 0.62, 0.19, 0.42],
          [0.693, 3.92, -1.93, -5.59, 0.56, 0.22, 0.16],
          [0.931, 3.01, -1.89, -5.62, 0.54, 0.18, 0.64],
          [1.211, ...home],
          [1.531, ...home],
        ]
      : [
          [0, ...home],
          [0.209, 1.03, -1.37, -5.36, 0.6, 0.17, 2.25],
          [0.491, 3.04, -2.03, -6.12, 0.68, 0.39, 2.53],
          [0.689, 3.96, -2.06, -6.08, 0.72, 0.47, 2.78],
          [0.904, 2.56, -1.98, -5.94, 0.65, 0.27, 2.37],
          [1.235, ...home],
          [1.531, ...home],
        ],
  )
  const restTurn = q().setFromEuler(new T.Euler(...home.slice(3), 'YXZ'))
  return { tip, cut, brace, restTurn }
}

export function tideCuts(group, forward) {
  const slash = cutTrail(group)
  const { tip, cut, brace, restTurn } = tidePath(forward)
  const edge = v(),
    end = v(),
    normal = v(),
    p = v()
  const turn = q(),
    inverse = q()
  function sample(time, active, offset) {
    const path = active ? cut : brace
    path(time, p, turn)
    // Leave headroom at the far clip plane on tall phones.
    if (!forward && !active) p.x *= 0.49 + 0.51 * smooth(offset, 0.172, 0.321)
    // The forward grip already braces outside the cut. The reverse
    // grip needs to duck under the opposite tip on the second swing.
    separatePair(p, offset, !active && !forward ? 2 : 0)
  }
  function pose(time, active, weight, offset) {
    if (!weight) return
    sample(time, active, offset)
    p.x /= offset
    group.position.lerp(p, weight)
    turnPair(group.quaternion, turn, restTurn, time, weight, inverse)
  }
  function swing(offset, t, focus, active, prior) {
    slash.hide()
    if (t < 0.304) pose(prior + t, !active, cutWeight(prior + t), offset)
    pose(t, active, focus, offset)
    if (!active) return
    const power = smooth(t, 0.274, 0.432) - smooth(t, 0.667, 0.853)
    if (!power) return
    inverse.copy(group.quaternion).invert()
    normal.set(-0.58, 0.83, 0.11).applyQuaternion(inverse)
    slash.show(0x2ba6ff, 1.61 * power, true, (fraction, index) => {
      sample(t - 0.193 * fraction, true, offset)
      p.x -= group.position.x * offset
      p.y -= group.position.y
      p.z -= group.position.z
      p.applyQuaternion(inverse).add(root)
      turn.premultiply(inverse)
      const ripple = 0.056 * fraction * Math.sin(19 * fraction + 14 * t)
      end.copy(tip).applyQuaternion(turn).add(p).addScaledVector(normal, ripple)
      edge.copy(end).addScaledVector(normal, 0.31 + 0.72 * Math.sin(fraction * 2.69))
      slash.row(index, end, edge)
    })
  }
  return { swing, clear: slash.hide }
}
