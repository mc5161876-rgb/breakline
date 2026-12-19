import { direction, dt, move } from './arena.js'
import { advanceStride, walkScale, walkBit } from './gait.js'

export const snapshotTicks = 2
export const duelDefaults = {
  delay: 100,
  knifeBoost: 20,
  bloom: 10,
  settle: 100,
  capacity: 25,
  reloadMs: 1560,
}
export const roomDefaults = {
  grenades: false,
  goal: 5,
  pickSeconds: 5,
  seconds: 75,
  speed: 5.6,
  damage: 34,
  regen: 10,
  ...duelDefaults,
}
const ticks = (ms) => Math.ceil(ms / (1000 * dt))
export const isSniper = (style) => style === 'Ridge' || style === 'Quarry'
export const sniperCapacity = 5
export const handgunCapacity = 12
export const deagleCapacity = 7
export const deagleCadence = 18

// The server keeps both timers running. Render only the equipped slot.
export function equipped(p, sidearm = p.sidearm) {
  return sidearm
    ? {
        ...p,
        sidearm: true,
        ammo: p.handgunAmmo,
        reload: p.handgunReload,
        reloadTotal: p.handgunTotal,
        cycle: 0,
      }
    : p.sidearm
      ? { ...p, sidearm: false }
      : p
}
export const cycleTicks = ticks(1000)
export const burstSize = 3
export const burstRecoveryTicks = 16
// Rooms choose Ember's interval. Delta is one simulation step quicker.
export function shotTicks(config, style = 'Delta') {
  if (style === 'Surge' || style === 'Swift') return 4
  if (style === 'Deagle') return deagleCadence
  if (style === 'Cove') return ticks(220)
  if (isSniper(style)) return cycleTicks
  return Math.max(1, ticks(config.delay) - (style === 'Delta' ? 1 : 0))
}
export const swingTicks = ticks(400)
export const finishMs = (style) => (isSniper(style) ? 400 : 0)
export const reloadTicks = (config, style) =>
  style === 'Deagle' ? ticks(1900) : ticks(config.reloadMs + finishMs(style))
export const finishFraction = (config, total) => (total ? 1 - reloadTicks(config) / total : 0)
export const spreadRadius = (degrees) => Math.tan((degrees * Math.PI) / 180)

// Run this same step for local prediction, replay and the authoritative match.
// Measure actual motion after collisions. Pushing into a wall isn't a sprint.
export function stepPlayer(p, keys, config, knife = p.knife) {
  const multiplier = knife ? 1 + config.knifeBoost / 100 : 1
  // Lose the extra horizontal speed on the same tick as the switch, even in midair.
  if (p.knife && !knife) {
    const scale = config.speed / Math.max(config.speed, Math.hypot(p.vx, p.vz))
    p.vx *= scale
    p.vz *= scale
  }
  p.knife = knife
  const { x, z } = p
  p.walk = !!(keys & walkBit)
  move(p, keys, config.speed * multiplier * (p.walk ? walkScale : 1))
  advanceStride(p, x, z)
  const speed = Math.hypot(p.vx, p.vz) / config.speed
  const fraction = p.on ? Math.min(1, Math.max(0, (speed - 0.12) / 0.66)) : 1.5
  const remaining = Math.min(p.bloom, 1.5 * config.bloom) - config.bloom / ticks(config.settle)
  p.bloom = Math.max(fraction * config.bloom, remaining > 1e-6 ? remaining : 0)
}

// Sample a uniform disk in the camera plane. Only the server rolls each shot.
// Match the aim offset shown by the client. A settled, focused shot uses the center ray.
export function shotDirection(p, random = Math.random) {
  if (p.recoil || p.recoilYaw)
    p = { ...p, yaw: p.yaw + (p.recoilYaw ?? 0), pitch: Math.min(1.5, p.pitch + (p.recoil ?? 0)) }
  const forward = direction(p)
  if (!p.bloom) return forward
  const r = Math.sqrt(random()) * spreadRadius(p.bloom)
  const angle = 2 * Math.PI * random()
  const x = Math.cos(angle) * r,
    y = Math.sin(angle) * r
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const right = [c, 0, -s]
  const up = [s * Math.sin(p.pitch), Math.cos(p.pitch), c * Math.sin(p.pitch)]
  const length = Math.hypot(1, r)
  return forward.map((v, i) => (v + x * right[i] + y * up[i]) / length)
}
