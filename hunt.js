import { Game } from './game.js'
import { graph, clear, heading, angle, stepTowards, clamp } from './god-bot.js'
import { maps } from './public/maps.js'
import { chestHeight, eyeHeight } from './public/stance.js'
import { spawn } from './public/arena.js'
import { walkBit } from './public/gait.js'
import { headCenter } from './public/pose.js'

const seats = [1, 3, 5, 7]
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const torso = (p) => ({ x: p.x, y: p.y + chestHeight(p) + 0.08, z: p.z })
const settings = {
  easy: { reaction: 65, interval: 33, spread: 0.55 },
  normal: { reaction: 40, interval: 23, spread: 0.34 },
  hard: { reaction: 23, interval: 15, spread: 0.18 },
}

// Only sample nodes in the player's connected component. Split the arena
// into sectors to keep the four encounters separate, even on a retry.
const sectors = new Map()
function posts(map) {
  if (sectors.has(map)) return sectors.get(map)
  const { width, depth } = maps[map]
  const origin = spawn(0, map)
  const startHead = headCenter(origin)
  const startTorso = torso(origin)
  const grid = graph(map)
  const groups = seats.map(() => [])
  for (const n of grid.reachable) {
    const { x, y, z } = n
    if (
      (n.i % 5 && distance(n, origin) > 16) ||
      n.stair ||
      (maps[map].sea && y < maps[map].sea.level) ||
      n.edges.filter((e) => grid.walk(n, e)).length < 2 ||
      distance(n, origin) < 8 ||
      Math.abs(x) < 2 ||
      Math.abs(z) < 2 ||
      Math.abs(x) > width * 0.42 ||
      Math.abs(z) > depth * 0.39
    )
      continue
    const post = { x, y, z, map, seat: 1, on: true, yaw: heading(n, origin) }
    if (
      clear(post, startHead) ||
      clear(post, startTorso) ||
      clear(origin, headCenter(post)) ||
      clear(origin, torso(post))
    )
      continue
    groups[(x < 0 ? 1 : 0) + (z < 0 ? 2 : 0)].push(n)
  }
  sectors.set(map, groups)
  return groups
}

// Walk between local posts. A nearby shot can turn a sentry's head but
// never permits blind fire. Breaking line of sight resets reaction time.
function sentry(p, origin, options, random) {
  const { reaction, interval, spread } = options
  const grid = graph(p.map)
  let node = origin,
    previous,
    pause = Math.floor(random() * 52)
  let seen = 0,
    heard = 0,
    lastShot = 0,
    soundBearing = 0,
    travel = 0,
    error = 0,
    high = 0
  return (target, boards) => {
    const range = distance(p, target)
    const bearing = heading(p, target)
    if (heard) heard--
    if (lastShot !== target.shot && range < (target.lastSuppressed ? 8 : 16)) {
      soundBearing = bearing
      heard = 54
    }
    lastShot = target.shot
    const center = torso(target)
    const inView = range < 2.7 || Math.abs(angle(bearing - p.yaw)) < 1.35
    const aim = inView && (clear(p, center, boards) ? center : headCenter(target))
    if (aim && (aim === center || clear(p, aim, boards))) {
      seen++
      if (seen === 1 || seen % interval === 0) {
        error = (random() * 2 - 1) * spread * (1 + range / 18)
        high = (random() * 2 - 1) * spread * 0.52
      }
      const yaw = angle(bearing - p.yaw - p.recoilYaw + Math.atan2(error, range))
      const pitch = Math.atan2(aim.y + high - p.y - eyeHeight(p), range) - p.recoil
      return {
        yaw: p.yaw + clamp(yaw, 0.13),
        pitch: p.pitch + clamp(pitch - p.pitch, 0.1),
        k: 0,
        fire:
          seen >= reaction &&
          Math.abs(yaw) < 0.04 &&
          p.bloom < 0.5 &&
          (!p.shot || p.shotAge >= interval - 1),
      }
    }
    seen = 0
    if (heard > 0) {
      return { yaw: p.yaw + clamp(angle(soundBearing - p.yaw), 0.1), pitch: p.pitch * 0.9, k: 0 }
    }
    if (pause > 0) {
      pause--
      return { yaw: p.yaw, pitch: p.pitch * 0.9, k: 0 }
    }
    if (distance(p, node) < 0.13 || ++travel > 50) {
      if (travel > 50) {
        node = grid.nearest(p, boards)
        previous = undefined
      }
      // Prefer straight runs to avoid jitter at each half-metre grid cell.
      const choices = node.edges.filter(
        (e) => e !== previous && distance(e, origin) < 5 && grid.walk(node, e, boards),
      )
      const straight =
        previous &&
        choices.find((e) => e.x === 2 * node.x - previous.x && e.z === 2 * node.z - previous.z)
      const next =
        straight && random() < 0.92
          ? straight
          : (choices[Math.floor(random() * choices.length)] ?? previous ?? node)
      previous = node
      node = next
      travel = 0
      if (next !== straight) pause = Math.floor(random() * 35)
    }
    const yaw = p.yaw + clamp(angle(heading(p, node) - p.yaw), 0.13)
    return { yaw, pitch: p.pitch * 0.9, k: walkBit | stepTowards({ ...p, yaw }, node) }
  }
}

