import { hitRock, rockSupport } from './outcrop.js'
import { ridgeHeight, ridgeTrace } from './ridgeline.js'
import { vaultBoards } from './vault-panels.js'
import { maps } from './maps.js'
import { headCenter } from './pose.js'

// Metres, Y up. All solid geometry lives here, including slope bounds.
export const eye = 1.62,
  radius = 0.32,
  dt = 1 / 60
// The player carries a room-owned map ID. Concurrent rooms never mutate a global arena.
export const { boxes, deck } = maps.spillway
export const validMap = (id) => typeof id === 'string' && Object.hasOwn(maps, id)
export function ground(x, z, margin = 0, map = 'spillway') {
  if (maps[map].terrain) return ridgeHeight(x, z)
  const { deck } = maps[map]
  if (Math.abs(x) + margin < deck.inner || Math.abs(x) - margin > deck.outer) return 0
  if (deck.single && Math.sign(x) * z < -deck.flat - margin) return 0
  const along = deck.single ? Math.sign(x) * z : Math.abs(z)
  return Math.max(0, Math.min(deck.top, ((deck.end - along) * deck.top) / (deck.end - deck.flat)))
}
export function spawn(i, map = 'spillway') {
  const { spawnX, spawnZ } = maps[map]
  const s = i ? -1 : 1
  return {
    seat: i,
    map,
    x: -spawnX * s,
    y: 0,
    z: spawnZ * s,
    yaw: i ? Math.PI : 0,
    pitch: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    on: true,
    gait: 0,
    air: 0,
    clearance: 0,
    landingLoad: 0,
  }
}
function overlap(x, z, b) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2)
  const dz = Math.max(0, Math.abs(z - b.z) - b.d / 2)
  return dx * dx + dz * dz < radius * radius
}
const bodyHeight = 1.86
function floor(x, z, map, feet) {
  const { boxes } = maps[map ?? 'spillway']
  let y = ground(x, z, radius, map)
  for (const b of boxes) {
    // Touching a ceiling from underneath can never make it a floor.
    if (b.y >= feet + bodyHeight - 1e-8) continue
    if (overlap(x, z, b))
      y = Math.max(y, b.material === 'rock' ? rockSupport(b, x, z, radius) : b.y + b.h)
  }
  return y
}
const gravity = 20
const jumpSpeed = 5.45

// Give a jump into a low crate enough height for the feet to clear its lip.
// The short lookahead also catches a direction pressed just after jump.
// No horizontal pull, mid-fall grab, or extra height in open ground.
function crateJump(p, dx, dz) {
  if (p.vy < jumpSpeed - 1.01 || (!dx && !dz)) return
  if (dx * p.vx + dz * p.vz < 0) return
  // Choose the arc at takeoff. Permit up to three input ticks of grace
  // for a direction pressed late, never a second impulse near the apex.
  const rays = Math.min(0.35, 2.4 / Math.hypot(dx, dz))
  const halfStep = gravity * dt * 0.5
  const peak = p.y + (p.vy - halfStep) ** 2 / (2 * gravity)
  for (const b of maps[p.map ?? 'spillway'].boxes) {
    if (b.material !== 'pale' || b.y > p.y + 0.06) continue
    const top = b.y + b.h
    if (peak >= top || top - p.y > 1.21) continue
    for (let i = 1; i <= 4; i++) {
      const t = (rays * i) / 4
      if (!overlap(p.x + dx * t, p.z + dz * t, b)) continue
      // Integrating gravity before position costs half a simulation step.
      p.vy = Math.sqrt(2 * gravity * (top + 0.1 - p.y)) + halfStep
      return
    }
  }
}

// A low lip can briefly stop displacement before the feet clear it.
// Preserve a little forward velocity only if this arc can clear that
// exact lid. Steering away releases contact immediately.
function edgeVelocity(p, level, velocity, wanted, speed) {
  if (p.on || p.vy <= 0 || velocity * wanted < 0) return 0
  const remaining = p.vy - gravity * dt * 0.5
  if (p.y + (remaining * remaining) / (2 * gravity) < level) return 0
  return Math.sign(velocity) * Math.min(0.46 * speed, Math.abs(velocity) * 0.985)
}

