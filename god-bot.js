import { movementSounds, spatial } from './public/contacts.js'
import { Game } from './game.js'
import { maps } from './public/maps.js'
import { siding, yard } from './public/highline.js'
import { rig } from './public/oilrig.js'
import { skyLevel } from './public/solstice.js'
import { chestHeight, eyeHeight } from './public/stance.js'
import { dt, ground, spawn, trace } from './public/arena.js'
import { headCenter } from './public/pose.js'
import { graph, navigator, clamp, angle, heading, stepTowards } from './bot-navigation.js'

// Both seats use Game.input. The challenge controller has no damage, teleport,
// clock or health overrides. Only the server constructs this opponent.
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.6)

function clear(p, q, boards) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    dy = q.y - p.y - eyeHeight(p)
  const d = Math.hypot(dx, dy, dz)
  return d < 0.001 || trace(p, null, [dx / d, dy / d, dz / d], boards).distance >= d - 0.001
}
// Shared navigation and line of sight for the solo training range.
export { graph, clear, heading, angle, stepTowards, clamp }

// With no current visual or audible contact, search the other start, the
// command decks and the outside lanes. The search depends on static map
// geometry and the bot's route choice, never a hidden opponent's position.
export function patrol(id, seat, grid, random) {
  const { width, spawnZ, deck, sea, lowerDeck } = maps[id]
  const side = seat === 1 ? 1 : -1
  const flank = random() < 0.5 ? -1 : 1
  const origin = spawn(1 - seat, id)
  const lane =
    {
      highline: 6,
      mercato: 4.5,
      breakwater: 7.6,
      flare: 6,
      ridgeline: 4,
      vault: 6,
      blackout: 6,
      hollow: 4.7,
      noel: 4.1,
      solstice: 6,
    }[id] ?? 7
  const goals = []
  const add = (p) => {
    const n = grid.nearest(p)
    if (grid.reachable.has(n)) goals.push(n)
  }
  const opening = random()
  if (id === 'oilrig') {
    // Cover the process floor before searching the decks. A fixed first
    // turn let a waiting player pre-aim the same aisle on every attempt.
    if (opening < 0.33) add({ x: 0, z: 0, y: 0 })
    else if (opening < 0.67) add({ x: 10 * flank, z: -0.5 * flank, y: 0 })
    else add({ x: 4.5 * flank, z: 7.5 * side, y: 0 })
  } else if (id === 'freighter') {
    // Sweep the pickup, an inner aisle, or the reefer and its outer
    // approach before heading for the opposite start.
    if (opening < 0.33) add({ x: 0, z: 0, y: 0 })
    else if (opening < 0.66) add({ x: 4.8 * flank, z: 0, y: 0 })
    else add({ x: 7.25 * flank, z: -7 * side, y: 0 })
  } else if (id === 'solstice') {
    // Vary the height of the first contact. The sky lounge overlooks
    // the pickup, the promenade bypasses it, and the last route heads
    // directly for the other end of the ship.
    if (opening < 0.25) add({ x: 0, z: 0, y: 0 })
    else if (opening < 0.5) add({ x: lane * flank, z: 0, y: 0 })
    else if (opening < 0.75) add({ x: -1.5 * side, z: -5 * side, y: skyLevel })
  } else if (opening < 0.65 && !sea) add({ x: flank * lane, z: 0, y: 0 })
  add(origin)
  // The two back rooms in the hospital have recessed bays behind the
  // stretcher lanes. Sweep each end, then cross through the other wing.
  if (id === 'blackout') {
    for (const s of [side, -side]) {
      add({ x: -13.65 * s, z: 9.5 * s, y: 0 })
      add({ x: -13.65 * s, z: -9.5 * s, y: 0 })
    }
  }

  // Return through the well room and take the far stairs. Turning
  // through the office and onto the pad brings the blind side of the
  // fuel cabinet into view before the challenge clock runs out.
  if (id === 'oilrig') {
    add({ x: -10, z: 2, y: rig.tank })
    add({ x: -9, z: -10, y: rig.tank })
    add({ x: 5, z: -12, y: rig.middle })
    add({ x: 3.5, z: 4, y: rig.middle })
    add({ x: 8, z: 13.5, y: rig.top })
    add({ x: -9.5, z: 7.5, y: rig.top })
    add({ x: -15, z: -11.5, y: rig.pad })
    add({ x: -4, z: -13, y: rig.crown })
    return goals
  }

  // Walk the inside of the two ships. A perimeter sweep leaves the space
  // under a staircase and the recesses behind the machinery unseen.
  const visit = (x, z, y = 0) => add({ x: x * side, z: z * side, y })
  if (id === 'solstice') {
    // Loop back from the far spawn down the stair. Check both sides of
    // the engines before taking the opposite stair up to the cabins.
    visit(-8, 10, lowerDeck)
    visit(-2, 6, lowerDeck)
    visit(3, -6, lowerDeck)
    visit(8, -10, lowerDeck)
    // A promenade or sky lounge opening can miss the blind side of
    // the bar by our start. Check it from the stair on the way back.
    if (opening >= 0.25 && opening < 0.75) visit(5, -23.5)
    visit(2, -15)
    visit(1, -15.5, skyLevel)
    visit(-1, 12, skyLevel)
    visit(-2, 15)
    add({ x: -flank * lane, z: 0, y: 0 })
  } else if (id === 'freighter') {
    visit(7.5, 10.5, 9.5)
    visit(-7, 1)
    visit(-12.5, -4)
    visit(-8, -31.5)
    visit(-7.5, -10.5, 9.5)
  } else if (id === 'breakwater') {
    // Ascend through Customs, cross the gantry, descend into Dispatch.
    visit(-13.7, 14, 3.1)
    visit(-13.7, 11, 14.78)
    visit(-3.7, -11, 14.78)
    visit(13.7, -14, 3.1)
    visit(0, -28)
    visit(13.5, 17)
  } else {
    // Choose the highest reachable landing on each side of the level.
    // A crossing between them also sweeps intermediate rooms and drops.
    for (const s of [side, -side]) {
      let best,
        score = -Infinity
      for (const { upper: n } of grid.mounts.values()) {
        if (n.z * s < 0 || !grid.reachable.has(n)) continue
        const rank = n.y * 4 - 0.32 * Math.abs(n.x) + 0.1 * Math.abs(n.z)
        if (rank > score) {
          best = n
          score = rank
        }
      }
      if (best && goals.every((g) => distance(g, best) > 4)) add(best)
    }
  }
  // After the high crossing, search the sheltered bays. The perimeter
  // alone can't see around boxcar doors or behind library shelves.
  if (id === 'highline') {
    visit(siding.center, -4, yard.bed)
    visit(-siding.center, 4, yard.bed)
    visit(-13, 0, 2.5)
    visit(13, 0, 2.5)
    visit(-12, -20)
    return goals
  }
  if (id === 'vault') {
    visit(-13, 13)
    visit(-13, -13)
    visit(13, -13)
    visit(13, 13)
    return goals
  }
  if (id === 'hollow') {
    visit(4, -4, 4.16)
    visit(8.5, 5)
    visit(10.5, 0)
    visit(6, -14)
    visit(-10.5, 0)
    visit(-6, 14)
    return goals
  }
  if (id === 'flare') {
    visit(-11, -12)
    visit(-19, -7)
    visit(-19, 9)
    visit(18, 16)
    visit(19, -6)
    return goals
  }
  if (id === 'ridgeline') add({ x: 0, y: 0, z: -side * (spawnZ + 1.4) })
  if (deck.top > 0) add({ x: 0, y: deck.top, z: 0 })
  for (const s of [side, -side]) {
    const x = flank * s * width * 0.37
    add({ x, z: 0, y: ground(x, 0, 0, id) })
    add({ x, z: s * (spawnZ - 0.72), y: 0 })
  }
  return goals
}

