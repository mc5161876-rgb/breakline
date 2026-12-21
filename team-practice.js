import { Game } from './game.js'
import { flagOrders } from './flag-orders.js'
import { sideRoute } from './team-routes.js'
import { walkBit } from './public/gait.js'
import { patrol, clear } from './god-bot.js'
import { angle, clamp, graph, heading, navigator } from './bot-navigation.js'
import { isSniper } from './public/duel.js'
import { castWorld, dt } from './public/arena.js'
import { movementSounds, spatial } from './public/contacts.js'
import { cosmetics } from './public/cosmetics.js'
import { maps } from './public/maps.js'
import { headCenter } from './public/pose.js'
import { chestHeight, crouchBit, crouchTicks, eyeHeight, standingEye } from './public/stance.js'

// One controller per live seat. Difficulty affects reactions, movement,
// aim error and burst habits. The room always owns every shot and movement step.
const levels = {
  easy: { delay: 34, spread: 0.71, turn: 0.095, head: 0.04 },
  normal: { delay: 24, spread: 0.46, turn: 0.13, head: 0.1 },
  hard: { delay: 16, spread: 0.25, turn: 0.18, head: 0.2 },
}

// Use the two standard bodies already loaded for a duel. The player can
// identify allies by their badge and harness, as well as the team palette.
const roster = [
  null,
  ['Rook', 'Delta', 'Harbor', 'Pilot', 'Plates'],
  ['Mako', 'Swift', 'Flint', 'Diver', 'Rescue'],
  ['Kite', 'Swift', 'Flint', 'Scout', 'Signal'],
  ['Reef', 'Ember', 'Harbor', 'Comms', 'Harness'],
  ['Peregrine', 'Ember', 'Harbor', 'Cowl', 'Signal'],
  ['Pike', 'Delta', 'Flint', 'Fencer', 'Harness'],
  ['Lark', 'Delta', 'Flint', 'Pilot', 'Plates'],
]
function equip(game, i) {
  const [name, style, rig, head, vest] = roster[i]
  const suit = i % 2 ? 'Canyon' : 'Marine'
  const paint = i % 2 ? 'Strata' : 'Regatta'
  game.names[i] = 'Bot ' + name
  game.appearance[i] = {
    style: game.gun || game.infection ? game.appearance[i].style : style,
    suppressed: false,
    ...cosmetics({ wardrobe: { rig, head, vest, suit, gloves: suit, paint } }),
  }
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.6)

// Split the opening among the pickup, opposing flanks and an upper landing.
// Rotate assignments each round. After that, use the existing arena sweeps.
function routes(game, p, role, flank) {
  const id = game.map
  const grid = graph(id)
  const team = p.seat % 2
  const goals = patrol(id, team, grid, game.random)
  if (game.teamSize === 1 || game.gun || game.infection) return { goals }
  const flankRoute = sideRoute(game, team, role, grid, flank)
  if (flankRoute) return { goals: [...flankRoute, ...goals], vantage: flankRoute.at(-1) }
  const { width, spawnZ, sea } = maps[id]
  const side = team ? 1 : -1
  const lane = side * flank * (sea ? 10 : Math.min(12, width * 0.28))
  let target
  if (role === 0) target = game.armorSpot
  else if (role === 3) {
    for (const { upper: n } of grid.mounts.values()) {
      if (!grid.reachable.has(n) || n.y <= 0 || n.y > 8 || n.z * side > spawnZ * 0.65) continue
      if (!target || distance(p, n) < distance(p, target)) target = n
    }
    target ??= { x: lane * 0.5, y: 0, z: side * spawnZ * 0.5 }
  } else target = { x: role === 1 ? lane : -lane, y: 0, z: side * spawnZ * 0.09 }

  const start = grid.nearest(target, game.boards)
  if (grid.reachable.has(start) && (!sea || start.y > sea.level)) goals.unshift(start)
  return { goals }
}

// Avoid running straight through a teammate in a doorway. A stationary
// human can still hold their angle without blocking the whole team.
function following(p, q) {
  if (!q.hp || Math.abs(p.y - q.y) > 0.6) return false
  const x = q.x - p.x,
    z = q.z - p.z
  return x * x + z * z < 0.95 && p.vx * x + p.vz * z > 0.02 && q.vx * x + q.vz * z > 0.05
}

