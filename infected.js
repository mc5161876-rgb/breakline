import { direction, dt, eye, trace } from './public/arena.js'
import { roomDefaults, swingTicks } from './public/duel.js'
import { primaryChoices } from './public/gear-names.js'
import { maps } from './public/maps.js'
import { visibleFrom } from './public/utility.js'

const second = Math.round(1 / dt)
const rules = {
  ...roomDefaults,
  grenades: true,
  goal: 1,
  pickSeconds: 10,
  seconds: 150,
  knifeBoost: 35,
}

const position = ({ x, y, z }) => ({ x, y, z })
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const choose = (items, random) => items[Math.floor(random() * items.length)]

export function prepareInfection(game, phase) {
  // Keep the host's normal rules in game.next. Choose the shared kit only
  // after everyone readies, independently of the later patient zero draw.
  const weapon = phase === 'countdown' ? choose(primaryChoices, game.random) : 'Delta'
  game.config = { ...rules }
  game.appearance = game.online.map(() => ({ style: weapon, suppressed: false }))
  return { zero: -1, radar: null, knives: [] }
}

export function survivor() {
  return {
    life: 0,
    respawnTicks: 0,
    infected: false,
    points: 0,
    toss: false,
    throwKnife: false,
    insert: null,
    insertUsed: false,
  }
}

function arm(p) {
  Object.assign(p, {
    infected: true,
    knife: true,
    sidearm: false,
    karambit: false,
    utilities: [],
    toss: false,
    throwKnife: true,
    insert: null,
    insertUsed: false,
  })
}

export function outbreak(game) {
  const zero = choose(game.players, game.random)
  game.infection.zero = zero.seat
  arm(zero)
  // No queued pre-outbreak click can produce an attack.
  for (const q of game.queues) q.length = 0
  game.held.fill(false)
  game.cool.fill(0)
}

// Draw from all eight tested starts. Prefer cover, then distance from
// survivors. Never stack simultaneous spawns on top of living players.
function safeSpawn(game, start) {
  const alive = game.players.filter((p) => p.hp)
  const choices = []
  let fallback,
    bestClearance = -1
  for (let i = 0; i < 8; i++) {
    const spot = start(i, game.map)
    const clearance = Math.min(...alive.map((p) => distance(spot, p)))
    if (clearance > bestClearance) {
      bestClearance = clearance
      fallback = spot
    }
    if (clearance < 1.25) continue
    let nearest = Infinity,
      exposed = false
    for (const p of alive) {
      if (p.infected) continue
      nearest = Math.min(nearest, distance(spot, p))
      if (visibleFrom(spot, eye, p.x, p.y + eye, p.z, game.boards)) exposed = true
    }
    choices.push({ spot, score: Math.min(nearest, 18) + (!exposed && nearest > 6 ? 18 : 0) })
  }
  // A full lobby can occupy all eight safety margins simultaneously.
  // Fall back to the widest gap instead of indexing an empty candidate set.
  if (!choices.length) return fallback
  choices.sort((a, b) => b.score - a.score)
  return choose(
    choices.filter((c) => c.score >= choices[0].score - 1),
    game.random,
  ).spot
}

export function respawnInfected(game, fresh, old, start) {
  const spot =
    old.insert && !game.players.some((p) => p.hp && distance(p, old.insert) < 0.85)
      ? { ...old.insert, yaw: old.insertYaw }
      : safeSpawn(game, start)
  Object.assign(fresh, position(spot), { yaw: spot.yaw, points: old.points })
  arm(fresh)
}

function attack(game, victim, owner, weapon, distance) {
  if (game.damage(victim, 100))
    game.players[victim].fatal = { owner, weapon, zone: 'body', distance }
}

// Swept melee is intentionally more forgiving than the single thrown
// blade. Check cover to the torso and head even at point-blank range.
function slash(game, p, previousHP) {
  let victim,
    nearest = 1.9
  const [dx, dy, dz] = direction(p)
  for (const q of game.players) {
    if (!previousHP[q.seat] || q.infected) continue
    const d = distance(p, q)
    if (d > nearest) continue
    const facing = (q.x - p.x) * dx + (q.y - p.y) * dy + (q.z - p.z) * dz
    if (d > 0.4 && facing < d * 0.62) continue
    if (!visibleFrom(p, eye, q.x, q.y + 1.1, q.z) && !visibleFrom(p, eye, q.x, q.y + eye, q.z))
      continue
    nearest = d
    victim = q.seat
  }
  if (victim !== undefined) attack(game, victim, p.seat, 'Knife', nearest)
}

