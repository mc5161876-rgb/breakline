import { movementSounds, spatial } from './public/contacts.js'
import { deagleCadence } from './public/duel.js'
import { Game } from './game.js'
import { maps } from './public/maps.js'
import { dt, eye, ground, radius, spawn, trace } from './public/arena.js'
import { headCenter } from './public/pose.js'

// Both seats use Game.input. The challenge controller has no damage, teleport,
// clock or health overrides. Only the server constructs this opponent.
const routes = new Map()
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.6)
const clamp = (x, r) => Math.max(-r, Math.min(r, x))
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const heading = (p, to) => Math.atan2(p.x - to.x, p.z - to.z)
const cell = 0.5

// Two nodes can share a column at a bridge. Build once per arena.
// A conservative clearance allows for corner rounding and network tick steps.
function graph(id) {
  if (routes.has(id)) return routes.get(id)
  const { boxes, width, depth, deck, spawnX, spawnZ } = maps[id]
  const bridge = boxes.find((b) => b.material === 'bridge')
  const points = [],
    columns = new Map(),
    stride = 2 * width + 3
  const key = (x, z) => Math.round(x / cell) + stride * Math.round(z / cell)
  function register(x, z, y) {
    if (
      boxes.some(
        (b) =>
          b.y + b.h > y + 0.035 &&
          b.y < y + 1.87 &&
          Math.hypot(
            Math.max(0, Math.abs(b.x - x) - b.w / 2),
            Math.max(0, Math.abs(b.z - z) - b.d / 2),
          ) <
            radius + 0.14,
      )
    )
      return
    const node = { x, z, y, i: points.length, edges: [] }
    points.push(node)
    const k = key(x, z)
    if (!columns.has(k)) columns.set(k, [])
    columns.get(k).push(node)
  }
  for (let x = -width / 2 + cell; x < width / 2; x += cell)
    for (let z = -depth / 2 + cell; z < depth / 2; z += cell) {
      register(x, z, ground(x, z, radius, id))
      if (bridge && Math.abs(x) < deck.inner - radius && Math.abs(z) < bridge.d / 2 - 0.4)
        register(x, z, deck.top)
    }
  for (const p of points) {
    for (const [dx, dz] of [
      [0, cell],
      [cell, 0],
      [0, -cell],
      [-cell, 0],
    ]) {
      for (const q of columns.get(key(p.x + dx, p.z + dz)) ?? []) {
        if (
          Math.abs(p.y - q.y) <= (maps[id].terrain ? cell * 0.60 : dx ? 0.052 : (cell * deck.top) / (deck.end - deck.flat) + 0.001)
        )
          p.edges.push(q)
      }
    }
  }
  function nearest(p) {
    let best,
      low = Infinity
    for (const n of points) {
      const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + 3 * (n.y - p.y) ** 2
      if (d < low) {
        low = d
        best = n
      }
    }
    return best
  }
  function path(start, end) {
    const first = nearest(start),
      last = nearest(end)
    const prev = new Int32Array(points.length).fill(-1)
    const open = [first]
    prev[first.i] = first.i
    for (let i = 0; i < open.length && prev[last.i] === -1; i++) {
      for (const p of open[i].edges)
        if (prev[p.i] === -1) {
          prev[p.i] = open[i].i
          open.push(p)
        }
    }
    if (prev[last.i] === -1) return []
    const line = []
    for (let p = last; p !== first; p = points[prev[p.i]]) line.push(p)
    return line.reverse()
  }
  const ring = [
    [-spawnX, spawnZ],
    [width * 0.38, spawnZ - 0.4],
    [width * 0.39, 0],
    [-width * 0.38, -spawnZ],
    [spawnX, -spawnZ],
    [-width * 0.39, 0],
    [-width * 0.4, spawnZ - 0.5],
    [width * 0.38, -spawnZ],
  ]
  const patrol = ring.map(([x, z]) => nearest({ x, z, y: ground(x, z, 0, id) }))
  if (bridge) patrol.push(nearest({ x: 0, y: deck.top, z: 0 }))
  const grid = { patrol, path, nearest }
  routes.set(id, grid)
  return grid
}