export function move(p, k, speed = 5.6) {
  const wasOn = p.on
  const a = +!!(k & 8) - !!(k & 4),
    f = +!!(k & 1) - !!(k & 2)
  const v = speed / Math.max(1, Math.hypot(a, f)),
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  // Enter either derrick ladder by facing the rungs and walking up
  // while looking up. Use the same contact check on server and client.
  // Releasing forward or strafing lets go without a latched input state.
  if (p.map === 'flare' && f > 0 && !a && p.pitch > 0.24 && p.y < maps.flare.deck.top) {
    const side = p.z < 0 ? 1 : -1
    const across = p.x + side * 1.14
    if (Math.abs(across) < 0.39 && -side * c > 0.84 && -side * p.z >= 3.31 && -side * p.z <= 3.73) {
      p.x -= across * 0.2
      p.z = -side * 3.5
      p.y = Math.min(maps.flare.deck.top, p.y + 3.85 * dt)
      p.vx = p.vz = 0
      p.on = p.y === maps.flare.deck.top
      p.vy = p.on ? 0 : 3.85
      p.air = p.on ? 0 : 1
      p.landingLoad = 0
      if (p.on) p.z = -side * 3.06
      return
    }
  }
  const response = p.on ? 0.42 : 0.055
  const dx = (a * c - f * s) * v,
    dz = (-a * s - f * c) * v
  p.vx += (dx - p.vx) * response
  p.vz += (dz - p.vz) * response
  if (k & 16 && p.on) {
    p.vy = jumpSpeed
    p.on = false
  }
  if (!p.on) {
    // A key-up on the takeoff tick can still carry a running jump.
    if (!dx && !dz && wasOn) crateJump(p, p.vx, p.vz)
    else crateJump(p, dx, dz)
  }
  const { deck: d, terrain } = maps[p.map ?? 'spillway']
  const rise = Math.max(0.055, (Math.abs(p.vz) * dt * d.top) / (d.end - d.flat) + 1e-6)
  // Terrain uses the actual horizontal displacement, so a slow walk
  // cannot climb a steeper face than a sprint. Box ledges retain the same
  // step limit on level ground. Evaluate each axis from its own start.
  const hiking = terrain && p.on
  const canStep = p.y + (p.on ? rise : 0.001)
  const onSlope = hiking && Math.abs(p.y - ridgeHeight(p.x, p.z)) < 1e-6
  const grade = 0.62
  const x = p.x + p.vx * dt,
    z = p.z + p.vz * dt
  const ledgeX = floor(x, p.z, p.map, p.y)
  const limitX =
    onSlope && ledgeX === ridgeHeight(x, p.z) ? p.y + grade * Math.abs(x - p.x) + 1e-6 : canStep
  if (ledgeX <= limitX) p.x = x
  else p.vx = edgeVelocity(p, ledgeX, p.vx, dx, speed)
  const ledgeZ = floor(p.x, z, p.map, p.y)
  const limitZ =
    onSlope && ledgeZ === ridgeHeight(p.x, z)
      ? ridgeHeight(p.x, p.z) + grade * Math.abs(z - p.z) + 1e-6
      : canStep
  if (ledgeZ <= limitZ) p.z = z
  else p.vz = edgeVelocity(p, ledgeZ, p.vz, dz, speed)
  p.vy -= gravity * dt
  let nextHeight = p.y + p.vy * dt
  // Sweep up to the underside of a crossing after resolving horizontal
  // motion. A tall arc near a deck must end below it, even on a corner.
  if (p.vy > 0) {
    for (const b of maps[p.map ?? 'spillway'].boxes) {
      const limit = b.y - bodyHeight
      if (limit < p.y - 1e-8 || limit > nextHeight || !overlap(p.x, p.z, b)) continue
      nextHeight = limit
      p.vy = 0
    }
  }
  p.y = nextHeight
  const h = floor(p.x, p.z, p.map, p.y)
  const settle = hiking ? Math.max(rise, grade * Math.hypot(p.vx, p.vz) * dt + 1e-6) : rise
  p.on = p.vy <= 0 && p.y <= h + (p.on ? settle : 0)
  // Shared body weight for the visible rig and the match pose. The feet
  // still meet the exact supporting plane, including the edge of a crate.
  if (p.on) {
    if (!wasOn) p.landingLoad = Math.min(1, Math.max(0, (-p.vy - 0.9) / 4.5))
    p.vy = 0
    p.y = h
    p.air = Math.max(0, (p.air ?? 0) - 0.1)
    if (p.air < 1e-6) p.air = 0
    if (!p.air) p.landingLoad = 0
  } else {
    p.air = Math.min(1, (p.air ?? 0) + 0.125)
    p.landingLoad = 0
  }
  p.clearance = Math.max(0, p.y - h)
}
export function direction({ yaw, pitch }) {
  return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
}
// Distance to the first face of a solid along the given ray.
function ray(o, d, b) {
  let near = 0,
    far = 100
  const min = [b.x - b.w / 2, b.y, b.z - b.d / 2],
    size = [b.w, b.h, b.d]
  for (let j = 0; j < 3; j++) {
    if (Math.abs(d[j]) < 1e-8) {
      if (o[j] < min[j] || o[j] > min[j] + size[j]) return Infinity
      continue
    }
    const a = (min[j] - o[j]) / d[j],
      c = a + size[j] / d[j]
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
  }
  if (near > far) return Infinity
  return b.material === 'rock' ? hitRock(b, o, d) : near
}
// Scale the ray into a unit sphere for a rounded head, equally sized for both seats.
function headRay(o, d, center) {
  const radii = [0.115, 0.135, 0.115]
  const delta = [o[0] - center.x, o[1] - center.y, o[2] - center.z]
  let a = 0,
    b = 0,
    c = -1
  for (let i = 0; i < 3; i++) {
    const v = d[i] / radii[i],
      u = delta[i] / radii[i]
    a += v * v
    b += u * v
    c += u * u
  }
  if (c <= 0) return 0
  const discriminant = b * b - a * c
  return b >= 0 || discriminant < 0 ? Infinity : (-b - Math.sqrt(discriminant)) / a
}
export function trace(p, target, d = direction(p), boards, sniper = false) {
  const o = [p.x, p.y + eye, p.z]
  const { boxes, sightBoxes, deck, terrain } = maps[p.map ?? 'spillway']
  const slope = deck.top / (deck.end - deck.flat)
  let wall = 100
  for (const b of sightBoxes ?? boxes) wall = Math.min(wall, ray(o, d, b))
  let wood = Infinity, board, through = false
  if (sightBoxes) {
    // A sniper can punch through just one occupied slat, never the frame
    // or the next slat on a grazing shot. Empty slots are ordinary air.
    let second = Infinity
    for (let i = 0; i < vaultBoards.length; i++) {
      if (boards?.[i] === 0) continue
      const t = ray(o, d, vaultBoards[i])
      if (t < wood) {
        second = wood
        wood = t
        board = i
      } else if (t > wood + 1e-7) second = Math.min(second, t)
    }
    through = sniper && Math.abs(d[0]) >= 0.5 && wood < wall
    wall = Math.min(wall, through ? second : wood)
  }
  if (terrain) wall = ridgeTrace(o, d, wall)
  // Deck ramps are triangular prisms. Clip a ray against the two slopes and flat top.
  else
    for (const s of [-1, 1]) {
      let lo = 0,
        hi = 100
      for (const [x, y, z, limit] of [
        [-s, 0, 0, -deck.inner],
        [s, 0, 0, deck.outer],
        [0, 1, 0, deck.top],
        [0, 1, s * slope, deck.end * slope],
        deck.single ? [0, 0, -s, deck.flat] : [0, 1, -s * slope, deck.end * slope],
        [0, -1, 0, 0],
      ]) {
        const a = limit - x * o[0] - y * o[1] - z * o[2],
          v = x * d[0] + y * d[1] + z * d[2]
        if (Math.abs(v) < 1e-8) {
          if (a < 0) hi = -1
        } else if (v > 0) hi = Math.min(hi, a / v)
        else lo = Math.max(lo, a / v)
      }
      if (lo <= hi) wall = Math.min(wall, lo)
    }
  if (d[1] < 0) wall = Math.min(wall, -o[1] / d[1])
  let body = Infinity,
    head = Infinity
  if (target) {
    const center = headCenter(target)
    head = headRay(o, d, center)
    // Stop the old body box at the neck. The small overlap prevents a gap.
    body = ray(o, d, { ...target, w: 0.72, d: 0.72, h: center.y - target.y - 0.12 })
  }
  const distance = Math.min(wall, body, head)
  const impact = {
    hit: distance < wall,
    distance,
    headshot: head < wall && head < body,
    legshot: body < wall && body <= head && o[1] + d[1] * body < target.y + 0.84,
    point: o.map((v, j) => v + d[j] * distance),
  }
  if (wood <= distance) {
    impact.board = board
    if (through) impact.entry = o.map((v, j) => v + d[j] * wood)
  }
  return impact
}
