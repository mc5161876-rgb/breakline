import { cableAt, ground, ladderAt, radius, spawn } from './public/arena.js'
import { launchPlate } from './public/zipline.js'
import { maps } from './public/maps.js'
import { walkBit } from './public/gait.js'

// Shared static geometry. A controller keeps its own progress, contact
// history and failures. Only queries read a room's destructible state.
const cache = new Map()
const cell = 0.5
const headroom = 1.86
const clearance = radius + 0.092
const sides = [
  [cell, 0],
  [-cell, 0],
  [0, cell],
  [0, -cell],
]
const planar = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
const sq = (x) => x * x
export const clamp = (x, r) => Math.max(-r, Math.min(r, x))
export const heading = (p, to) => Math.atan2(p.x - to.x, p.z - to.z)
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function stepTowards(p, to) {
  const sector = Math.round((angle(heading(p, to) - p.yaw) * 4) / Math.PI)
  return [1, 5, 4, 6, 2, 10, 8, 9][(sector + 8) % 8]
}

function touches(x, z, b, margin) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2)
  const dz = Math.max(0, Math.abs(z - b.z) - b.d / 2)
  return dx * dx + dz * dz < margin * margin
}

function open(node, health) {
  return !node.planks || node.planks.every((i) => health?.[i] === 0)
}

// A step run can traverse two narrow treads in one 50 cm cell. The
// directed part matters. Cutting across the side of a flight is a ledge.
function floorEdge(a, b, map) {
  const rise = b.y - a.y
  if (map.terrain && !a.stair && !b.stair) {
    // The steep face can be walked down after a drop off the lookout.
    // The reverse climb stays blocked. Deck edges still need a clear fall.
    if (rise > 0.6 * cell || rise < -cell) return false
    if (rise < -0.6 * cell)
      return (
        Math.abs(a.y - ground(a.x, a.z, 0, map.id)) < 0.001 &&
        Math.abs(b.y - ground(b.x, b.z, 0, map.id)) < 0.001
      )
    // A corner on a survey seam can be reached a few centimetres short
    // of its nominal centre. Do not turn uphill from a sheer back face.
    if (rise > 0.001 && Math.abs(a.y - ground(a.x, a.z, 0, map.id)) < 0.001) {
      const x = a.x - 0.25 * (b.x - a.x),
        z = a.z - 0.25 * (b.z - a.z)
      if (a.y - ground(x, z, 0, map.id) > 0.25 * cell * 0.62 + 0.001) return false
    }
    return true
  }
  if (Math.abs(rise) < 0.001) return true
  if (
    a.x === b.x &&
    Math.abs(rise) <= (cell * map.deck.top) / (map.deck.end - map.deck.flat) + 0.001
  )
    return true
  const stair = a.stair || b.stair
  if (!stair || Math.abs(rise) > 0.71) return false
  // A rescue boat has a recessed sole and a continuous gunwale. Like
  // move(), permit a single marked step from any side of that rim.
  if (stair.dx == null && stair.dz == null) return Math.abs(rise) <= 0.26001
  return ((b.x - a.x) * stair.dx + (b.z - a.z) * stair.dz) * rise > 0
}

export function spatialIndex(map) {
  const grid = new Map()
  const stride = Math.ceil(map.width / cell) + 4
  const key = (x, z) => Math.round(x / cell) + stride * Math.round(z / cell)
  const lookup = (x, z) => grid.get(key(x, z))
  function add(n) {
    const k = key(n.x, n.z)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(n)
  }
  return { add, lookup }
}

