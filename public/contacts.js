import { maps } from './maps.js'
import { footSurface } from './footing.js'
import { eyeHeight, chestHeight } from './stance.js'
import { trace, validMap } from './arena.js'
import { ease } from './gait.js'

// Maximum open-air ranges in game metres, tuned per arena.
// Pressing Walk still plays the wearer's close tread. Only rival contacts
// use this path, in a duel, a challenge, and the selected replay perspective.
const runRange = {
  mercato: 10,
  spillway: 10.5,
  highline: 12,
  summit: 12,
  breakwater: 12,
  canopy: 10.5,
  flare: 10,
  vault: 10,
  ridgeline: 12,
  hollow: 9,
  blackout: 10,
  noel: 10.5,
  solstice: 11,
  freighter: 12,
  oilrig: 10.5,
}
const floorGain = { metal: 1.08, wood: 0.97, tile: 1, concrete: 1, snow: 0.79, gravel: 0.9 }

export function hearingRange(map, name, material) {
  if (name === 'walk') return 0
  const run = Math.min(12, (runRange[map] ?? 10) * (floorGain[material] ?? 1))
  if (name === 'jump') return run * 0.7
  if (name === 'land') return run * 1.125
  return run
}

export function contactPath(map, listener, p, name, material, distance) {
  const dx = p.x - listener.x,
    dz = p.z - listener.z
  const dy = (p.y ?? 0) - (listener.y ?? 0)
  distance ??= Math.hypot(dx, dy, dz)
  const range = hearingRange(map, name, material)
  if (distance >= range) return { gain: 0 }
  // Trace only at a foot plant. A low obstacle screens the sole but leaves
  // more of the sound than a wall or a whole bridge between the two players.
  function blocked(height) {
    const rise = dy + height - eyeHeight(listener)
    const length = Math.hypot(dx, rise, dz)
    return (
      length > 0.01 &&
      trace({ ...listener, map, y: listener.y ?? 0 }, null, [
        dx / length,
        rise / length,
        dz / length,
      ]).distance <
        length - 0.055
    )
  }
  const cover =
    validMap(map) && distance > 0.45 && blocked(0.14)
      ? blocked(chestHeight(p) + 0.12)
        ? 1
        : 0.42
      : 0
  const yaw = listener.yaw ?? 0
  const behind = Math.max(0, (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(0.5, distance))
  return contactFalloff(map, name, material, distance, cover, behind, dy)
}

// The listening room can measure the same open-air fade without inventing
// player locations or aiming a ray through unrelated map geometry.
export function contactFalloff(map, name, material, distance, cover = 0, behind = 0, dy = 0) {
  const range = hearingRange(map, name, material)
  if (distance >= range) return { gain: 0 }
  // Begin the fade just beyond arm's reach. At the far edge both the
  // direct sound and the send to room reflections fall to zero together.
  const progress = distance / (range * (1 - 0.26 * cover))
  if (progress >= 1) return { gain: 0 }
  const gain = 0.74 * (1 - 0.46 * cover) * (1 - ease(0.15, 1, progress))
  const cutoff =
    15800 /
    (1 + 5.8 * cover + 1.28 * behind + 0.28 * Math.min(3, Math.abs(dy)) + 2.1 * progress ** 2)
  return { gain, cutoff }
}

export function spatial(listener, p) {
  const dx = p.x - listener.x
  const dz = p.z - listener.z
  const distance = Math.hypot(dx, dz, (p.y ?? 0) - (listener.y ?? 0))
  const side = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)
  return {
    listener,
    distance,
    gain: 0.8 / (1 + distance / 12),
    pan: (0.85 * side) / Math.max(1, distance),
  }
}

export function movementSounds(play) {
  // The animation and audio share one unwrapped phase. Right lands at
  // 0, 2π, … and left at π, 3π, … . Never run another stride clock here.
  const landings = [null, null, null]
  const contactIndex = (phase) => Math.floor(phase / Math.PI + 1e-10)
  function movement(i, p, prev, location, map, nowMs = performance.now()) {
    if (!p?.hp || !prev?.hp || p.gait < prev.gait) {
      landings[i] = null
      return
    }
    function emit(name, props) {
      const { listener, ...base } = location
      const options = { ...base, ...props }
      if (listener) {
        const path = contactPath(map, listener, p, name, props.material, options.distance)
        if (!path.gain) return
        options.gain = (options.gain ?? 1) * path.gain
        options.cutoff = path.cutoff
      }
      play(name, options)
    }
    if (p.ride) {
      const ride = p.ride
      const begin = !prev.ride || prev.ride.id !== ride.id
      if (begin) emit('latch', { material: 'metal' })
      if (begin || Math.floor(ride.tick / 9) > Math.floor(prev.ride.tick / 9)) {
        const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 9.5)
        emit('pulley', { material: 'metal', rate: 0.72 + 0.38 * speed, gain: 0.64 + 0.36 * speed })
      }
      return
    }
    if (prev.ride) {
      emit(p.on ? 'brake' : 'latch', {
        material: 'metal',
        gain: p.on ? 0.95 : 0.58,
        rate: p.on ? 1 : 1.18,
      })
    }
    if (p.climbing || prev.climbing) {
      if (p.climbing && (!prev.climbing || Math.floor(p.y / 0.6) !== Math.floor(prev.y / 0.6)))
        emit('step', { material: 'metal', support: 'rail', speed: 3.8, rate: 1.1 })
      return
    }
    const water = maps[map]?.sea
    if (water && p.y < water.level) {
      if (
        prev.y >= water.level ||
        (p.gait > prev.gait && contactIndex(p.gait) !== contactIndex(prev.gait))
      )
        emit('splash', { material: 'metal', gain: prev.y >= water.level ? 0.8 : 0.33 })
      return
    }
    if (!p.on || !prev.on) {
      if (p.on) {
        emit('land', { ...footSurface(map, p), impact: Math.abs(prev.vy ?? 6) })
        landings[i] = { phase: p.gait, time: nowMs }
      } else if (prev.on && p.vy > 0)
        emit('jump', { ...footSurface(map, prev), speed: Math.hypot(prev.vx ?? 0, prev.vz ?? 0) })
      return
    }
    const travel = Math.hypot(p.x - prev.x, p.z - prev.z)
    if (!(p.gait > prev.gait) || !(travel > 1e-5 && travel < 1)) return
    const foot = contactIndex(p.gait)
    if (prev.gait !== 0 && foot === contactIndex(prev.gait)) return
    // A landing is already a contact. Do not double it when the suspended
    // pose happened to be just short of its next foot plant.
    const landed = landings[i]
    landings[i] = null
    if (landed && foot * Math.PI - landed.phase < 0.4 * Math.PI && nowMs - landed.time < 100) return
    const pan = location.pan ?? (foot % 2 ? -0.095 : 0.095)
    emit(p.walk ? 'walk' : 'step', {
      pan,
      ...footSurface(map, p, foot),
      foot,
      speed: Math.hypot(p.vx ?? 0, p.vz ?? 0),
    })
  }
  movement.reset = () => landings.fill(null)
  return movement
}
