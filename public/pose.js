import { lowerPosture } from './low-pose.js'
import { dancePose } from './dance-pose.js'
import { griddy, isEmote } from './emotes.js'
import { griddyPose } from './griddy-pose.js'
import { bodyDip, flightWeight, absorption } from './gait.js'

export const strideRate = 0.01247
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))

function ease(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
// Both views use the same reload timeline. All offsets are relative to the authored rest pose.
export function motion(progress, tail = 0) {
  // The original handoff keeps its pace. Blend the hand onto the new accent
  // before the extra beat, then return to rest without a pause in between.
  const t = progress / (1 - tail)
  const u = tail ? (progress - (1 - tail)) / tail : 0
  const grasp = tail ? ease(0.72, 1, t) - ease(0.6, 1, u) : 0
  const pull = ease(0, 0.34, u) - ease(0.4, 0.65, u)
  const returnKick = Math.sin(Math.PI * ease(0.58, 0.88, u))
  const lift = ease(0.0, 0.24, t) - ease(0.74, 1, t)
  const reach = ease(0.08, 0.32, t) - ease(0.65, 0.92, t)
  const dip = ease(0.3, 0.47, t) - ease(0.51, 0.68, t)
  const settle = Math.sin(Math.PI * ease(0.69, 0.86, t))
  return { lift, reach, dip, settle, grasp, pull, returnKick }
}

// A short visual beat after a single shot. Keep the glove on the accent for
// its whole trip, then ease back without moving the torso or camera.
export function cycleMotion(progress, reloadProgress = 1) {
  if (!(progress > 0 && progress < 1 && reloadProgress >= 1)) return null
  const grasp = ease(0.06, 0.32, progress) - ease(0.69, 0.96, progress)
  const pull = ease(0.32, 0.46, progress) - ease(0.52, 0.66, progress)
  const returnKick = Math.sin(Math.PI * ease(0.6, 0.82, progress))
  return { lift: 0, reach: 0, dip: 0, settle: 0, grasp, pull, returnKick }
}

// Both browser and server use the same upper-body pose in metres and radians.
export function torsoPose(p, phase = p.gait ?? 0) {
  if (p.emote && isEmote(p.emote) && p.hp !== 0 && Number.isFinite(p.emoteTick))
    return p.emote === griddy.id ? griddyPose(p) : dancePose(p)
  const { flowX: vx = p.vx ?? 0, flowZ: vz = p.vz ?? 0, yaw = 0 } = p
  const velocity = p.pace ?? Math.hypot(vx, vz)
  const speed = Math.min(1, velocity / 5.6)
  const air = flightWeight(p)
  const drive = (1 - air) * speed
  const forward = -(vx * Math.sin(yaw) + vz * Math.cos(yaw)) / Math.max(5.6, velocity)
  const across = (vx * Math.cos(yaw) - vz * Math.sin(yaw)) / Math.max(5.6, velocity)
  const compression = drive * Math.cos(2 * phase - 1.3)
  const {
    lift,
    reach,
    dip: lower,
    grasp,
    pull,
    returnKick,
  } = motion(p.knife ? 1 : (p.reloadProgress ?? 1), p.reloadTail)
  return lowerPosture(p, {
    speed,
    dip: bodyDip(p, phase, velocity),
    lean:
      clamp((p.pitch ?? 0) * 0.46, -0.26, 0.26) -
      0.112 * forward -
      0.016 * compression -
      0.03 * drive -
      0.036 * air -
      0.044 * absorption(p) -
      0.18 * lift -
      0.06 * lower -
      0.09 * grasp -
      0.035 * pull +
      0.022 * returnKick,
    twist:
      -0.079 * Math.cos(phase - 0.05) * drive +
      0.05 * across +
      0.2 * reach +
      0.12 * grasp +
      0.035 * pull,
    roll:
      (p.seat === 0 ? -0.026 : 0.022) -
      0.069 * across -
      0.029 * drive * Math.sin(phase + 0.48) -
      0.1 * lift -
      0.085 * grasp,
  })
}

// Shared center measured on both exported meshes. Apply the rig's YXZ rotation
// about the Torso joint, then the player's facing, without a renderer on Node.
export function headCenter(p) {
  const { dip, lean, twist, roll, hip = 0, dance, back = 0 } = torsoPose(p)
  const pivot = 0.916
  const x = 0.026,
    y = 1.665 - pivot,
    z = -0.1
  const side = x * Math.cos(roll) - y * Math.sin(roll)
  const up = x * Math.sin(roll) + y * Math.cos(roll)
  const depth = up * Math.sin(lean) + z * Math.cos(lean)
  const facing = (p.yaw ?? 0) + (dance?.spin ?? 0)
  const forward = (dance?.forward ?? 0) - back
  const yaw = facing + twist
  return {
    x:
      p.x +
      hip * Math.cos(facing) -
      forward * Math.sin(facing) +
      side * Math.cos(yaw) +
      depth * Math.sin(yaw),
    y: p.y + pivot - dip + up * Math.cos(lean) - z * Math.sin(lean),
    z:
      p.z -
      hip * Math.sin(facing) -
      forward * Math.cos(facing) -
      side * Math.sin(yaw) +
      depth * Math.cos(yaw),
  }
}

// A late snapshot can move the estimated reload backwards. Run the local
// wrists on frame time and ease out network jitter without ever replaying
// a contact. The simulation, HUD, remote hit poses and replay keep raw time.
export function reloadClock() {
  let last = -Infinity,
    phase = 1,
    ammo,
    sidearm,
    life,
    length
  return (p, raw, now, duration) => {
    const elapsed = now - last
    if (
      phase < 1 &&
      raw < 1 &&
      duration > 0 &&
      duration === length &&
      ammo === p.ammo &&
      sidearm === p.sidearm &&
      life === p.life &&
      elapsed >= 0 &&
      elapsed < 150
    ) {
      const step = elapsed / duration
      const error = raw - (phase + step)
      phase = Math.min(
        0.999,
        phase + step + clamp(error * (1 - Math.exp(-elapsed / 85)), -step, 0.45 * step),
      )
    } else phase = raw
    last = now
    length = duration
    ammo = p.ammo
    sidearm = p.sidearm
    life = p.life
    return phase
  }
}