// Construct a column of standable positions at each sampled footprint.
// The ground, space under a gangway, and one or more decks can all be
// different destinations, even with identical X and Z coordinates.
function columns(map) {
  const points = []
  const { add, lookup } = spatialIndex(map)
  function sample(x, z, near) {
    const base = map.sea?.bed ?? map.lowerDeck ?? ground(x, z, radius, map.id)
    const lip =
      base > 0 &&
      base < map.deck.top &&
      (Math.abs(x) < map.deck.inner || Math.abs(x) > map.deck.outer)
    const levels = lip ? [] : [base]
    for (const b of near) {
      if (!b.walkable && b.material !== 'bridge' && !b.step) continue
      // Model the leading edge of the player's cylinder on stairs.
      if (!touches(x, z, b, b.step ? radius : 0.11)) continue
      const y = b.y + b.h
      if (y > base && !levels.includes(y)) levels.push(y)
    }
    next: for (const y of levels) {
      let ceiling = Infinity,
        stair
      for (const b of near) {
        if (!touches(x, z, b, b.step ? radius : clearance)) continue
        if (b.step && Math.abs(b.y + b.h - y) < 0.001) stair = b
        if (b.y + b.h <= y + 0.001) continue
        if (b.y < y + headroom - 0.001) continue next
        ceiling = Math.min(ceiling, b.y)
      }
      const n = { x, z, y, i: points.length, edges: [], ceiling, stair }
      // Vault shutters have permanent masonry behind them for movement.
      if (map.panels)
        for (let i = 0; i < map.boards.length; i++) {
          const b = map.boards[i]
          if (b.y >= y + headroom || b.y + b.h <= y || !touches(x, z, b, clearance)) continue
          ;(n.planks ??= []).push(i)
        }
      points.push(n)
      add(n)
    }
  }
  for (let x = -map.width / 2 + cell; x < map.width / 2; x += cell) {
    const slab = map.boxes.filter((b) => Math.abs(b.x - x) <= b.w / 2 + clearance)
    for (let z = -map.depth / 2 + cell; z < map.depth / 2; z += cell) {
      sample(
        x,
        z,
        slab.filter((b) => Math.abs(b.z - z) <= b.d / 2 + clearance),
      )
    }
  }
  return { points, lookup }
}

function transitions(map, points, lookup) {
  const mounts = new Map()
  for (const p of points) {
    for (const [dx, dz] of sides) {
      const adjacent = lookup(p.x + dx, p.z + dz) ?? []
      let floor = false
      for (const q of adjacent) {
        if (!floorEdge(p, q, map)) continue
        p.edges.push(q)
        floor = true
      }
      if (floor || p.y <= (map.sea?.bed ?? map.lowerDeck ?? 0)) continue
      if (map.terrain && p.y <= ground(p.x, p.z, 0, map.id) + 0.25) continue
      // A one-way drop is only legal across a clear edge, with open
      // space all the way down. Never route through a deck or a guardrail.
      for (const step of [1, 2]) {
        const col = step === 1 ? adjacent : lookup(p.x + 2 * dx, p.z + 2 * dz)
        const lower = col?.find((q) => q.y < p.y - 0.26 && q.ceiling >= p.y + headroom)
        if (lower) {
          p.edges.push(lower)
          break
        }
        if (
          map.boxes.some(
            (b) =>
              b.y + b.h > p.y + 0.001 &&
              b.y < p.y + headroom &&
              touches(p.x + dx, p.z + dz, b, clearance),
          )
        )
          break
      }
    }
  }
  // Add a diagonal only when both orthogonal approaches and the far
  // corner fit a full cylinder. Stair treads and shutters remain explicit.
  for (const p of points) {
    if (p.stair || p.planks) continue
    const pass = (n) => n.y === p.y && !n.stair && !n.planks
    const east = lookup(p.x + cell, p.z)?.find(pass)
    if (!east) continue
    for (const dz of [-cell, cell]) {
      const q = lookup(p.x + cell, p.z + dz)?.find(pass)
      if (!q || !lookup(p.x, p.z + dz)?.some(pass)) continue
      p.edges.push(q)
      q.edges.push(p)
    }
  }
  for (const l of map.ladders ?? []) {
    function end(top) {
      let best,
        score = Infinity
      for (const p of points) {
        if (Math.abs(p.y - (top ? l.top : l.bottom)) > 0.018 || !open(p)) continue
        const x = p.x - l.x,
          z = p.z - l.z
        const side = x * l.dz - z * l.dx,
          gap = (top ? 1 : -1) * (x * l.dx + z * l.dz)
        if (Math.abs(side) > 0.45 || gap < (top ? 0.06 : 0.32) || gap > 1.35) continue
        const cost = 3 * sq(side) + sq(gap - (top ? 0.56 : 0.7))
        if (cost < score) {
          best = p
          score = cost
        }
      }
      return best
    }
    const lower = end(false),
      upper = end(true)
    if (!lower || !upper) continue
    mounts.set(l, { lower, upper })
    lower.edges.push(upper)
    lower.lift = { to: upper, ladder: l }
    if (lower.ceiling >= upper.y + headroom && !upper.edges.includes(lower)) upper.edges.push(lower)
  }
  return mounts
}