function fly(game, blade, previousHP) {
  const { width, depth } = maps[game.map]
  const { velocity, owner } = blade
  blade.age++
  velocity[1] -= 9.8 * dt
  const speed = Math.hypot(...velocity)
  const dir = velocity.map((v) => v / speed)
  // Trace only the segment crossed this tick. Players can dodge, and the
  // original owner needn't remain alive for a well-timed trade to land.
  const origin = { map: game.map, x: blade.x, y: blade.y - eye, z: blade.z }
  let contact = trace(origin, null, dir, game.boards),
    victim
  for (const q of game.players) {
    if (q.seat === owner || !previousHP[q.seat] || distance(origin, q) > 3) continue
    const hit = trace(origin, q, dir, game.boards)
    if (hit.hit && hit.distance < contact.distance) {
      contact = hit
      victim = q
    }
  }
  if (contact.distance <= speed * dt) {
    if (victim && !victim.infected)
      attack(game, victim.seat, owner, 'Throwing knife', distance(game.players[owner], victim))
    return false
  }
  blade.x += velocity[0] * dt
  blade.y += velocity[1] * dt
  blade.z += velocity[2] * dt
  return Math.abs(blade.x) < width / 2 && Math.abs(blade.z) < depth / 2 && blade.age < 2.5 * second
}

export function infectedActions(game, commands, previousHP) {
  const state = game.infection
  for (const p of game.players) {
    if (!p.infected) continue
    if (!p.swing) p.toss = false
    const cmd = commands[p.seat]
    if (cmd && previousHP[p.seat]) {
      if (cmd.insert && !p.insertUsed && p.on) {
        p.insertUsed = true
        p.insert = position(p)
        p.insertYaw = p.yaw
      }
      if (!p.swing && cmd.throwKnife && p.throwKnife) {
        p.throwKnife = false
        p.toss = true
        p.swing = swingTicks
        state.knives.push({
          owner: p.seat,
          x: p.x,
          y: p.y + eye - 0.1,
          z: p.z,
          age: 0,
          velocity: direction(p).map((v) => v * 32),
        })
      } else if (!p.swing && cmd.swing) {
        p.swing = swingTicks
        slash(game, p, previousHP)
      }
    }
    const mark = p.insert
    if (
      mark &&
      game.players.some(
        (q) =>
          !q.infected &&
          q.hp &&
          Math.abs(mark.y - q.y) < 0.9 &&
          distance(mark, q) < 1.25 &&
          visibleFrom(q, eye, mark.x, mark.y + 0.1, mark.z),
      )
    )
      p.insert = null
  }
  state.knives = state.knives.filter((blade) => fly(game, blade, previousHP))
}

export function scoreInfection(game, previousHP) {
  // Apply all conversions after both sides have fired. A simultaneous
  // trade still counts as an infection, regardless of the seat order.
  let converted = 0
  for (const p of game.players) {
    if (p.hp || (p.infected && !previousHP[p.seat])) continue
    if (p.fatal) game.players[p.fatal.owner].points += 100
    if (!p.infected) converted++
    p.infected = true
    p.throwKnife = false
    p.respawnTicks = 3 * second
  }
  const survivors = game.players.filter((p) => !p.infected)
  game.ticks += converted * 30 * second
  for (const p of survivors) p.points += 100 * converted
  if (!survivors.length) return game.finish(1)
  if (--game.ticks === 0) return game.finish(0)
  if (survivors.length === 1) {
    // The location is sampled once per sweep, never tracked through walls.
    game.sweepTicks++
    if (game.sweepTicks === 10 * second) game.infection.radar = position(survivors[0])
    if (game.sweepTicks === 12 * second) {
      game.infection.radar = null
      game.sweepTicks = 2 * second
    }
  }
}