function clear(p, q, boards) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    dy = q.y - p.y - eye
  const d = Math.hypot(dx, dy, dz)
  return d < 0.001 || trace(p, null, [dx / d, dy / d, dz / d], boards).distance >= d - 0.001
}
function stepTowards(p, to) {
  const sector = Math.round((angle(heading(p, to) - p.yaw) * 4) / Math.PI)
  return [1, 5, 4, 6, 2, 10, 8, 9][(sector + 8) % 8]
}
// Shared navigation and line of sight for the solo training range.
export { graph, clear, heading, angle, stepTowards, clamp }

export function challenger(id, random = Math.random, seat = 1) {
  const grid = graph(id)
  let frame = 0,
    seen = 0,
    patrol = 0,
    route = [],
    lastSeen = null,
    replan = 0,
    priorShot = 0
  let reaction = 10,
    focus = 0,
    bias = 0,
    offset = 0,
    sidestep = 0
  let lastPos = null,
    stalled = 0
  let priorContact, heard
  const listen = movementSounds((name, { gain }) => {
    heard = gain > 0.055
  })
  const origin = spawn(1 - seat, id)
  const lane = { highline: 6, mercato: 4.5, breakwater: 7.6, flare: 6, ridgeline: 4, vault: 6, blackout: 6, hollow: 4.7, noel: 4.1 }[id] ?? 7
  const flank = { x: (random() < 0.5 ? -1 : 1) * lane, z: 0, y: 0 }
  const sweep = grid.patrol.slice(1).map((p) => (seat === 1 ? p : { x: -p.x, z: -p.z, y: p.y }))
  const visit = [...(random() < 0.65 ? [flank] : []), origin, ...sweep]
  let goal = visit[0]
  function navigate(p) {
    if (lastSeen && (distance(p, lastSeen) < 0.85 || frame - lastSeen.at > 156)) {
      lastSeen = null
      replan = 0
    }
    if (!lastSeen && distance(p, goal) < 0.85) {
      patrol = (patrol + 1) % visit.length
      goal = visit[patrol]
      replan = 0
    }
    if (lastPos && distance(p, lastPos) < 0.008) stalled++
    else stalled = 0
    lastPos = { x: p.x, y: p.y, z: p.z }
    if (stalled > 15) {
      lastSeen = null
      goal = visit[(patrol = (patrol + 1) % visit.length)]
      replan = stalled = 0
    }
    if (--replan <= 0 || !route.length) {
      route = grid.path(p, lastSeen ?? goal)
      replan = 24
      if (!route.length) {
        lastSeen = null
        goal = visit[(patrol = (patrol + 1) % visit.length)]
      }
    }
    while (route.length > 1 && distance(p, route[0]) < 0.31) route.shift()
    const point = route[0] ?? goal
    let ahead = 0
    // Look further down a straight run without cutting through corners.
    while (
      ahead < Math.min(4, route.length - 1) &&
      (route[ahead + 1].x === point.x || route[ahead + 1].z === point.z)
    )
      ahead++
    const next = route[ahead] ?? point
    const face = heading(p, next)
    const yaw = p.yaw + clamp(angle(face - p.yaw), 0.18)
    return { yaw, pitch: p.pitch * 0.76, k: stepTowards({ ...p, yaw }, next), fire: false }
  }
  return (p, q, boards) => {
    frame++
    const away = distance(p, q)
    heard = false
    listen(0, q, priorContact, spatial(p, q), id, frame * dt * 1000)
    // Game mutates the players in place. Keep the previous contact state.
    priorContact = { x: q.x, y: q.y, z: q.z, hp: q.hp, on: q.on, gait: q.gait, vy: q.vy }
    const sound = q.shot !== priorShot || heard
    priorShot = q.shot
    const inView = away < 2.2 || Math.abs(angle(heading(p, q) - p.yaw)) < 1.32
    const head = headCenter(q),
      center = { x: q.x, y: q.y + 1.25, z: q.z }
    const high = inView && clear(p, head, boards)
    const middle = inView && clear(p, center, boards)
    if (!high && !middle) {
      if (seen) replan = 0
      seen = 0
      if (sound) {
        // Footfalls give the controller a coarse location, never a visible target.
        lastSeen = {
          x: Math.round(q.x / 2) * 2,
          z: Math.round(q.z / 2) * 2,
          y: Math.round(q.y),
          at: frame,
        }
        replan = 0
      }
      return navigate(p)
    }
    lastSeen = { x: q.x, y: q.y, z: q.z, at: frame }
    if (!seen++) {
      reaction = 9 + Math.floor(random() * 4)
      sidestep = random() < 0.5 ? 4 : 8
      focus = 0
    }
    if (focus-- <= 0) {
      focus = 5
      bias = random() - 0.5
      offset = random() - 0.5
    }
    const highAim = high && (!middle || seen % 46 < 22)
    const target = highAim ? head : center
    const movement = Math.min(1, Math.hypot(q.vx, q.vz) / 5)
    const spread = 0.06 + Math.min(0.12, away * 0.003) + 0.22 * movement
    const yaw =
      heading(p, { x: target.x + bias * spread, z: target.z + offset * spread }) - p.recoilYaw
    const pitch =
      Math.atan2(
        target.y - p.y - eye + offset * spread,
        Math.max(0.05, Math.hypot(p.x - target.x, p.z - target.z)),
      ) - p.recoil
    const turn = angle(yaw - p.yaw)
    const evade = p.reload || (seen > 25 && (seen - 26) % 31 < 11)
    const k = evade ? (Math.floor(seen / 31) % 2 ? sidestep : 12 - sidestep) : 0
    return {
      k,
      yaw: p.yaw + clamp(turn, 0.23),
      pitch: p.pitch + clamp(pitch - p.pitch, 0.15),
      // Release the trigger between single shots, including during reload.
      fire: !evade && seen >= reaction && Math.abs(turn) < 0.09 && p.bloom < 0.5 &&
        (!p.shot || p.shotAge >= deagleCadence - 1),
    }
  }
}