// Shift to the free side when a teammate is between the muzzle and target.
// An intervening player can still shield a shot during movement or spread.
function openSide(p, aim, allies) {
  const dx = aim.x - p.x,
    dz = aim.z - p.z
  const length2 = dx * dx + dz * dz
  if (length2 < 0.01) return 0
  for (const q of allies) {
    if (!q.hp) continue
    const x = q.x - p.x,
      z = q.z - p.z
    const t = (x * dx + z * dz) / length2
    if (t <= 0 || t >= 1) continue
    const y = p.y + eyeHeight(p) + (aim.y - p.y - eyeHeight(p)) * t - q.y
    if (y > 0 && y < 1.9 && (x - dx * t) ** 2 + (z - dz * t) ** 2 < 0.36 ** 2)
      return dx * z - dz * x > 0 ? 4 : 8
  }
  return 0
}

// A waist-high box can screen the body while the bot returns fire. A
// taller counter is a place to duck briefly, then peek and reacquire.
function cover(p, aim, boards) {
  const dx = aim.x - p.x,
    dz = aim.z - p.z,
    dy = aim.y - p.y - 0.82
  const d = Math.hypot(dx, dy, dz)
  if (!p.on || d < 2.4) return
  const origin = { x: p.x, y: p.y + 0.82 - standingEye, z: p.z, map: p.map }
  if (castWorld(origin, [dx / d, dy / d, dz / d], boards).wall > 1.9) return
  return clear({ ...p, crouch: 1 }, aim, boards) ? 'low' : 'high'
}

