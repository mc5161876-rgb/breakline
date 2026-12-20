import { crouchAmount } from './low-pose.js'
import { maps } from './maps.js'
// The simulation, rig and sound all measure the same unwrapped step phase.
// One foot lands per half-turn. Distance comes from the resolved movement,
// including slow walking, wall contacts, short steps and custom room speeds.
export const walkScale = 0.45
export const walkBit = 32
export const saturate = (x) => Math.max(0, Math.min(1, x))
export function ease(low, high, x) {
  const t = saturate((x - low) / (high - low))
  return t * t * (3 - 2 * t)
}
export const stepLength = (speed, walk = false) =>
  walk ? Math.min(0.814, 0.462 + 0.124 * speed) : Math.min(1.72, 0.476 + 0.167 * speed)
// Measure the shorter stride identically in the phase clock and the boot path.
const strideScale = (low) => 1 - 0.32 * low
export const strideDelta = (distance, speed, walk) => (Math.PI * distance) / stepLength(speed, walk)

export function advanceStride(p, x, z) {
  const distance = Math.hypot(p.x - x, p.z - z)
  // Transfer weight over several 60 Hz steps. Preserve the magnitude
  // separately so reversing direction doesn't pop the torso back to idle.
  const speed = Math.hypot(p.vx, p.vz)
  if (p.on && distance > 0.00015) {
    if (!p.gait) {
      // From the staggered rest pose, leave the leading boot planted.
      const dx = p.x - x,
        dz = p.z - z,
        c = Math.cos(p.yaw),
        s = Math.sin(p.yaw)
      const rightLeads = 0.18 * (c * dx - s * dz) + 0.106 * (dx * s + dz * c) > 0
      p.gait = Math.PI * ((rightLeads ? 0 : 1) + (p.walk ? 0.27 : 0.12))
    }
    p.gait += strideDelta(distance, speed, p.walk) / strideScale(crouchAmount(p))
  }
  const follow = (old, v) => {
    const next = (old ?? 0) * 0.77 + v * 0.23
    return Math.abs(v) < 0.004 && Math.abs(next) < 0.008 ? 0 : Math.abs(v - next) < 0.004 ? v : next
  }
  p.pace = follow(p.pace, speed)
  p.flowX = follow(p.flowX, p.vx)
  p.flowZ = follow(p.flowZ, p.vz)
}

// Keep weight transfer and landing compression continuous through takeoff.
// The shared simulation carries the same short envelope into both views.
export const flightWeight = (p) => ease(0, 1, p.air ?? (p.on ? 0 : 1))
export function absorption(p) {
  const t = p.air ?? 0
  return (p.landingLoad ?? 0) * ease(1, 0.62, t) * ease(0, 0.62, t)
}
export function bodyDip(p, phase, speed, slope = walkingPlane(p)) {
  const weight = 1 - flightWeight(p)
  return (strideDip(phase, speed, p.walk) + (slope?.drop ?? 0)) * weight + 0.079 * absorption(p)
}

// Rest to a quick walk, then blend into the shorter contact time of a run.
export function tempo(speed, walk) {
  const run = walk ? 0 : ease(2.58, 4.75, speed)
  const weight = ease(0.05, 2.36, speed)
  const length = stepLength(speed, walk)
  const stride = Math.min(0.642 - 0.038 * run, length * (1.04 - 0.55 * run))
  return { speed, weight, run, length, stance: stride / length, stride }
}

// Body weight compresses the stance leg just after contact. The shoulder
// settles early, leaving the trailing heel free to fold up behind the knee.
export function strideDip(phase, speed, walk) {
  const { run, weight } = tempo(speed, walk)
  return weight * (0.072 + 0.003 * run + (0.011 + 0.018 * run) * Math.cos(2 * phase - 1.12))
}