export class GodDuel extends Game {
  constructor(map) {
    super(map)
    Object.assign(this.next, { goal: 1, seconds: 45, pickSeconds: 4, grenades: false })
    this.appearance[1] = { style: 'Deagle', suppressed: false }
    this.online[1] = true
    this.attempts = 0
    this.wins = 0
    this.best = null
    this.elapsed = 0
  }
  connect(i) {
    super.connect(i)
    this.ready[1] = true
  }
  reset(phase) {
    super.reset(phase)
    this.elapsed = 0
    if (phase === 'countdown') {
      this.brain = challenger(this.map, this.random)
    }
    this.ready[1] = true
  }
  input(i, m) {
    if (i !== 0 || !['ready', 'appearance', 'move', 'reload'].includes(m.type)) return
    super.input(i, m)
  }
  tick() {
    if (this.phase === 'live') {
      this.elapsed++
      const [human, bot] = this.players
      super.input(1, {
        type: 'move',
        epoch: this.epoch,
        seq: bot.seq + 1,
        ...this.brain(bot, human, this.boards),
      })
    }
    super.tick()
  }
  finish() {
    const [human, bot] = this.players
    const won = human.hp > 0 && bot.hp === 0
    super.finish(won ? 0 : 1)
    this.ready[1] = true
    this.finishedStyle = this.appearance[0]?.style ?? 'Delta'
    this.attempts++
    if (won) {
      this.wins++
      this.best = Math.min(this.best ?? Infinity, this.elapsed)
    }
  }
  state() {
    return {
      ...super.state(),
      challenge: {
        style: this.finishedStyle,
        attempts: this.attempts,
        wins: this.wins,
        best: this.best,
        ticks: this.elapsed,
      },
    }
  }
}