function teammate(game, p, flank) {
  const rivals = game.players.filter((q) => !game.allies(q.seat, p.seat))
  const allies = game.players.filter((q) => q !== p && game.allies(q.seat, p.seat))
  const level = levels[game.difficulty]
  const slot = Math.floor(p.seat / 2)
  const role = (slot + game.round - 1) % Math.ceil(game.teamSize)
  const { goals, vantage } = game.flag ? {} : routes(game, p, role, flank)
  const drive = navigator(game.map)
  const runFlag = game.flag && flagOrders(game, p, role, drive)
  const prior = [],
    shots = []
  let tick = 0,
    goal = 0,
    pause = 0,
    gap = 0,
    lock = -1,
    seen = 0
  let react, sidestep, bias, offset, headAim, protection, memory, heard
  let hideUntil = 0,
    pushUntil = 0,
    health = p.hp
  const listen = movementSounds((name, { gain }) => {
    heard = gain > 0.055
  })
  const hold = (k = 0) => ({ k, yaw: p.yaw, pitch: p.pitch, fire: false })

  // The scout takes the front, the wing checks the cross-lane and the
  // remaining pair trail. Break formation for a contact or a teammate in
  // a nearby fight. Pairs stay closer to their partner's pace.
  const formation = game.teamSize > 1 && !game.gun && !game.infection
  const pair = game.teamSize === 2
  const side = p.seat % 2 ? -1 : 1
  const start = maps[game.map].spawnZ
  const pace = game.difficulty === 'hard' ? 0.65 : game.difficulty === 'easy' ? 1.15 : 1
  const front = { x: 0, z: -side * (vantage ? 2 : start * 0.5) }
  const openingRange = pair ? 23 : role < 2 ? 18 : 15
  const shortRoute = vantage && distance(p, vantage) < 19 && vantage.y < 6
  const trail = Math.round((shortRoute ? 112 : 52) * pace)
  const shortBursts = formation && game.difficulty !== 'hard'
  let settingUp = !!vantage,
    opening = formation && !runFlag,
    scanning = false
  let watchTicks = Math.round((pair ? 18 : [12, 41, 84, 54][role]) * pace)
  function checkAngle() {
    if (!opening || (settingUp && !memory && tick <= 600)) return
    settingUp = false
    if (
      memory ||
      tick > 600 ||
      allies.some((q) => q.shot && q.shotAge < 45 && distance(p, q) < (pair ? 20 : 9))
    ) {
      opening = false
      return
    }
    // Check a real sightline before pausing. Keep following the route
    // around a wall, over a drop or up a ladder until a lane opens.
    const progress = (side * p.z) / start
    if (!watchTicks || !p.on || p.climbing || progress > (role < 2 ? 0.55 : 0.72)) return
    const bearing = heading(p, front)
    if (!scanning) {
      if (tick % 6) return
      const forward = [-Math.sin(bearing), 0, -Math.cos(bearing)]
      if (castWorld(p, forward, game.boards).wall < 5) return
      scanning = true
    }
    const turn = bearing + Math.sin(watchTicks * 0.12) * 0.77
    watchTicks--
    return {
      k: 0,
      yaw: p.yaw + clamp(angle(turn - p.yaw), 0.15),
      pitch: p.pitch * 0.8,
      fire: false,
    }
  }
  function followMark() {
    const call = game.backup
    if (call?.seat !== p.seat || game.roundTick >= call.until || memory || p.climbing || p.ride)
      return
    if (runFlag && game.flag.carrier === null && distance(p, game.flag) < 3) return
    if (distance(p, call.goal) > 1.3) {
      const move = drive.follow(p, call.goal, game.boards)
      if (move) return move
    }
    // Reach the called position, sweep the indicated angle, then rejoin
    // the route. A mark never assigns a target or fires a shot.
    call.arrived ??= game.roundTick
    const age = game.roundTick - call.arrived
    if (age > 54) {
      game.backup = null
      return
    }
    const bearing = heading(p, call.point) + 0.65 * Math.sin(age * 0.135)
    return {
      k: 0,
      yaw: p.yaw + clamp(angle(bearing - p.yaw), level.turn),
      pitch: p.pitch * 0.86,
      fire: false,
    }
  }
  function search() {
    if (memory && (!game.players[memory.enemy].hp || tick - memory.at > 330)) memory = null
    const support = followMark()
    if (support) return support
    if (runFlag) return runFlag(tick)
    const watch = checkAngle()
    if (watch) return watch
    const beat = tick % 92
    const glance =
      beat < 34 && tick > 40
        ? Math.sin((beat * Math.PI) / 34) * (Math.floor(tick / 92) % 2 ? 1 : -1)
        : 0
    if (!pause || memory || p.climbing) {
      pause = 0
      const input = drive.follow(p, memory ?? goals[goal], game.boards, glance)
      if (input) {
        if (input.k && p.on && !p.climbing && gap < 12 && allies.some((q) => following(p, q))) {
          gap++
          input.k = 0
        } else gap = 0
        if (formation && p.on && !p.climbing && input.pitch < 0.13) {
          const progress = (side * p.z) / start
          const corner = memory && distance(p, memory) < 7
          const advance =
            opening && progress > -0.31 && ((role >= 1 && !pair) || progress < 0.8 * pace)
          // A long detour only pays off if it beats the fight. Trail at
          // first, run the covered section and walk into the final angle.
          if (corner || (advance && (!settingUp || tick < trail || distance(p, vantage) < 3)))
            input.k |= walkBit
        }
        return input
      }
      if (memory) memory = null
      else goal = (goal + 1) % goals.length
      // Walk through the entry point. Only stop to scan at the overlook.
      if (settingUp && goals[goal - 1] !== vantage) return hold()
      pause = settingUp ? 70 : 30
      if (settingUp) settingUp = opening = false
    }
    pause--
    if (vantage && goals[goal - 1] === vantage && distance(p, vantage) < 1) {
      const bearing = heading(p, front) + 0.7 * Math.sin(pause * 0.09)
      return {
        k: 0,
        yaw: p.yaw + clamp(angle(bearing - p.yaw), level.turn),
        pitch: p.pitch * 0.8,
        fire: false,
      }
    }
    return { k: 0, yaw: p.yaw + (p.seat % 2 ? 0.17 : -0.17), pitch: p.pitch * 0.8, fire: false }
  }

  function contacts(listenOnly) {
    let best = Infinity,
      noise = Infinity,
      audible,
      enemy,
      aim,
      range
    for (const q of rivals) {
      if (!q.hp) continue
      const i = q.seat
      const d = distance(p, q)
      heard = false
      if (d < 14) {
        listen(i, q, prior[i], spatial(p, q), game.map, tick * dt * 1000)
        const { x, y, z, hp, on, climbing, ride, gait, vy } = q
        prior[i] = { x, y, z, hp, on, climbing, ride, gait, vy }
      } else prior[i] = null
      // Distant gunfire alone should not pull every flank off its route.
      const hearing = opening ? openingRange : 42
      const bang = q.shot !== (shots[i] ?? 0) && d < (q.lastSuppressed ? 12 : hearing)
      shots[i] = q.shot
      // A distant exchange need not pull the flanker back to mid.
      // Nearby sounds, incoming damage and a sighting in engagement
      // range still interrupt the run.
      if ((heard || bang) && d < noise && (!settingUp || d < 8)) {
        audible = q
        noise = d
      }

      // While moving to an angle, pass up distant fights across the map.
      // A locked target must pass line of sight on every tick, including
      // the trigger pull. New searches are interleaved across seats.
      if (listenOnly || p.climbing || (settingUp && d > 25)) continue
      if (i !== lock && d > 2.2 && (tick + slot + Math.floor(i / 2)) % 4) continue
      const turn = Math.abs(angle(heading(p, q) - p.yaw))
      if (d > 2.2 && turn > 1.32) continue
      const score = turn * 3 + d - (i === lock ? 40 : 0) - (game.flag?.carrier === i ? 45 : 0)
      if (score >= best) continue
      const head = headCenter(q)
      const torso = { x: q.x, y: q.y + chestHeight(q) + 0.15, z: q.z }
      const targets = headAim ? [head, torso] : [torso, head]
      const point = targets.find((v) => clear(p, v, game.boards))
      if (!point) continue
      best = score
      enemy = q
      aim = point
      range = d
    }
    if (enemy) {
      memory = { x: enemy.x, y: enemy.y, z: enemy.z, at: tick, enemy: enemy.seat }
      return { enemy, aim, range }
    }
    if (audible && (!memory || tick - memory.at > 12)) {
      // A noise is a search hint rounded to the nearest two metres.
      memory = {
        x: Math.round(audible.x / 2) * 2,
        y: Math.round(audible.y),
        z: Math.round(audible.z / 2) * 2,
        at: tick,
        enemy: audible.seat,
      }
    }
  }

  function think() {
    tick++
    if (game.infection) {
      // Patient zero and every conversion change the two groups in place.
      rivals.length = allies.length = 0
      for (const q of game.players) {
        if (q === p) continue
        if (q.infected !== p.infected) rivals.push(q)
        else allies.push(q)
      }
      if (memory && game.allies(memory.enemy, p.seat)) memory = null
    }
    if (runFlag || game.gun) {
      // Respawns replace one seat without interrupting anyone else's
      // reaction time, path progress or view of the rest of the fight.
      for (let i = 0; i < allies.length; i++) allies[i] = game.players[allies[i].seat]
      for (let i = 0; i < rivals.length; i++) {
        const q = rivals[i]
        if (q === game.players[q.seat]) continue
        rivals[i] = game.players[q.seat]
        shots[q.seat] = 0
        prior[q.seat] = null
      }
    }
    // A carrier keeps their waypoints even in a fight. They can shoot
    // down the return lane but won't pivot away or sidestep off a ramp.
    const stride = runFlag && game.flag.carrier === p.seat ? runFlag(tick) : null
    if (stride && (!p.on || p.climbing || stride.pitch > 0.13 || stride.k & 16)) {
      lock = -1
      return stride
    }
    const hurt = p.hp < health
    if (hurt && settingUp) settingUp = opening = false
    health = p.hp
    const waiting = tick <= role * 4 || (hideUntil && tick < hideUntil + crouchTicks)
    const target = contacts(waiting || tick < pushUntil)
    if (waiting) return stride ?? hold(tick < hideUntil ? crouchBit : 0)
    if (!target) {
      lock = -1
      return stride ?? search()
    }
    settingUp = opening = false
    const { enemy, aim, range } = target
    // The final stage must close the gap. A shotgun should also press in
    // instead of spending its entire magazine across the arena.
    const style = game.appearance[p.seat]?.style
    if (p.knife || (style === 'Spas' && range > 5)) {
      // Throw only after seeing a reachable enemy. The normal projectile
      // simulation still decides if they evaded the throw or reached cover.
      if (p.throwKnife && range > 4 && range < 12 && !p.swing) {
        const turn = angle(heading(p, enemy) - p.yaw)
        const aimPitch =
          Math.atan2(enemy.y + eyeHeight(enemy) - 0.25 - p.y - eyeHeight(p), range) + range * 0.0048
        return {
          k: Math.abs(turn) < 0.4 ? 1 : 0,
          yaw: p.yaw + clamp(turn, level.turn),
          pitch: p.pitch + clamp(aimPitch - p.pitch, level.turn),
          throwKnife: Math.abs(turn) < 0.04 && Math.abs(p.pitch - aimPitch) < 0.045,
        }
      }
      if (range > 2.4) {
        const move = drive.follow(p, enemy, game.boards)
        if (move) return move
      }
      const turn = angle(heading(p, enemy) - p.yaw)
      return {
        k: range > 1 && Math.abs(turn) < 0.4 ? 1 : 0,
        yaw: p.yaw + clamp(turn, level.turn),
        pitch: p.pitch * 0.8,
        swing: p.knife && range < 1.9 && Math.abs(turn) < 0.2,
      }
    }
    if (lock !== enemy.seat) {
      lock = enemy.seat
      if (!stride) drive.reset()
      seen = 0
      react = level.delay + Math.floor(game.random() * 6)
      sidestep = game.random() < 0.5 ? 4 : 8
    }
    if (seen % 10 === 0) {
      bias = game.random() - 0.5
      offset = game.random() - 0.5
      headAim = game.random() < level.head
      protection = cover(p, aim, game.boards)
    }
    seen++
    if (
      !stride &&
      protection === 'high' &&
      (hurt || p.reload) &&
      (!hideUntil || tick - hideUntil > 90)
    ) {
      lock = -1
      hideUntil = tick + Math.max(24, p.reload - crouchTicks)
      return hold(crouchBit)
    }
    // Break a stationary long-range exchange. Move toward the last
    // visible angle during a reload, then scan again from a different line.
    if (!stride && seen > 135 && (p.reload || range > 17)) {
      lock = -1
      pushUntil = tick + 42
      return search()
    }
    const moving = Math.min(1, Math.hypot(enemy.vx, enemy.vz) / 5)
    const spread = level.spread * (1 + Math.min(2.5, range / 14)) + 0.22 * moving
    const flat = Math.max(0.05, Math.hypot(p.x - aim.x, p.z - aim.z))
    const yaw = heading(p, aim) + Math.atan2(bias * spread, flat) - p.recoilYaw
    const pitch = Math.atan2(aim.y - p.y - eyeHeight(p) + offset * spread, flat) - p.recoil
    if (stride && Math.abs(angle(yaw - stride.yaw)) > 0.25) return stride
    const turn = angle(yaw - p.yaw)
    const burst = shortBursts ? 9 : 13
    const recovery = shortBursts ? 15 : 10
    const dodge = p.reload || (seen > react + burst && (seen - react - burst) % 32 < recovery)
    const shield = openSide(p, aim, allies)
    let k = shield
    if (!k && protection === 'low') k = crouchBit
    else if (!k && dodge) k = Math.floor(seen / 32) % 2 ? sidestep : 12 - sidestep
    return {
      k: stride?.k ?? k,
      yaw: p.yaw + clamp(turn, level.turn),
      pitch: p.pitch + clamp(pitch - p.pitch, level.turn * 0.75),
      scoped: isSniper(style),
      fire:
        (!(isSniper(style) || p.sidearm || style === 'Spas' || style === 'Lever' || style === 'Surge') ||
          tick % 2 === 1) &&
        !shield &&
        !dodge &&
        seen >= react &&
        Math.abs(turn) < 0.09 &&
        Math.abs(pitch - p.pitch) < 0.09 &&
        // At close range a runner can risk ordinary movement spread.
        // Waiting for stationary accuracy would silence them to the pad.
        (p.bloom < 0.5 || (!!stride && range < 9)),
    }
  }
  // Preserve fights, recent sound cues and climbs when choosing a responder.
  think.available = () =>
    !memory && !p.climbing && !p.reload && tick >= hideUntil && (!p.shot || p.shotAge >= 60)
  return think
}

