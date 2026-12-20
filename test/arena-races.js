// Run with node test/arena-races.js [map ...]. Each side races independently
// with intact shutters and no gunfire. These are measured bot times. A
// player with a tighter line may reach the pickup earlier.
import { Game } from '../game.js'
import { graph, navigator } from '../bot-navigation.js'
import { dt, eye, trace } from '../public/arena.js'
import { stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'

export function live(id) {
  if (!Object.hasOwn(maps, id)) throw Error('Unknown map ' + id)
  const g = new Game(id, 4)
  for (const p of g.players) g.connect(p.seat)
  for (const p of g.players) g.input(p.seat, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  if (g.phase !== 'live') throw Error('Could not start ' + id)
  return g
}

export function shot(p, q, x, y, z, boards, sniper = false) {
  const aim = [x - p.x, y - p.y - eye, z - p.z]
  const d = Math.hypot(...aim)
  return trace(
    p,
    q,
    aim.map((v) => v / d),
    boards,
    sniper,
  )
}

function visible(p, q, boards) {
  const h = headCenter(q)
  return shot(p, q, h.x, h.y, h.z, boards).hit || shot(p, q, q.x, q.y + 1.12, q.z, boards).hit
}

// Approaching the near edge sometimes beats the route to the exact center,
// especially on maps with two ways up to a bridge.
function approaches({ map, boards, armorSpot: spot }) {
  const grid = graph(map)
  const choices = new Set([spot])
  for (const x of [-0.5, 0, 0.5])
    for (const z of [-0.5, 0, 0.5]) {
      if (!x && !z) continue
      const n = grid.nearest({ x: spot.x + x, z: spot.z + z, y: spot.y }, boards)
      if (Math.hypot(n.x - spot.x, n.z - spot.z) <= 0.85 && Math.abs(n.y - spot.y) <= 0.51)
        choices.add(n)
    }
  return choices
}

export function pickupRun(g, start, targets = [g.armorSpot], knife = false) {
  const round = new Game(g.map)
  round.online = [true]
  let best
  for (const target of targets) {
    const drive = navigator(g.map),
      p = { ...start },
      poses = [{ ...p }]
    round.players = [p]
    round.armorSpot = g.armorSpot
    for (let t = 1; t < (best?.ticks ?? 25 / dt); t++) {
      const cmd = drive.follow(p, target, g.boards)
      if (!cmd) break
      p.yaw = cmd.yaw
      p.pitch = cmd.pitch
      stepPlayer(p, cmd.k, g.config, knife, g.boards)
      poses.push({ ...p })
      round.takeArmor()
      if (!round.armorSpot) {
        best = { poses, ticks: t }
        break
      }
    }
  }
  if (!best) throw Error(g.map + ' seat ' + start.seat + ' missed armor')
  return best
}

function report(id) {
  const g = live(id),
    goals = approaches(g)
  const runs = g.players.map((p) => pickupRun(g, p, goals))
  const knives = g.players.map((p) => pickupRun(g, p, goals, true))
  const pair = (ticks) => ticks.map((t) => (t == null ? '—' : (t * dt).toFixed(2))).join(' / ')
  return [1, 2, 4].map((size) => {
    const sides = [0, 1].map((s) => g.players.filter((p) => p.seat < 2 * size && p.seat % 2 === s))
    const first = (trials) =>
      sides.map((side) => Math.min(...side.map((p) => trials[p.seat].ticks)))
    const rifle = first(runs),
      sight = [null, null]
    // Use direct head and torso lines. Stop a runner at the pickup, and
    // ignore teammate occlusion and facing to isolate the map geometry.
    for (let tick = 1; tick <= Math.max(...rifle) && sight.includes(null); tick++) {
      const at = ({ seat }) => runs[seat].poses[Math.min(tick, runs[seat].ticks)]
      for (const side of [0, 1]) {
        if (sight[side]) continue
        if (sides[side].some((p) => sides[1 - side].some((q) => visible(at(p), at(q), g.boards))))
          sight[side] = tick
      }
    }
    return {
      id,
      size,
      rifle: pair(rifle),
      knife: pair(first(knives)),
      sight: pair(sight),
      ticks: rifle[0] - rifle[1],
    }
  })
}

if (import.meta.main) {
  const requested = process.argv.slice(2)
  console.log(
    'South / north in seconds. First sight uses the rifle routes. Positive ticks favor north on armor.',
  )
  console.table((requested.length ? requested : Object.keys(maps)).flatMap(report))
}