export function stridePose(player, phase, flight) {
  const { flowX: vx = player.vx ?? 0, flowZ: vz = player.vz ?? 0, yaw = 0 } = player
  const speed = player.pace ?? Math.hypot(vx, vz)
  const gait = tempo(speed, player.walk)
  const low = crouchAmount(player)
  gait.length *= strideScale(low)
  gait.stride *= strideScale(low)
  gait.weight += low * (ease(0.03, 1.24, speed) - gait.weight)
  const amount = gait.weight * (1 - (flight?.blend ?? (player.on ? 0 : 1)))
  const across = (Math.cos(yaw) * vx - Math.sin(yaw) * vz) / Math.max(0.001, speed)
  const forward = -(Math.sin(yaw) * vx + Math.cos(yaw) * vz) / Math.max(0.001, speed)
  const hip = amount * (0.024 - 0.013 * gait.run) * Math.sin(phase + 0.56)
  const pivot = amount * (0.052 + 0.04 * gait.run) * Math.cos(phase - 0.25)
  const slope = walkingPlane(player)
  return {
    ...gait,
    phase,
    amount,
    across,
    forward,
    hip,
    pivot,
    slope,
    dip: strideDip(phase, speed, player.walk) + (slope?.drop ?? 0),
    tuck: flight?.tuck ?? (player.on ? 0 : 1),
    grounded: player.on,
  }
}

// A cubic fitted through the last planted position, recovery, reach and
// the next contact. The end slopes match the ground speed at the seams.
const arc = (a, b, m, n, t) =>
  a + (m + (3 * (b - a) - 2 * m - n + (m + n - 2 * (b - a)) * t) * t) * t
export function footCurve(p, side) {
  const t = (p.phase / Math.PI + (side < 0 ? 1 : 0)) % 2
  const half = p.stride * 0.5
  if (t <= p.stance) return { offset: half - p.length * t, height: 0, pitch: 0, planted: true }
  const u = (t - p.stance) / (2 - p.stance)
  const speed = p.length * (2 - p.stance)
  const first = 0.15 + 0.032 * p.run,
    last = 0.815
  const behind = -half - first * speed * 0.53,
    lead = half + (1 - last) * speed * 0.33
  let offset
  if (u < first) offset = arc(-half, behind, -speed * first, 0, u / first)
  else if (u < last) offset = arc(behind, lead, 0, 0, (u - first) / (last - first))
  else offset = arc(lead, half, 0, -speed * (1 - last), (u - last) / (1 - last))
  const swingStart = ((1 - p.run) * Math.max(0, 1 - p.stance)) / (2 - p.stance)
  const drive = ease(swingStart, 0.38, u) * (1 - ease(0.38, 1, u))
  const pass = ease(swingStart, 0.27, u) * (1 - ease(0.745, 1, u))
  const toeOff = ease(swingStart, 0.335, u) * (1 - ease(0.335, 0.72, u))
  const reach = ease(0.6, 0.845, u) * (1 - ease(0.845, 1, u))
  const pitch =
    (-(0.42 + 0.53 * p.run) * toeOff + (0.145 + 0.115 * p.run) * reach) * (0.7 + 0.3 * p.forward)
  const fold = 1 - 0.369 * p.across * p.across - 0.16 * Math.max(0, -p.forward)
  const height = (0.057 + 0.203 * p.run * fold) * drive + (0.021 + 0.057 * p.run * fold) * pass
  return { offset, height, pitch, planted: false }
}

// Only walkable approaches can affect stance. Use a short blend at
// each landing so the hips arrive before a boot has to span the seam.
export function walkingPlane(p) {
  const d = maps[p.map]?.deck
  if (!p.on || !d || Math.abs(p.x) < d.inner - 0.32 || Math.abs(p.x) > d.outer + 0.32) return null
  const sign = d.single ? Math.sign(p.x) : Math.sign(p.z)
  const z = sign * p.z
  if (z <= d.flat - 0.68 || z >= d.end + 0.68) return null
  const slope = d.top / (d.end - d.flat)
  const fall = -sign * slope
  const y = Math.max(0, Math.min(d.top, (d.end - z) * slope))
  if (Math.abs(p.y - y) > 0.07) return null
  const blend = ease(d.flat - 0.55, d.flat + 0.08, z) * (1 - ease(d.end - 0.1, d.end + 0.55, z))
  return {
    fall,
    top: d.top - p.y,
    bottom: -p.y,
    intercept: (d.end - z) * slope - p.y,
    drop: slope * 0.19 * blend,
  }
}