// Half-metre cells can straddle both sides of a narrow opening. Add a
// straight line down each full-height shutter column, with a turning point
// clear of the jamb on either side. These belong to the shared graph, but
// the room's own plank health gates all three points.
function passages(map, points) {
  if (!map.panels) return
  for (const b of map.boards) {
    const planks = []
    let bottom = Infinity,
      top = -Infinity
    for (const [i, q] of map.boards.entries()) {
      if (q.x !== b.x || q.z !== b.z) continue
      planks.push(i)
      bottom = Math.min(bottom, q.y)
      top = Math.max(top, q.y + q.h)
    }
    if (b !== map.boards[planks[0]] || top - bottom < headroom) continue
    const axis = b.w < b.d ? 'x' : 'z'
    const cross = axis === 'x' ? 'z' : 'x'
    const blockers = map.boxes
      .concat(map.boards.filter((q, i) => !planks.includes(i)))
      .filter((q) => q.y < bottom + headroom && q.y + q.h > bottom + 0.001)
    // A post or rail can intrude into a nominal opening. Aim through
    // the remaining slot and tighten the turn before the threshold.
    const width = cross === 'x' ? 'w' : 'd'
    const depth = cross === 'x' ? 'd' : 'w'
    let left = b[cross] - b[width] / 2,
      right = left + b[width]
    for (const q of blockers) {
      if (Math.abs(q[axis] - b[axis]) > q[depth] / 2 + 0.55 + radius) continue
      if (q[cross] < b[cross]) left = Math.max(left, q[cross] + q[width] / 2)
      else right = Math.min(right, q[cross] - q[width] / 2)
    }
    const room = (right - left) / 2 - radius
    if (room < 0.035) continue
    const clear = (x, z) =>
      !blockers.some((q) => touches(x, z, q, radius + Math.min(0.08, 0.64 * room)))
    const lane = [-1, 0, 1].map((s) => ({
      [cross]: (left + right) / 2,
      [axis]: b[axis] + s * 0.55,
      y: bottom,
      edges: [],
      planks,
      passage: s === 0 ? 0.14 : Math.min(0.065, 0.65 * room),
      ceiling: top,
    }))
    if (!clear(lane[1].x, lane[1].z)) continue
    for (const s of [-1, 1]) {
      const at = lane[1 + s]
      if (!clear(at.x, at.z)) continue
      for (const n of points) {
        if (n.planks || n.stair || Math.abs(n.y - bottom) > 0.001) continue
        const outward = (n[axis] - b[axis]) * s
        if (outward < 0.55 || outward > 1.16 || Math.abs(n[cross] - at[cross]) > 0.5) continue
        if (clear((n.x + at.x) / 2, (n.z + at.z) / 2)) at.edges.push(n)
      }
    }
    if (!lane[0].edges.length || !lane[2].edges.length) continue
    for (const n of lane) {
      n.i = points.length
      points.push(n)
    }
    for (const side of [lane[0], lane[2]]) {
      for (const n of side.edges) n.edges.push(side)
      side.edges.push(lane[1])
      lane[1].edges.push(side)
    }
  }
}

// Weighted search uses estimated time, so a climb over a partition can
// beat a long detour, but crossing open water costs more than running.
// Queries execute synchronously. No room can write to the shared nodes.
function pathfinder(map, points, nearest) {
  const price = new Float64Array(points.length),
    prev = new Int32Array(points.length)
  const heap = []
  function push(node, score) {
    let i = heap.length
    while (i > 0) {
      const j = (i - 1) >> 1
      if (heap[j].score <= score) break
      heap[i] = heap[j]
      i = j
    }
    heap[i] = { node, score }
  }
  function pop() {
    const node = heap[0].node,
      tail = heap.pop()
    if (heap.length) {
      let i = 0
      while (2 * i + 1 < heap.length) {
        let j = 2 * i + 1
        if (j + 1 < heap.length && heap[j + 1].score < heap[j].score) j++
        if (heap[j].score >= tail.score) break
        heap[i] = heap[j]
        i = j
      }
      heap[i] = tail
    }
    return node
  }
  const estimate = (a, b) => {
    const x = Math.abs(a.x - b.x),
      z = Math.abs(a.z - b.z)
    return Math.max(x, z) + (Math.SQRT2 - 1) * Math.min(x, z) + Math.max(0, b.y - a.y)
  }
  return (start, end, boards, avoid) => {
    const first = nearest(start, boards),
      last = nearest(end, boards)
    if (first === last) return []
    price.fill(Infinity)
    prev.fill(-1)
    price[first.i] = 0
    prev[first.i] = first.i
    heap.length = 0
    push(first, 0)
    while (heap.length) {
      const p = pop()
      if (p === last) break
      for (const n of p.edges) {
        if (!open(n, boards)) continue
        const dy = n.y - p.y
        const travel =
          n === p.lift?.to
            ? dy * 1.5 + 1.1
            : dy < -0.71
              ? Math.sqrt(-dy) * 1.78
              : map.sea && n.y < map.sea.level
                ? 0.98
                : cell
        const cost =
          price[p.i] +
          (p.zip?.to === n
            ? (p.zip.line.ticks * 5.6) / 60
            : n.passage || p.passage
              ? planar(p, n)
              : travel * (p.x !== n.x && p.z !== n.z ? Math.SQRT2 : 1)) +
          (avoid?.has(n.i) ? 14 : 0)
        if (cost >= price[n.i]) continue
        price[n.i] = cost
        prev[n.i] = p.i
        push(n, cost + estimate(n, last) * 1.04)
      }
    }
    if (prev[last.i] === -1) return []
    const path = []
    for (let p = last; p !== first; p = points[prev[p.i]]) path.push(p)
    return path.reverse()
  }
}