export function challenger(id, random = Math.random, seat = 1) {
  const grid = graph(id)
  const drive = navigator(id)
  const goals = patrol(id, seat, grid, random)
  // Shorter checks between the rig's many decks still cover a full
  // circle together with the view cone.
  const scanTicks = id === 'oilrig' ? 24 : 30
  const scanTurn = (seat ? 1 : -1) * (id === 'oilrig' ? 0.19 : 0.17)
  let frame = 0,
    seen = 0,
    goal = 0,
    priorShot = 0,
    sweep = 0
  let lastSeen
  let reaction = 10,
    focus = 0,
    bias = 0,
    offset = 0,
    sidestep = 0
  let priorContact, heard
  const listen = movementSounds((name, { gain }) => {
    heard = gain > 0.055
  })
  function navigate(p, boards) {
    if (lastSeen && frame - lastSeen.at > 330 && !p.climbing) lastSeen = null
    // Brief side checks on straight runs. At a dead end turn through a
    // full arc to search doorways that were behind us on the approach.
    const beat = frame % 92
    const glance =
      beat < 34 && frame > 40
        ? Math.sin((beat * Math.PI) / 34) * (Math.floor(frame / 92) % 2 ? 1 : -1) * 1.06
        : 0
    if (!sweep || lastSeen || p.climbing) {
      sweep = 0
      const input = drive.follow(p, lastSeen ?? goals[goal], boards, glance)
      if (input) return input
      if (lastSeen) lastSeen = null
      else goal = (goal + 1) % goals.length
      sweep = scanTicks
    }
    sweep--
    return { k: 0, yaw: p.yaw + scanTurn, pitch: p.pitch * 0.8, fire: false }
  }
  return (p, q, boards) => {
    frame++
    const away = distance(p, q)
    heard = false
    listen(0, q, priorContact, spatial(p, q), id, frame * dt * 1000)
    // Game mutates the players in place. Keep the previous contact state.
    priorContact = {
      x: q.x,
      y: q.y,
      z: q.z,
      hp: q.hp,
      on: q.on,
      climbing: q.climbing,
      ride: q.ride,
      gait: q.gait,
      vy: q.vy,
    }
    const sound = heard || (q.shot !== priorShot && away < (q.lastSuppressed ? 12 : 42))
    priorShot = q.shot
    const inView = away < 2.2 || Math.abs(angle(heading(p, q) - p.yaw)) < 1.32
    const head = headCenter(q),
      center = { x: q.x, y: q.y + chestHeight(q) + 0.15, z: q.z }
    const high = inView && clear(p, head, boards)
    const middle = inView && clear(p, center, boards)
    if (p.climbing || (!high && !middle)) {
      seen = 0
      if (sound && (!lastSeen || frame - lastSeen.at > 12)) {
        // Footfalls give the controller a coarse location, never a visible target.
        const soundLocation = {
          x: Math.round(q.x / 2) * 2,
          z: Math.round(q.z / 2) * 2,
          y: Math.round(q.y),
          at: frame,
        }
        if (lastSeen && distance(lastSeen, soundLocation) < 0.1) lastSeen.at = frame
        else lastSeen = soundLocation
      }
      return navigate(p, boards)
    }
    lastSeen = { x: q.x, y: q.y, z: q.z, at: frame }
    if (!seen++) {
      drive.reset()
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
        target.y - p.y - eyeHeight(p) + offset * spread,
        Math.max(0.05, Math.hypot(p.x - target.x, p.z - target.z)),
      ) - p.recoil
    const turn = angle(yaw - p.yaw)
    const evade = p.reload || (seen > 25 && (seen - 26) % 31 < 11)
    const k = evade ? (Math.floor(seen / 31) % 2 ? sidestep : 12 - sidestep) : 0
    return {
      k,
      yaw: p.yaw + clamp(turn, 0.23),
      pitch: p.pitch + clamp(pitch - p.pitch, 0.15),
      // Track only while visible. The weapon owns cadence and reload.
      fire: !evade && seen >= reaction && Math.abs(turn) < 0.09 && p.bloom < 0.5,
    }
  }
}

export class GodDuel extends Game {
  constructor(map) {
    super(map)
    this.stats = null
    Object.assign(this.next, { goal: 1, seconds: 45, pickSeconds: 4, grenades: false })
    this.appearance[1] = { style: 'Tempest', suppressed: false }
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
    if (
      i !== 0 ||
      !['ready', 'appearance', 'cosmetics', 'playerName', 'move', 'reload'].includes(m.type)
    )
      return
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
