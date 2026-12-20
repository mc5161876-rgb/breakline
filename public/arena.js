import { chooseCable, traverse } from './zipline.js'
import { collisionCells, sightTree } from './collision-cells.js'
import { hitRock, rockSupport } from './outcrop.js'
import { ridgeHeight, ridgeTrace } from './ridgeline.js'
import { maps } from './maps.js'
import { standingEye, eyeHeight, legHeight } from './stance.js'
import { headCenter } from './pose.js'

// Metres, Y up. All solid geometry lives here, including slope bounds.
export const eye = standingEye,
  radius = 0.32,
  dt = 1 / 60
// The player carries a room-owned map ID. Concurrent rooms never mutate a global arena.
export const { boxes, deck } = maps.spillway
export const validMap = (id) => typeof id === 'string' && Object.hasOwn(maps, id)
export function ground(x, z, margin = 0, map = 'spillway') {
  if (maps[map].terrain) return ridgeHeight(x, z)
  const sea = maps[map].sea
  if (sea)
    return Math.abs(x) <= sea.beam + margin && Math.abs(z) <= sea.halfLength + margin ? 0 : sea.bed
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
    crouch: 0,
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
export const bodyHeight = 1.86
const grids = new WeakMap()
function nearby(arena, x, z) {
  let cells = grids.get(arena)
  if (!cells) {
    cells = collisionCells(arena, radius)
    grids.set(arena, cells)
  }
  return cells(x, z)
}
function floor(x, z, map, feet, health) {
  const arena = maps[map ?? 'spillway']
  const obstacles = arena.obstacles ?? arena.boxes
  // The ships and rig have several floors at the same coordinates.
  // Only real plates support a player above the lowest level.
  let y = arena.sea?.bed ?? arena.lowerDeck ?? ground(x, z, radius, map)
  for (const i of nearby(arena, x, z)) {
    if (i >= arena.boxes.length && health?.[i - arena.boxes.length] === 0) continue
    const b = obstacles[i]
    // Touching a ceiling from underneath can never make it a floor.
    if (b.y >= feet + bodyHeight - 1e-8) continue
    if (overlap(x, z, b))
      y = Math.max(y, b.material === 'rock' ? rockSupport(b, x, z, radius) : b.y + b.h)
  }
  return y
}
// A stair or sloping surface can lift the head into a crossing which
// cleared the old pose. Recheck from the proposed height before accepting
// that axis. Level movement and drops need no extra collision query.
function fitsRise(p, x, z, level, health) {
  return level <= p.y || floor(x, z, p.map, level, health) <= level + 1e-8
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
  for (const b of maps[p.map ?? 'spillway'].crates) {
    if (b.y > p.y + 0.06) continue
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

// The ladder base is the face of the landing. Only engage from in front,
// within reach of a rung, facing into it. Movement never consults renderer
// meshes, and separate rooms can play on different maps in the same tick.
export function ladderAt(p, reach = 0.69) {
  const ladders = maps[p.map]?.ladders
  if (!ladders) return
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  for (const l of ladders) {
    if (p.y < l.bottom - 0.02 || p.y >= l.top) continue
    const across = (p.x - l.x) * l.dz - (p.z - l.z) * l.dx
    const gap = (l.x - p.x) * l.dx + (l.z - p.z) * l.dz
    const facing = -l.dx * sin - l.dz * cos
    if (!(Math.abs(across) <= 0.46 && gap >= 0 && gap <= reach && (p.climbing || facing > 0.6))) continue
    if (gap >= 0.22 || p.climbing) return l

    // No wall stops the last stride at a freestanding ladder. A grounded
    // approach can still catch the first rung until the feet pass it.
    // Sideways momentum, backing away and airborne dodges stay free.
    if (
      p.on &&
      Math.abs(p.y - l.bottom) < 0.03 &&
      p.vx * l.dx + p.vz * l.dz >= 0
    )
      return l
  }
}

// A deliberate backstep at the lip can reverse the climb. Never grab
// somebody falling past a landing or crossing it from the side.
export function ladderTopAt(p, threshold = -0.55) {
  if (!p.on || !(p.pitch < -0.36)) return
  const ladders = maps[p.map]?.ladders
  if (!ladders) return
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  for (const l of ladders) {
    if (Math.abs(p.y - l.top) > 0.001 || -l.dx * sin - l.dz * cos < 0.94) continue
    const across = (p.x - l.x) * l.dz - (p.z - l.z) * l.dx
    const gap = (l.x - p.x) * l.dx + (l.z - p.z) * l.dz
    if (Math.abs(across) <= 0.29 && gap >= threshold && gap <= radius) return l
  }
}

function climb(p, ladder, f, health, speed) {
  const { x, z, dx, dz, bottom, top } = ladder
  const gap = (x - p.x) * dx + (z - p.z) * dz
  const across = (p.x - x) * dz - (p.z - z) * dx
  const step = (value) => Math.max(-0.09, Math.min(0.09, value))
  // A rung catches the hands first. Ease onto the centre line and bring
  // the hips a little closer to the wall over the final half metre.
  let y = Math.max(bottom, Math.min(top, p.y + f * 3.85 * dt))
  if (y === top && gap > 0.37) y = p.y
  const rising = Math.max(0, 1 - (top - y) / 0.5)
  const nextGap = y === top ? 0.28 : p.y === top ? 0.334 : 0.4 - 0.04 * rising
  const along = p.y === top ? gap - nextGap : step(gap - nextGap)
  const side = step(across * 0.36)
  const nx = p.x + dx * along - dz * side
  const nz = p.z + dz * along + dx * side
  if (floor(nx, nz, p.map, y, health) > y + 1e-6) return false
  p.x = nx
  p.z = nz
  p.y = y
  // As soon as the front of the feet has purchase, ordinary ground
  // acceleration carries the next stride. Turning or jumping stays live.
  const stride = y === top ? Math.min(5.2, speed) : 0
  p.vx = stride * dx
  p.vz = stride * dz
  p.on = y === bottom || y === top
  p.climbing = !p.on
  p.vy = p.on ? 0 : 3.85 * f
  p.clearance = p.on ? 0 : y - bottom
  p.air = p.on ? 0 : 1
  p.landingLoad = 0
  return true
}

function onStep(arena, x, z, y) {
  for (const i of nearby(arena, x, z)) {
    const b = arena.boxes[i]
    if (b?.step && Math.abs(b.y + b.h - y) <= 0.26001 && overlap(x, z, b)) return true
  }
  return false
}

export function cableAt(p) {
  return chooseCable(p, maps[p.map]?.cables)
}

export function move(p, k, speed = 5.6, health) {
  const wasOn = p.on
  const a = +!!(k & 8) - !!(k & 4),
    f = +!!(k & 1) - !!(k & 2)
  const arena = maps[p.map ?? 'spillway']
  if (arena.cables) {
    if (p.hookHeld) {
      if (!(k & 16)) delete p.hookHeld
      else k &= ~16
    }
    if (p.ride || (k & 16 && p.on)) {
      const riding = !!p.ride
      if (traverse(p, arena.cables, k, dt, floor, health)) {
        if (p.on && k & 16) p.hookHeld = true
        return
      }
      if (riding && k & 16) {
        p.hookHeld = true
        k &= ~16
      }
    }
  }
  const swimming = arena.sea && p.y < arena.sea.level
  if (swimming) speed = Math.min(3.05, speed * 0.56)
  const v = speed / Math.max(1, Math.hypot(a, f)),
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  if (arena.ladders) {
    if (!a && !(k & 16)) {
      // Walk into the rungs to climb. Looking down lets runners pass
      // underneath. Airborne grabs still require an upward reach.
      if (p.climbing || (f > 0 && (p.on ? p.pitch >= -0.36 : p.pitch > 0.13))) {
        const ladder = ladderAt(p)
        if (ladder && climb(p, ladder, f, health, speed)) return
      } else if (f < 0 && p.pitch < -0.36) {
        // Back up to the last supported step. Include carried momentum
        // so a sprint never skips the edge after switching to Walk.
        const stride = Math.max(speed, Math.hypot(p.vx, p.vz)) * dt
        const ladder = ladderTopAt(p, radius - stride - 0.005)
        if (ladder && climb(p, ladder, -1, health, speed)) return
      }
    }
    if (p.climbing) {
      p.climbing = false
      if (k & 16) {
        p.vy = 3.1
        p.vx = 3.2 * s
        p.vz = 3.2 * c
      }
    }
  }
  const response = p.on ? 0.42 : 0.055
  const dx = (a * c - f * s) * v,
    dz = (-a * s - f * c) * v
  p.vx += (dx - p.vx) * response
  p.vz += (dz - p.vz) * response
  if (k & 16 && p.on && !swimming) {
    p.vy = jumpSpeed
    p.on = false
  }
  if (!p.on) {
    // A key-up on the takeoff tick can still carry a running jump.
    if (!dx && !dz && wasOn) crateJump(p, p.vx, p.vz)
    else crateJump(p, dx, dz)
  }
  const { deck: d, terrain, stairs } = arena
  const rise = Math.max(0.055, (Math.abs(p.vz) * dt * d.top) / (d.end - d.flat) + 1e-6)
  // Terrain uses the actual horizontal displacement, so a slow walk
  // cannot climb a steeper face than a sprint. Box ledges retain the same
  // step limit on level ground. Evaluate each axis from its own start.
  const hiking = terrain && p.on
  const canStep = p.y + (p.on ? rise : 0.001)
  const onSlope = hiking && Math.abs(p.y - ridgeHeight(p.x, p.z)) < 1e-6
  const grade = 0.62
  // A high drop can clear a low ship rail. Keep the entire collision
  // cylinder in bounds even while airborne without adding an invisible
  // bullet-stopping wall over the rail.
  const maxX = arena.width / 2 - radius,
    maxZ = arena.depth / 2 - radius
  const x = Math.max(-maxX, Math.min(maxX, p.x + p.vx * dt)),
    z = Math.max(-maxZ, Math.min(maxZ, p.z + p.vz * dt))
  const step = p.on && stairs.length && (onStep(arena, x, z, p.y) || onStep(arena, p.x, p.z, p.y))
  const limit = step ? p.y + 0.26001 : canStep
  const ledgeX = floor(x, p.z, p.map, p.y, health)
  const limitX =
    onSlope && ledgeX === ridgeHeight(x, p.z) ? p.y + grade * Math.abs(x - p.x) + 1e-6 : limit
  if (ledgeX <= limitX && fitsRise(p, x, p.z, ledgeX, health)) p.x = x
  else p.vx = edgeVelocity(p, ledgeX, p.vx, dx, speed)
  const ledgeZ = floor(p.x, z, p.map, p.y, health)
  const limitZ =
    onSlope && ledgeZ === ridgeHeight(p.x, z)
      ? ridgeHeight(p.x, p.z) + grade * Math.abs(z - p.z) + 1e-6
      : limit
  if (ledgeZ <= limitZ && fitsRise(p, p.x, z, ledgeZ, health)) p.z = z
  else p.vz = edgeVelocity(p, ledgeZ, p.vz, dz, speed)
  if (Math.abs(p.x) >= maxX && p.x * p.vx > 0) p.vx = 0
  if (Math.abs(p.z) >= maxZ && p.z * p.vz > 0) p.vz = 0
  p.vy -= gravity * dt
  let nextHeight = p.y + p.vy * dt
  // Sweep up to the underside of a crossing after resolving horizontal
  // motion. A tall arc near a deck must end below it, even on a corner.
  if (p.vy > 0) {
    const obstacles = arena.obstacles ?? arena.boxes
    for (const j of nearby(arena, p.x, p.z)) {
      if (j >= arena.boxes.length && health?.[j - arena.boxes.length] === 0) continue
      const b = obstacles[j]
      const limit = b.y - bodyHeight
      if (limit < p.y - 1e-8 || limit > nextHeight || !overlap(p.x, p.z, b)) continue
      nextHeight = limit
      p.vy = 0
    }
  }
  p.y = nextHeight
  const h = floor(p.x, p.z, p.map, p.y, health)
  const settle = step
    ? 0.26001
    : hiking
      ? Math.max(rise, grade * Math.hypot(p.vx, p.vz) * dt + 1e-6)
      : rise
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
  for (let j = 0; j < 3; j++) {
    const min = j === 0 ? b.x - b.w / 2 : j === 1 ? b.y : b.z - b.d / 2
    const size = j === 0 ? b.w : j === 1 ? b.h : b.d
    if (Math.abs(d[j]) < 1e-8) {
      if (o[j] < min || o[j] > min + size) return Infinity
      continue
    }
    const a = (min - o[j]) / d[j],
      c = a + size / d[j]
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
    if (near > far) return Infinity
  }
  return b.material === 'rock' ? hitRock(b, o, d) : near
}
function firstWall(o, d, node) {
  if (ray(o, d, node) === Infinity) return 100
  if (node.boxes) {
    let wall = 100
    for (const b of node.boxes) wall = Math.min(wall, ray(o, d, b))
    return wall
  }
  return Math.min(firstWall(o, d, node.left), firstWall(o, d, node.right))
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
  return traceTarget(castWorld(p, d, boards, sniper), target)
}

// The first obstruction depends only on this ray and this tick's arena.
// In a team match every candidate shares it, including any sniper entry.
export function castWorld(p, d, boards, sniper = false) {
  const o = [p.x, p.y + eyeHeight(p), p.z]
  const {
    boxes,
    sightBoxes,
    deck,
    terrain,
    sea,
    lowerDeck,
    boards: planks,
  } = maps[p.map ?? 'spillway']
  const slope = deck.top / (deck.end - deck.flat)
  let wall = firstWall(o, d, sightTree(sightBoxes ?? boxes))
  let wood = Infinity,
    board,
    through = false
  if (planks) {
    // A sniper can punch through just one occupied slat, never the frame
    // or the next slat on a grazing shot. Empty slots are ordinary air.
    let second = Infinity
    for (let i = 0; i < planks.length; i++) {
      if (boards?.[i] === 0) continue
      const t = ray(o, d, planks[i])
      if (t < wood) {
        second = wood
        wood = t
        board = i
      } else if (t > wood + 1e-7) second = Math.min(second, t)
    }
    through = sniper && wood < wall && Math.abs(d[planks[board].w > planks[board].d ? 2 : 0]) >= 0.5
    wall = Math.min(wall, through ? second : wood)
  }
  if (terrain) wall = ridgeTrace(o, d, wall)
  // Deck ramps are triangular prisms. Clip a ray against the two slopes and flat top.
  else if (deck.top > 0)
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
  if (d[1] < 0) wall = Math.min(wall, ((sea?.level ?? lowerDeck ?? 0) - o[1]) / d[1])
  return { o, d, wall, wood, board, through }
}

export function traceTarget({ o, d, wall, wood, board, through }, target, center) {
  let body = Infinity,
    head = Infinity
  if (target) {
    center ??= headCenter(target)
    head = headRay(o, d, center)
    // Stop the old body box at the neck. The small overlap prevents a gap.
    body = ray(o, d, {
      x: target.x,
      y: target.y,
      z: target.z,
      w: 0.72,
      d: 0.72,
      h: center.y - target.y - 0.12,
    })
  }
  const distance = Math.min(wall, body, head)
  const impact = {
    hit: distance < wall,
    distance,
    headshot: head < wall && head < body,
    legshot: body < wall && body <= head && o[1] + d[1] * body < target.y + legHeight(target),
    point: o.map((v, j) => v + d[j] * distance),
  }
  if (wood <= distance) {
    impact.board = board
    if (through) impact.entry = o.map((v, j) => v + d[j] * wood)
  }
  return impact
}