export const hasGraph = (id) => cache.has(id)

export function graph(id) {
  if (cache.has(id)) return cache.get(id)
  const map = maps[id]
  const { points, lookup } = columns(map)
  const mounts = transitions(map, points, lookup)
  passages(map, points)
  return installGraph(id, points, lookup, mounts)
}

export function installGraph(id, points, lookup, mounts, reachable) {
  if (cache.has(id)) return cache.get(id)
  const map = maps[id]
  function nearest(p, boards) {
    if (points[p.i] === p && open(p, boards)) return p
    let best,
      low = Infinity
    const consider = (n) => {
      if (!open(n, boards)) return
      const v = sq(n.x - p.x) + sq(n.z - p.z) + 3 * sq(n.y - p.y)
      if (v < low) {
        low = v
        best = n
      }
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const col = lookup(p.x + i * cell, p.z + j * cell)
        if (col) for (const n of col) consider(n)
      }
    if (low > 0.49) for (const n of points) consider(n)
    return best
  }
  if (!reachable) {
    for (const line of map.cables ?? []) {
      const { start, end, dx, dz, span } = line
      const pad = nearest({
        x: start.x - (dx * 0.7 + dz * launchPlate.offset) / span,
        z: start.z + (dx * launchPlate.offset - dz * 0.7) / span,
        y: start.y,
      })
      const to = nearest(end)
      pad.edges.push(to)
      pad.zip = { line, to }
    }
    reachable = new Set([nearest(spawn(0, id))])
    for (const n of reachable) for (const q of n.edges) if (open(q)) reachable.add(q)
  }
  const path = pathfinder(map, points, nearest)
  const walk = (p, q, boards) =>
    open(q, boards) && p.lift?.to !== q && p.zip?.to !== q && floorEdge(p, q, map)
  const grid = { nearest, path, walk, open, points, reachable, mounts }
  cache.set(id, grid)
  return grid
}

// A route is a sequence of physical waypoints. Only the regular movement
// keys, view angles and shared room physics ever move a character.
function steer(p, target, slow = false, scan = 0) {
  const yaw = p.yaw + clamp(angle(heading(p, target) + scan - p.yaw), 0.18)
  const k = stepTowards({ ...p, yaw }, target)
  // A walking route may cross the base of a ladder on its way to the flag.
  const pass = p.on && k === 1 && ladderAt({ ...p, yaw })
  const pitch = pass ? -0.5 : Math.min(0.12, p.pitch * 0.73)
  return { k: k | (slow ? walkBit : 0), yaw, pitch, fire: false }
}

function climb(p, l) {
  const x = p.x - l.x,
    z = p.z - l.z
  const gap = -x * l.dx - z * l.dz
  const offset = x * l.dz - z * l.dx
  if (!p.climbing && (Math.abs(offset) > 0.26 || gap > 1.04 || gap < 0.22)) {
    return steer(p, { x: l.x - l.dx * 0.53, z: l.z - l.dz * 0.53 }, true)
  }
  const turn = angle(Math.atan2(-l.dx, -l.dz) - p.yaw)
  const yaw = p.yaw + clamp(turn, 0.18)
  const pitch = p.pitch + clamp(0.66 - p.pitch, 0.15)
  return { k: Math.abs(turn) < 0.19 && pitch > 0.13 ? 1 : 0, yaw, pitch, fire: false }
}

