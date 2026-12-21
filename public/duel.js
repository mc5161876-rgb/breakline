import { drawSettleMs, drawTiming } from './draw-timing.js'
import { direction, dt, ladderAt, move } from './arena.js'
import { spasSpread } from './balance.js'
import {
  emotes,
  travelFraction,
  griddy,
  griddyDistance,
  griddyGait,
  stepEmote,
  cancelEmote,
  loopTick,
} from './emotes.js'
import { crouchScale, stepStance } from './stance.js'
import { advanceStride, walkScale, walkBit } from './gait.js'
import { maps } from './maps.js'

export const snapshotTicks = 2
// One client frame may catch up only as far as the room's command queue.
export const inputLimit = 8
export const duelDefaults = {
  delay: 100,
  knifeBoost: 20,
  bloom: 10,
  settle: 100,
  capacity: 25,
  reloadMs: 1950,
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
export const leverCapacity = 8
export const leverCycleTicks = ticks(550)
// Bringing the first round to the port takes longer than continuing a top-up.
export const leverFirstRoundTicks = ticks(750)
export const leverRoundTicks = ticks(600)
export const beltCapacity = 75
export const beltReloadTicks = ticks(5500)
export const spasCapacity = 8
export const spasCycleTicks = ticks(800)
export const spasShellTicks = ticks(625)
export const spasPellets = 9
export const sniperCapacity = 5
export const handgunCapacity = 12
export const deagleCapacity = 7
export const deagleCadence = 18
export const tempestCapacity = 24

// The server keeps both timers running. Render only the equipped slot.
export function equipped(p, sidearm = p.sidearm) {
  return sidearm
    ? {
        ...p,
        sidearm: true,
        ammo: p.handgunAmmo,
        reload: p.handgunReload,
        reloadTotal: p.handgunTotal,
        reloadStartAmmo: p.handgunAmmo,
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
export function shotTicks(config, style = 'Delta', fired = 0) {
  // The rails discharge in quick succession, then recharge together.
  // The server still checks the trigger, aim and obstruction on every shot.
  if (style === 'Tempest') return fired % 2 ? 6 : 3
  if (style === 'Surge' || style === 'Swift') return 4
  if (style === 'Belt') return 5
  if (style === 'Lever') return leverCycleTicks
  if (style === 'Spas') return spasCycleTicks
  if (style === 'Deagle') return deagleCadence
  if (style === 'Cove') return ticks(220)
  if (isSniper(style)) return cycleTicks
  return Math.max(1, ticks(config.delay) - (style === 'Delta' ? 1 : 0))
}
// Slow the arc through a complete windup, cut, follow-through and recovery.
// Sample contact on the same frame for every cosmetic variant.
export const swingTicks = 38
export const strikeTick = 18
export const bladeReach = 1.8
// Start reaching for the action while the support hand leaves the magazine.
// A pistol releases its locked slide during the ordinary insertion stroke.
export const reloadSpeed = 0.86
export const reloadOverlap = (style) => (style === 'Spas' ? 150 : 312)
export function reloadActionTicks(style = 'Delta') {
  if (style === 'Cove' || style === 'Deagle' || style === 'Lever') return 0
  const [, seat] = drawTiming[style] ?? drawTiming.Delta
  return ticks((seat + drawSettleMs) / reloadSpeed - reloadOverlap(style))
}
export function reloadTicks(config, style, empty = false) {
  if (style === 'Lever') return leverFirstRoundTicks
  if (style === 'Belt') return beltReloadTicks + (empty ? reloadActionTicks(style) : 0)
  const base =
    style === 'Spas'
      ? spasShellTicks
      : ticks(style === 'Deagle' ? 2150 : style === 'Tempest' ? 1950 : config.reloadMs)
  return base + (empty ? reloadActionTicks(style) : 0)
}
export const finishFraction = (config, total) =>
  total ? Math.max(0, 1 - reloadTicks(config) / total) : 0
export const spreadRadius = (degrees) => Math.tan((degrees * Math.PI) / 180)

// Run this same step for local prediction, replay and the authoritative match.
// Measure actual motion after collisions. Pushing into a wall isn't a sprint.
export function stepPlayer(p, keys, config, knife = p.knife, boards, command) {
  const sea = maps[p.map]?.sea
  if (p.emote || p.emoteRecovery || command?.emote) {
    const invalid = (sea && p.y < sea.level) || ladderAt(p)
    if (invalid && p.emote) cancelEmote(p)
    else stepEmote(p, keys, knife, invalid ? undefined : command)
    if (p.emoteRecovery) {
      // Still integrate gravity, collision, stance, stride and spread.
      keys = 0
      knife = p.knife
      command = undefined
    }
  }
  if (command) {
    p.sidearm = !!command.sidearm
    p.karambit = !!command.karambit
  }
  const multiplier = knife ? 1 + config.knifeBoost / 100 : 1
  // Lose the extra horizontal speed on the same tick as the switch, even in midair.
  if (p.knife && !knife) {
    const scale = config.speed / Math.max(config.speed, Math.hypot(p.vx, p.vz))
    p.vx *= scale
    p.vz *= scale
  }
  p.knife = knife
  const { x, z, gait } = p
  stepStance(p, keys, p.on && !p.climbing && !p.emote && !(keys & 16) && (!sea || p.y >= sea.level))
  const scale = 1 - (1 - crouchScale) * (p.crouch ?? 0)
  const stride = keys & walkBit ? Math.min(scale, walkScale) : scale
  p.walk = !p.emote && (!!(keys & walkBit) || scale <= walkScale)
  if (p.emote) {
    // Drive the usual collision solver at the choreographed speed, with
    // no boost from knives or room settings and no momentum when stopped.
    const moveDef = emotes[p.emote]
    // Sample both endpoints in the same phrase so a wrap cannot teleport
    // the dancer back to the start, even for sideways and reverse routines.
    const tick = loopTick(moveDef, p.emoteTick)
    const advance =
      moveDef === griddy ? 0 : travelFraction(moveDef, tick) - travelFraction(moveDef, tick - 1)
    const forward =
      moveDef === griddy
        ? griddyDistance(p.emoteTick, true) - griddyDistance(p.emoteTick - 1, true)
        : advance * moveDef.travel
    const across = advance ? advance * moveDef.sideTravel : 0
    const distance = across ? Math.hypot(forward, across) : Math.abs(forward)
    const facing = p.yaw
    if (across || forward < 0) p.yaw -= Math.atan2(across, forward)
    const speed = distance / dt
    p.vx = -Math.sin(p.yaw) * speed
    p.vz = -Math.cos(p.yaw) * speed
    move(p, 1, speed, boards)
    p.yaw = facing
    // Cover blocks travel, but the dancer can keep stepping in place.
    if (!p.on) cancelEmote(p)
  } else move(p, keys, config.speed * multiplier * stride, boards)
  advanceStride(p, x, z)
  if (p.emote === griddy.id) p.gait = griddyGait(gait, p.emoteTick)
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
  return offsetRay(forward, p, r, 2 * Math.PI * random())
}

function offsetRay(forward, p, r, angle) {
  const x = Math.cos(angle) * r,
    y = Math.sin(angle) * r
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const right = [c, 0, -s]
  const up = [s * Math.sin(p.pitch), Math.cos(p.pitch), c * Math.sin(p.pitch)]
  const length = Math.hypot(1, r)
  return forward.map((v, i) => (v + x * right[i] + y * up[i]) / length)
}

// Roll movement once for the center, then distribute the remaining pellets
// between staggered rings. Rotation varies the pattern without random clumps.
export function spasDirections(center, random = Math.random) {
  const pose = { yaw: Math.atan2(-center[0], -center[2]), pitch: Math.asin(center[1]) }
  const angle = random() * Math.PI * 2
  const radius = spreadRadius(spasSpread)
  const rays = [center]
  for (let i = 0; i < spasPellets - 1; i++) {
    const r = radius * ((i % 2 ? 0.88 : 0.41) + random() * 0.12)
    rays.push(offsetRay(center, pose, r, angle + (i * 2 * Math.PI) / (spasPellets - 1)))
  }
  return rays
}
