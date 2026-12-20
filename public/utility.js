import { eyeHeight } from './stance.js'
import { direction, dt, eye, trace } from './arena.js'
import { maps } from './maps.js'

// The hand releases the item and brings the previous gear back up.
export const utilityRecoveryMs = 540
// The practice picker can refill a pack before earlier effects have ended.
export const atUtilityLimit = (effects, seat) => effects.filter((e) => e.owner === seat).length >= 2
const duration = { smoke: 7, flash: 1.25, molotov: 5 }
const radius = { smoke: 2.65, flash: 13, molotov: 2.35 }
const ticks = (seconds) => Math.round(seconds / dt)
const down = [0, -1, 0]

// Effects use world coordinates. Arena trace starts at a player's eye.
function cast(map, x, y, z, dir, boards) {
  return trace({ map, x, y: y - eye, z }, null, dir, boards).point
}
export function floorBelow(map, x, y, z, boards) {
  return cast(map, x, y, z, down, boards)[1]
}
export function visibleFrom(e, height, x, y, z, boards) {
  const dx = x - e.x,
    dy = y - (e.y + height),
    dz = z - e.z
  const d = Math.hypot(dx, dy, dz)
  if (d < 0.001) return true
  const [a, b, c] = cast(e.map, e.x, e.y + height, e.z, [dx / d, dy / d, dz / d], boards)
  return Math.hypot(a - e.x, b - e.y - height, c - e.z) >= d - 0.001
}

// A patch follows shallow ramps but cannot pass through a wall or between levels.
export function onPatch(e, x, y, z, boards) {
  return (
    Math.abs(y - e.y) < 0.8 &&
    Math.hypot(x - e.x, z - e.z) <= e.radius &&
    visibleFrom(e, 0.18, x, y + 0.18, z, boards)
  )
}

export function throwUtility(game, seat, kind) {
  if (!Object.hasOwn(duration, kind)) return
  const p = game.players[seat]
  const [x, y, z] = direction(p)
  game.effects.push({
    owner: seat,
    kind,
    map: game.map,
    x: p.x,
    y: p.y + eyeHeight(p) - 0.23,
    z: p.z,
    velocity: [10.7 * x, 4 + 10.7 * y, 10.7 * z],
    age: 0,
    active: false,
  })
}

// Record the view at the instant of the pulse. Both clients see the same outcome
// even when the next snapshot arrives after one player has already turned.
function exposure(e, p, boards) {
  const y = p.y + eyeHeight(p)
  const dx = e.x - p.x,
    dy = e.y - y,
    dz = e.z - p.z
  const d = Math.hypot(dx, dy, dz)
  if (!p.hp || d >= e.radius || !visibleFrom(e, 0, p.x, y, p.z, boards)) return 0
  const [x0, y0, z0] = direction(p)
  const facing = d < 0.1 ? 1 : Math.max(0, (x0 * dx + y0 * dy + z0 * dz) / d)
  return Math.min(1, (e.radius - d) / 7) * (0.12 + 0.88 * facing)
}

// Teammates are protected. The thrower can still be caught in the blast.
const teammate = (e, seat) => Number.isInteger(seat) && seat !== e.owner && seat % 2 === e.owner % 2

function activate(game, e) {
  delete e.velocity
  e.age = 0
  e.active = true
  e.life = ticks(duration[e.kind])
  e.radius = radius[e.kind]
  if (e.kind === 'flash')
    // During Infected, flash grenades are always survivor equipment.
    // The thrower can change sides before the grenade goes off.
    e.exposure = game.players.map((p, seat) => {
      const friendly = game.infection ? !p.infected && seat !== e.owner : teammate(e, seat)
      return friendly ? 0 : exposure(e, p, game.boards)
    })
}

function fly(game, e) {
  e.velocity[1] -= 16 * dt
  const speed = Math.hypot(...e.velocity)
  const dir = e.velocity.map((v) => v / speed)
  const [a, b, c] = cast(e.map, e.x, e.y, e.z, dir, game.boards)
  const limit = Math.hypot(a - e.x, b - e.y, c - e.z)
  const step = Math.min(speed * dt, Math.max(0, limit - 0.01))
  const { width, depth } = maps[e.map]
  const x = e.x + step * dir[0],
    z = e.z + step * dir[2]
  // Even high arcs stay inside the play space.
  const edge = Math.abs(x) >= width / 2 || Math.abs(z) >= depth / 2
  if (!edge) {
    e.x = x
    e.y += step * dir[1]
    e.z = z
  }
  const contact = edge || limit <= speed * dt + 0.01
  const sea = maps[e.map].sea
  if (sea && e.y <= sea.level + 0.012 && e.kind === 'molotov') {
    // Burning fuel is lost to the sea. Keep its lifetime finite and never
    // leave an invisible patch above the moving ocean.
    e.active = true
    e.radius = 0
    e.life = e.age
    return
  }
  if (e.kind === 'flash') {
    if (contact || e.age >= ticks(0.55)) activate(game, e)
  } else if (contact) {
    const floor = floorBelow(e.map, e.x, e.y, e.z, game.boards)
    if (e.y - floor <= 0.04) {
      e.y = floor
      activate(game, e)
    } else {
      // A side or ceiling contact drops the orb on this side of the solid.
      e.velocity = [0, Math.min(0, e.velocity[1]), 0]
    }
  }
}

export function advanceUtility(game, damage) {
  for (let i = game.effects.length - 1; i >= 0; i--) {
    const e = game.effects[i]
    e.age++
    if (!e.active) {
      fly(game, e)
      if (e.active && !e.radius) game.effects.splice(i, 1)
    } else if (e.age >= e.life) game.effects.splice(i, 1)
    else if (e.kind === 'molotov' && e.age % ticks(0.25) === 0) {
      const visit = (p, seat) => {
        const friendly = game.infection ? !p.infected && seat !== e.owner : teammate(e, seat)
        if (!friendly && p.hp > 0 && onPatch(e, p.x, p.y, p.z, game.boards))
          damage(seat, 6, e.owner)
      }
      if (game.phase === 'live') game.players.forEach(visit)
      else if (game.practice && !game.practice.respawn) visit(game.practice.target, 'dummy')
    }
  }
}