export function navigator(id) {
  const grid = graph(id)
  let route = [],
    index = 0,
    from,
    goal,
    blocked,
    stalled = 0,
    remaining = Infinity
  let broken = 0
  // During a match planks can only break, never regrow. A new gap can
  // shorten a route that would otherwise still be perfectly legal.
  function openings(health) {
    if (!maps[id].panels || !health) return 0
    let count = 0
    for (let i = 0; i < health.length; i++) if (health[i] === 0) count++
    return count
  }
  function reset() {
    route = []
    index = 0
    goal = blocked = undefined
    remaining = Infinity
    stalled = 0
  }
  function plan(p, end, health) {
    broken = openings(health)
    goal = { x: end.x, y: end.y, z: end.z }
    from = grid.nearest(p, health)
    route = grid.path(from, end, health, blocked)
    index = 0
    remaining = Infinity
    stalled = 0
  }
  function advance() {
    from = route[index++]
    remaining = Infinity
    stalled = 0
  }
  function follow(p, end, health, scan = 0) {
    // Finish the current flight before accepting another destination.
    if (p.ride) {
      const line = maps[id].cables[p.ride.id]
      const yaw = p.yaw + clamp(angle(line.yaw - p.yaw), 0.18)
      return { k: 0, yaw, pitch: p.pitch + clamp(-0.42 - p.pitch, 0.095), fire: false }
    }
    if (p.climbing) {
      const ladder = ladderAt(p)
      if (ladder) return climb(p, ladder)
    }
    if (
      !goal ||
      broken !== openings(health) ||
      goal.x !== end.x ||
      goal.y !== end.y ||
      goal.z !== end.z
    ) {
      reset()
      plan(p, end, health)
    }
    while (index < route.length) {
      const n = route[index]
      const delta = planar(p, n),
        dy = Math.abs(n.y - p.y)
      const next = route[index + 1],
        final = !next
      // Finish an uphill turn before following the contour. Cutting it
      // short strands the runner just below a face too steep to climb.
      const crest =
        next && maps[id].terrain && n.y - from.y > 0.18 && next.x !== from.x && next.z !== from.z
      const reach = n.passage ?? (crest ? 0.085 : final ? 0.14 : 0.21)
      if (delta < reach && dy <= (final ? 0.11 : 0.28) && p.on) {
        advance()
        continue
      }
      const left = delta + dy
      if (left < remaining - 0.034) {
        remaining = left
        stalled = 0
      } else stalled++
      if (stalled > 27 || !grid.open(n, health)) {
        // Report a failed maneuver to this controller alone. Try a
        // different edge first and retain a sole doorway if necessary.
        if (blocked?.has(n.i)) {
          reset()
          return
        }
        ;(blocked ??= new Set()).add(n.i)
        plan(p, end, health)
        continue
      }
      if (from.zip?.to === n && p.on && Math.abs(p.y - from.y) < 0.01) {
        const { line } = from.zip
        const yaw = p.yaw + clamp(angle(line.yaw - p.yaw), 0.18)
        const pitch = p.pitch + clamp(-0.47 - p.pitch, 0.12)
        if (cableAt({ ...p, yaw: line.yaw, pitch: -0.47 }) !== line) return steer(p, from, true)
        const ready = Math.abs(angle(line.yaw - yaw)) < 0.16 && Math.abs(pitch + 0.47) < 0.21
        return { k: ready ? 16 : 0, yaw, pitch, fire: false }
      }
      if (from.lift?.to === n && p.y < n.y - 0.01) return climb(p, from.lift.ladder)
      if (!p.on || p.y > n.y + 0.71) {
        // Clear the last tread with both feet before braking. In the air
        // the wider margin avoids steering past the landing.
        if (delta < (p.on ? 0.035 : 0.12))
          return { k: 0, yaw: p.yaw, pitch: p.pitch * 0.7, fire: false }
        return steer(p, n, true)
      }
      // Look ahead only on a continuous straight run. A search glance
      // never changes the requested direction or skips a corner.
      let target = n
      const dx = n.x - from.x,
        dz = n.z - from.z
      for (let j = index + 1; j < Math.min(index + 5, route.length); j++) {
        const q = route[j]
        if (q.x - target.x !== dx || q.z - target.z !== dz || !grid.walk(target, q, health)) break
        target = q
      }
      const atTurn = planar(p, target) < 0.48
      return steer(p, target, atTurn, atTurn || n.stair || n.passage ? 0 : scan)
    }
    reset()
  }
  return { follow, reset }
}