export const validSeries = (n) => n === 1 || n === 3 || n === 5
const totals = () => ({ kills: 0, total: 0, headshots: 0, shots: 0, hits: 0, ticks: 0 })
const report = ({ ticks, ...stats }) => ({
  ...stats,
  elapsed: Math.round((ticks * 100) / 60) / 100,
})

export class Hunt extends Game {
  summary = totals()
  constructor(map, mode, difficulty, series = 1) {
    const length = validSeries(series) ? series : 1
    super(map, 4, 'elimination', (length + 1) / 2)
    this.stats = null
    this.series = length
    this.drill = mode === 'sweep' ? 'sweep' : 'hunt'
    this.difficulty =
      typeof difficulty === 'string' && Object.hasOwn(settings, difficulty) ? difficulty : 'normal'
    Object.assign(this.next, { seconds: 120, pickSeconds: 4, regen: 0 })
    for (const seat of seats) this.appearance[seat] = { style: 'Swift', suppressed: false }
    // The simulation expects a full roster for ready votes. Even-numbered
    // placeholders stay dead and rooms.js never advertises them as online.
    this.online.fill(true, 1)
    this.elapsed = this.hits = 0
  }
  connect(i) {
    if (i !== 0) return
    super.connect(i)
    this.ready.fill(true, 1)
  }
  clearScoreboard() {
    super.clearScoreboard()
    this.summary = totals()
  }
  reset(phase) {
    super.reset(phase)
    this.elapsed = this.hits = 0
    this.ready.fill(true, 1)
    this.armorSpot = null
    for (const i of [2, 4, 6]) this.players[i].hp = 0
    this.guards = []
    if (phase !== 'countdown') return
    const groups = posts(this.map)
    for (const [index, seat] of seats.entries()) {
      const group = groups[index]
      // Future arenas with a sealed sector can use the standard opposing start.
      const post =
        group[Math.floor(this.random() * group.length)] ??
        graph(this.map).nearest(this.players[seat])
      const p = this.players[seat]
      p.x = post.x
      p.y = post.y
      p.z = post.z
      p.yaw = heading(p, this.players[0])
      if (this.drill === 'hunt')
        this.guards.push({ p, think: sentry(p, post, settings[this.difficulty], this.random) })
    }
  }
  input(i, m) {
    if (
      i !== 0 ||
      !['ready', 'appearance', 'cosmetics', 'playerName', 'move', 'reload'].includes(m.type)
    )
      return
    super.input(i, m)
  }
  resolveShot(i, direction, hp) {
    const shot = super.resolveShot(i, direction, hp)
    if (!i && shot.impact.hit) this.hits++
    return shot
  }
  tick() {
    if (this.phase === 'live') {
      this.elapsed++
      for (const { p, think } of this.guards)
        if (p.hp)
          super.input(p.seat, {
            type: 'move',
            epoch: this.epoch,
            seq: p.seq + 1,
            ...think(this.players[0], this.boards),
          })
    }
    super.tick()
  }
  finish() {
    // Timing out with higher health or trading the last kill is still a loss.
    const clear = this.players[0].hp && seats.every((seat) => !this.players[seat].hp)
    super.finish(clear ? 0 : 1)
    // Only bank finished rounds. Reconnecting restarts an interrupted
    // round, but preserves the series score and already banked stats.
    const round = this.roundStats()
    for (const key of Object.keys(round)) this.summary[key] += round[key]
    this.ready.fill(true, 1)
  }
  roundStats() {
    return {
      kills: seats.filter((i) => !this.players[i].hp).length,
      total: seats.length,
      headshots: seats.filter((i) => this.players[i].fatal?.zone === 'head').length,
      shots: this.players[0].shot,
      hits: this.hits,
      ticks: this.elapsed,
    }
  }
  state() {
    return {
      ...super.state(),
      hunt: {
        mode: this.drill,
        difficulty: this.difficulty,
        ...report(this.roundStats()),
        ...(this.series > 1 && { series: this.series, summary: report(this.summary) }),
      },
    }
  }
}