// AI players occupy ordinary game seats but never own a network identity.
// The same controller serves both opt-in multiplayer bots and solo training.
export class BotMatch extends Game {
  constructor(map, teamSize, mode, goal, bots, difficulty) {
    super(map, teamSize, mode, goal)
    this.bots = bots ?? this.online.map((_, i) => i > 0)
    this.difficulty =
      typeof difficulty === 'string' && Object.hasOwn(levels, difficulty) ? difficulty : 'normal'
    this.agents = []
    for (const [i, bot] of this.bots.entries())
      if (bot) {
        this.online[i] = true
        equip(this, i)
      }
  }
  readyBots() {
    for (const [i, bot] of this.bots.entries()) if (bot) this.ready[i] = true
  }
  connect(i, reserved) {
    super.connect(i, reserved)
    this.readyBots()
  }
  disconnect(i) {
    super.disconnect(i)
    this.readyBots()
  }
  reset(phase) {
    super.reset(phase)
    this.readyBots()
    this.agents = []
    this.backup = null
    if (phase !== 'countdown') return
    const flank = this.random() < 0.5 ? -1 : 1
    this.flank = flank
    this.agents = this.players
      .filter((p) => this.bots[p.seat])
      .map((p) => ({ p, think: teammate(this, p, flank) }))
  }
  rally(point) {
    // Send one nearby teammate. Keep the remaining opening routes intact.
    this.backup = null
    const grid = graph(this.map)
    const goal = grid.nearest({ ...point, y: point.y - 0.55 }, this.boards)
    if (!goal || !grid.reachable.has(goal) || distance(goal, point) > 5) return
    const helper = this.agents
      .filter(
        ({ p, think }) =>
          p.hp &&
          !p.ride &&
          (!this.flag ||
            (this.flag.carrier !== p.seat &&
              (this.flag.carrier !== null || distance(p, this.flag) >= 3))) &&
          p.seat !== point.seat &&
          this.allies(p.seat, point.seat) &&
          think.available(),
      )
      .map((a) => a.p)
      .sort((a, b) => distance(a, goal) - distance(b, goal))[0]
    if (!helper) return
    this.backup = { seat: helper.seat, point, goal, until: this.roundTick + Math.round(4.5 / dt) }
    return helper.seat
  }
  tick() {
    if (this.phase === 'live' || (this.infection && this.phase === 'countdown')) {
      for (const a of this.agents) {
        const p = this.players[a.p.seat]
        if (this.backup?.seat === p.seat && (!p.hp || this.flag?.carrier === p.seat))
          this.backup = null
        if (p !== a.p) {
          a.p = p
          a.think = teammate(this, p, this.flank)
        }
        if (p.hp)
          super.input(p.seat, {
            type: 'move',
            epoch: this.epoch,
            life: p.life,
            seq: p.seq + 1,
            ...a.think(),
          })
      }
    }
    super.tick()
  }
  finish(winner) {
    super.finish(winner)
    this.readyBots()
  }
}

// A private training session has one socket. Bots are actual living seats
// so the team HUD, armor, scoring and flag returns use normal match rules.
export class TeamPractice extends BotMatch {
  constructor(map, teamSize, difficulty, series = 1, mode = 'elimination') {
    const length = [1, 3, 5].includes(series) ? series : 1
    super(
      map,
      teamSize,
      mode === 'flag' ? mode : 'elimination',
      (length + 1) / 2,
      undefined,
      difficulty,
    )
    this.series = length
    this.next.pickSeconds = 4
  }

  connect(i) {
    if (i === 0) super.connect(i)
  }
  input(i, m) {
    if (
      i !== 0 ||
      !['ready', 'appearance', 'cosmetics', 'playerName', 'move', 'reload'].includes(m.type)
    )
      return
    super.input(i, m)
  }
  state() {
    return { ...super.state(), botMatch: { difficulty: this.difficulty, series: this.series } }
  }
}
