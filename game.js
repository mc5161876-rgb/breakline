import { MatchStats, FlagStats } from './match-stats.js'
import { practiceLanes } from './practice-lanes.js'
import { canSetName, cleanPlayerName } from './public/player-names.js'
import { cosmetics } from './public/cosmetics.js'
import { pairedBlade } from './public/blade-catalog.js'
import {
  prepareInfection,
  survivor,
  outbreak,
  respawnInfected,
  infectedActions,
  scoreInfection,
} from './infected.js'
import { protocol } from './public/build.js'
import { cancelEmote, isEmote, stopEmote } from './public/emotes.js'
import { crouchBit, eyeHeight, chestHeight } from './public/stance.js'
import { advanceStride, walkBit } from './public/gait.js'
import { ladder } from './public/gun-game.js'
import { isLeverOrBelt, primaryChoices } from './public/gear-names.js'
import {
  visibleFrom,
  throwUtility,
  advanceUtility,
  utilityRecoveryMs,
  atUtilityLimit,
} from './public/utility.js'
import { boardHP, damagePanel } from './public/vault-panels.js'
import { flagHome } from './public/flag-home.js'
import { maps, armorSpots } from './public/maps.js'
import { viewsFor } from './public/views.js'
import { applyKick, recoverKick, damageFor, shotBloom } from './public/balance.js'
import { headCenter } from './public/pose.js'
import {
  direction,
  dt,
  eye,
  ground,
  radius,
  spawn,
  castWorld,
  traceTarget,
  validMap,
} from './public/arena.js'
import {
  beltCapacity,
  burstRecoveryTicks,
  burstSize,
  cycleTicks,
  deagleCapacity,
  tempestCapacity,
  equipped,
  handgunCapacity,
  inputLimit,
  roomDefaults as defaults,
  finishFraction,
  isSniper,
  leverCapacity,
  leverRoundTicks,
  reloadTicks,
  shotDirection,
  shotTicks,
  sniperCapacity,
  spasCapacity,
  spasDirections,
  stepPlayer,
  swingTicks,
  bladeReach,
  strikeTick,
} from './public/duel.js'

// A bunched delivery can contain more than eight ticks. Prefer trimming
// redundant holds over dropping a tap. Never replay or transplant a shot
// onto a different aim, and always keep the newest command (e.g. release).
const tapLifetime = Math.round(0.5 / dt)
const cutWindow = Math.round(0.15 / dt)
function sameHold(a, b) {
  return (
    !(
      a.k & 16 ||
      a.swing ||
      a.reload ||
      a.throwSlot !== null ||
      a.throwKnife ||
      a.insert ||
      a.emote
    ) &&
    a.k === b.k &&
    a.fire === b.fire &&
    a.scoped === b.scoped &&
    a.sidearm === b.sidearm &&
    a.knife === b.knife &&
    a.karambit === b.karambit &&
    a.utilitySlot === b.utilitySlot
  )
}
function enqueue(q, next) {
  if (q.length >= inputLimit) {
    let discard = 0
    for (let i = 0; i < q.length; i++) {
      const a = q[i]
      const b = q[i + 1] ?? next
      // A stalled connection must not save very old actions indefinitely.
      if (next.seq - a.seq >= tapLifetime) break
      if (sameHold(a, b)) {
        discard = i
        break
      }
    }
    q.splice(discard, 1)
  }
  q.push(next)
}

// A burst can otherwise leave an eight-tick delay for the rest of the round
// when the sender returns to 60 Hz. Wait longer than a complete batch before
// easing out identical holds. Never combine shots, process two commands on
// one tick, trim the last release or borrow aim from a different command.
// Leave a two-command margin for normal render cadence. Demand 200 ms
// within a one-tick range, then recover at most one tick every 50 ms.
// Wider fluctuations mean the client still needs the jitter buffer.
const stableTicks = Math.round(0.2 / dt)
const trimEvery = Math.round(0.05 / dt)
const sustained = new WeakMap()
function take(q) {
  let state = sustained.get(q)
  if (q.length <= 2) {
    if (state) sustained.delete(q)
    return q.shift()
  }
  if (!state) {
    state = { low: q.length, high: q.length, ticks: 0 }
    sustained.set(q, state)
  }
  state.low = Math.min(state.low, q.length)
  state.high = Math.max(state.high, q.length)
  if (state.high - state.low > 1) {
    state.low = state.high = q.length
    state.ticks = 0
  }
  if (++state.ticks >= stableTicks) {
    if (!q[0].fire && sameHold(q[0], q[1]) && sameHold(q[1], q[2])) {
      q.splice(1, 1)
      state.ticks = stableTicks - trimEvery
      state.low--
      state.high--
    } else state.ticks = stableTicks
  }
  return q.shift()
}

// Ember/Delta/Surge/Swift and Ridge/Quarry each share a counter. Swapping never creates rounds.
const tubeFed = (style) => style === 'Spas' || style === 'Lever'
const spareSlot = { Spas: 'shellAmmo', Lever: 'leverAmmo', Belt: 'beltAmmo' }
function magazine(config, style) {
  if (style === 'Belt') return beltCapacity
  if (style === 'Lever') return leverCapacity
  if (style === 'Spas') return spasCapacity
  if (style === 'Deagle') return deagleCapacity
  if (style === 'Tempest') return tempestCapacity
  return isSniper(style) ? sniperCapacity : config.capacity
}
const counters = (config, style) => ({
  ammo: magazine(config, style),
  stowed: isSniper(style) ? config.capacity : sniperCapacity,
  // Each independent primary holds the rifle counter in its own spare slot while equipped.
  leverAmmo: style === 'Lever' ? config.capacity : leverCapacity,
  beltAmmo: style === 'Belt' ? config.capacity : beltCapacity,
  shellAmmo: style === 'Spas' ? config.capacity : spasCapacity,
  burst: 0,
  reload: 0,
  reloadTotal: 0,
  reloadSniper: false,
  reloadStartAmmo: undefined,
})
// Keep the original duel starts. Each extra pair joins the same spawn row
// in opposite lanes. Highline's centre track has an open sightline, so its
// second and fourth pairs start behind the other freight car.
function start(i, map) {
  const team = i % 2
  const pose = spawn(team, map)
  const offsets = map === 'highline' ? [0, 4.5, -1.85, 6.35] : [0, 1.85, -1.85, 3.7]
  pose.x += (team ? -1 : 1) * offsets[Math.floor(i / 2)]
  pose.seat = i
  return pose
}
const player = (i, config, style, map) => ({
  ...start(i, map),
  hp: 100,
  armor: 0,
  utilities: [],
  utility: null,
  throwRecovery: 0,
  regenWait: 0,
  knife: false,
  sidearm: false,
  handgunAmmo: handgunCapacity,
  handgunReload: 0,
  handgunTotal: 0,
  handgunCool: 0,
  karambit: false,
  swing: 0,
  cycle: 0,
  recoil: 0,
  recoilYaw: 0,
  recoilHold: 0,
  seq: 0,
  shot: 0,
  shotAge: 0,
  impact: null,
  ...counters(config, style),
  bloom: 0,
})
function dummy(i, map, stop) {
  const target = { ...spawn(1 - i, map), hp: 100 }
  if (stop) {
    const [x, y, z] = practiceLanes[map][stop - 1]
    const start = viewsFor(map)[stop - 1]
    return { ...target, x, y, z, yaw: Math.atan2(x - start.x, z - start.z) }
  }
  target.x = (i ? 1 : -1) * maps[map].spawnX
  target.z = (i ? -1 : 1) * maps[map].dummyZ
  return target
}
const ticksPerSecond = Math.round(1 / dt)
const defaultUtilities = () => ['smoke', 'flash']
const neutralFlag = () => ({ ...armorSpots.flare, carrier: null, returnTicks: 0 })

// Project a death onto the ramp, tower bridge, yard or jumpable crates.
// Reject out-of-bounds points, inaccessible roofs and obstructed drops.
function droppedFlag({ x, y, z }) {
  const { width, depth, boxes } = maps.flare
  if (
    ![x, y, z].every(Number.isFinite) ||
    Math.abs(x) > width / 2 - radius ||
    Math.abs(z) > depth / 2 - radius
  )
    return neutralFlag()
  let level = ground(x, z, radius, 'flare')
  for (const b of boxes) {
    const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2)
    const dz = Math.max(0, Math.abs(z - b.z) - b.d / 2)
    if (Math.hypot(dx, dz) >= radius - 1e-5) continue
    const top = b.y + b.h
    if (b.y > y + 1.86) continue
    if (top > y + 0.06 || (!b.walkable && !['bridge', 'pale'].includes(b.material)))
      return neutralFlag()
    level = Math.max(level, top)
  }
  if (y < level - 0.06 || y > level + 1.3) return neutralFlag()
  return { x, y: level, z, carrier: null, returnTicks: 10 * ticksPerSecond }
}

const maxGoal = 15
export const validGoal = (goal) => Number.isInteger(goal) && goal >= 1 && goal <= maxGoal

export class Game {
  history = ''
  scores = [0, 0]
  config = { ...defaults }
  constructor(map, teamSize = 1, mode = 'elimination', goal) {
    if (validGoal(goal)) this.config.goal = this.next.goal = goal
    const sizes = mode === 'infected' || mode === 'gun' ? [1, 1.5, 2, 2.5, 3, 3.5, 4] : [1, 2, 3, 4]
    this.teamSize = sizes.includes(teamSize) ? teamSize : 1
    this.map = validMap(map) ? map : 'spillway'
    this.mode =
      mode === 'infected' || mode === 'gun'
        ? mode
        : this.map === 'flare' && mode === 'flag'
          ? 'flag'
          : 'elimination'
    this.online = Array(this.teamSize * 2).fill(false)
    this.names = this.online.map(() => null)
    this.appearance = this.online.map(() => null)
    this.picks = this.online.map(defaultUtilities)
    this.stats = new MatchStats(this.online.length)
    this.resetPlayers()
  }
  effects = []
  practice = null
  random = Math.random
  next = { ...defaults }
  phase = 'warmup'
  ticks = 0
  winner = -1
  round = 1
  epoch = 0
  validSeat(i) {
    return Number.isInteger(i) && i >= 0 && i < this.online.length
  }
  connect(i, otherReserved = false) {
    if (!this.validSeat(i)) return
    this.online[i] = true
    if (otherReserved && this.teamSize === 1 && this.phase === 'warmup') this.reset('paused')
    if (this.practice && i !== this.practice.owner && !this.online.every(Boolean))
      this.reset('warmup')
    if (this.online.every(Boolean) && (this.phase === 'paused' || this.phase === 'warmup'))
      this.reset('ready')
  }
  disconnect(i) {
    if (!this.validSeat(i)) return
    this.queues[i].length = 0
    this.queuedCut[i] = false
    delete this.players[i].swingReverse
    this.online[i] = false
    this.players[i].utility = null
    stopEmote(this.players[i])
    this.stopBurst(i)
    this.ready = this.online.map(() => false)
    // Keep a finished scoreboard, but discard votes sent before a departure.
    if (this.phase === 'match') this.epoch++
    if (['live', 'countdown', 'ready', 'result'].includes(this.phase)) {
      if (this.phase === 'result') this.round++
      this.reset('paused')
    }
  }
  leave(i) {
    if (!this.validSeat(i)) return
    this.picks[i] = defaultUtilities()
    this.names[i] = null
    this.appearance[i] = null
    if (i === 0) this.previousGear = null
    this.online[i] = false
    this.clearScoreboard()
    this.reset('warmup')
  }
  clearScoreboard() {
    this.history = ''
    this.scores = [0, 0]
    if (this.stats) this.stats = new MatchStats(this.online.length)
    this.flagStats = null
    this.round = 1
  }
  // A rule edit can arrive before a point is awarded. Recheck at the
  // round boundary so a score can never meet the new goal retroactively.
  checkGoal() {
    this.next.goal = Math.max(this.next.goal, 1 + Math.max(...this.scores))
  }
  reset(phase) {
    this.checkGoal()
    this.epoch++
    this.config = { ...this.next }
    this.effects = []
    this.resetPlayers(phase)
    this.practice = null
    this.phase = phase
    this.winner = -1
    this.ticks = phase === 'countdown' ? this.config.pickSeconds * 60 : 0
  }
  resetPlayers(phase = 'warmup') {
    this.stats?.begin()
    this.roundTick = 0
    this.finalVictim = -1
    this.infection = this.mode === 'infected' ? prepareInfection(this, phase) : null
    this.boards = maps[this.map].boards?.map(() => boardHP)
    this.sweepTicks = 0
    this.flag = this.mode === 'flag' ? neutralFlag() : null
    if (this.flag) {
      this.flagStats ??= new FlagStats(this.online.length)
      this.flagStats.begin()
    } else this.flagStats = null
    this.gun =
      this.mode === 'gun'
        ? { levels: this.online.map(() => 0), deaths: this.online.map(() => 0) }
        : null
    if (this.gun) {
      this.config = { ...this.config, grenades: false, goal: 1, pickSeconds: 3 }
      this.appearance = this.appearance.map((gear) => ({
        ...gear,
        style: ladder[0],
        suppressed: false,
      }))
    }
    this.armorSpot = this.flag || this.infection || this.gun ? null : armorSpots[this.map]
    this.players = this.appearance.map((gear, i) => player(i, this.config, gear?.style, this.map))
    if (this.infection) for (const p of this.players) Object.assign(p, survivor())
    if (this.flag || this.gun)
      for (const p of this.players) {
        p.life = 0
        p.respawnTicks = 0
      }
    if (this.gun) {
      for (const [i, p] of this.players.entries()) {
        if (i >= 2) this.gunSpawn(p, this.players.slice(0, i))
      }
    }
    this.refreshUtilities()
    this.held = this.online.map(() => false)
    this.queues = this.online.map(() => [])
    this.cool = this.online.map(() => 0)
    this.bladeWait = this.online.map(() => 0)
    this.queuedCut = this.online.map(() => false)
    this.regenCredit = this.online.map(() => 0)
    this.ready = this.online.map(() => false)
  }
  // Use tested team starts and playable tour stops. Spread the initial
  // field out, then favour cover when returning from a knockout.
  gunSpawn(p, others) {
    const spots = Array.from({ length: 8 }, (_, i) => start(i, this.map))
    for (const view of viewsFor(this.map)) spots.push({ ...view, map: this.map, y: view.y - eye })
    let high = -Infinity
    for (const spot of spots) {
      let nearest = Infinity,
        exposed = false
      for (const other of others) {
        if (!other.hp) continue
        nearest = Math.min(
          nearest,
          Math.hypot(spot.x - other.x, spot.z - other.z, spot.y - other.y),
        )
        if (
          !exposed &&
          visibleFrom(spot, eye, other.x, other.y + eyeHeight(other), other.z, this.boards)
        )
          exposed = true
      }
      const score = Math.min(24, nearest) + (nearest > 6 && !exposed ? 10 : 0)
      if (score <= high) continue
      high = score
      Object.assign(p, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw })
    }
  }
  equipStage(i, p) {
    const weapon = ladder[this.gun.levels[i]]
    const style = weapon === 'Cove' || weapon === 'Knife' ? ladder[0] : weapon
    this.appearance[i] = { ...this.appearance[i], style, suppressed: false }
    Object.assign(p, counters(this.config, style), {
      sidearm: weapon === 'Cove',
      knife: weapon === 'Knife',
      handgunAmmo: handgunCapacity,
      handgunReload: 0,
      handgunTotal: 0,
      handgunCool: 0,
      cycle: 0,
      queueShell: false,
      recoil: 0,
      recoilYaw: 0,
      recoilHold: 0,
      _kickBeat: 0,
    })
    this.held[i] = false
    this.cool[i] = 0
    this.queues[i].length = 0
  }
  scoreGun(previousHP) {
    // Commit after the full volley. Several shotgun pellets (or several
    // victims) from one shot can only advance a shooter one weapon.
    const up = new Set()
    const winners = []
    this.players.forEach((p, i) => {
      if (p.hp || !previousHP[i]) return
      this.gun.deaths[i]++
      const owner = p.fatal?.owner
      if (!this.validSeat(owner) || owner === i || up.has(owner)) return
      const weapon = ladder[this.gun.levels[owner]]
      if (weapon === 'Knife') {
        if (!this.players[owner].knife) return
        this.finalVictim = i
        winners.push(owner)
      } else if (weapon !== p.fatal.weapon) return
      up.add(owner)
    })
    for (const seat of up) {
      if (++this.gun.levels[seat] < ladder.length) this.equipStage(seat, this.players[seat])
    }
    if (winners.length) this.finish(winners.length === 1 ? winners[0] : -1)
  }
  stepRespawns() {
    if (this.flag?.returnTicks && --this.flag.returnTicks === 0) this.flag = neutralFlag()
    this.players.forEach((p, i) => {
      if (!p.respawnTicks || --p.respawnTicks) return
      const fresh = player(i, this.config, this.appearance[i]?.style, this.map)
      fresh.life = p.life + 1
      fresh.respawnTicks = 0
      if (this.infection) respawnInfected(this, fresh, p, start)
      else if (this.gun) {
        this.gunSpawn(fresh, this.players)
        this.equipStage(i, fresh)
      } else fresh.utilities = this.config.grenades ? [...this.picks[i]] : []
      this.players[i] = fresh
      this.queues[i].length = 0
      this.held[i] = false
      this.queuedCut[i] = false
      this.bladeWait[i] = this.cool[i] = this.regenCredit[i] = 0
    })
  }
  stepFlag() {
    const f = this.flag
    if (f.carrier === null) {
      let best = 1.2
      for (const p of this.players) {
        if (!this.online[p.seat] || !p.hp || Math.abs(p.y - f.y) > 0.75) continue
        const d = Math.hypot(p.x - f.x, p.z - f.z)
        if (d < best - 1e-6) {
          f.carrier = p.seat
          best = d
        } else if (Math.abs(d - best) < 1e-6) f.carrier = null
      }
      if (f.carrier === null) return
      this.flagStats.award(f.carrier, 'grabs')
      f.returnTicks = 0
    }
    const { x, y, z } = this.players[f.carrier]
    Object.assign(f, { x, y, z })
    const team = f.carrier % 2
    const home = flagHome(team)
    if (Math.abs(y - home.y) < 1 && Math.hypot(x - home.x, z - home.z) <= home.radius) {
      this.flagStats.award(f.carrier, 'captures')
      this.finish(team)
    }
  }
  takeArmor() {
    if (!this.armorSpot) return
    const { x, y, z } = this.armorSpot
    let winner = -1,
      best = 0.88
    for (const [i, p] of this.players.entries()) {
      if (!this.online[i] || !p.hp || Math.abs(p.y - y) > 0.55) continue
      const distance = Math.hypot(p.x - x, p.z - z)
      if (distance < best - 1e-6) {
        winner = i
        best = distance
      } else if (Math.abs(distance - best) < 1e-6) winner = -1
    }
    if (winner !== -1) {
      this.players[winner].armor = this.config.damage * 2
      this.armorSpot = null
    }
  }
  refreshUtilities() {
    this.players.forEach((p, i) => {
      p.utility = null
      p.throwRecovery = 0
      p.utilities = this.infection
        ? defaultUtilities()
        : this.config.grenades
          ? [...this.picks[i]]
          : []
    })
  }
  hitDummy(amount, impact) {
    const practice = this.practice
    if (!practice || !practice.target.hp) return
    // Report damage before the remaining HP caps it. A nearly defeated
    // dummy should give the same range feedback as a fresh one.
    practice.lastHit = {
      damage: amount,
      distance: impact && Math.round(impact.distance * 10) / 10,
      zone: !impact
        ? 'fire'
        : impact.blade
          ? 'melee'
          : impact.headshot
            ? 'head'
            : impact.legshot
              ? 'legs'
              : 'body',
    }
    if (impact?.pellets) {
      // The primary hit represents one pellet. The array holds the rest.
      practice.lastHit.landed = 1 + impact.pellets.filter((pellet) => pellet.hit).length
      practice.lastHit.pellets = 1 + impact.pellets.length
    }
    practice.target.hp = Math.max(0, practice.target.hp - amount)
    practice.hits++
    if (!practice.target.hp) {
      practice.downs++
      practice.respawn = 60
    }
  }
  damage(i, amount, protectedHit = false, attacker, head = false) {
    const p = this.players[i]
    if (this.phase !== 'live' || !p?.hp || !Number.isFinite(amount)) return 0
    if (amount <= 0) return 0
    // Armor is a separate, finite pool. Health recovery never restores it.
    const absorbed = protectedHit ? Math.min(p.armor, Math.round(amount)) : 0
    p.armor -= absorbed
    const lost = Math.min(p.hp, Math.round(amount) - absorbed)
    p.hp -= lost
    if (lost && this.mode === 'elimination') this.stats?.hit(i, attacker, lost, !p.hp, head)
    if (!p.hp) {
      this.queuedCut[i] = false
      stopEmote(p)
    }
    if (!p.hp && (this.flag || this.infection || this.gun)) {
      p.respawnTicks = this.gun ? 1 : 3 * ticksPerSecond
      this.flagStats?.down(i, attacker, this.flag?.carrier)
      if (this.flag?.carrier === i) this.flag = droppedFlag(p)
    }
    p.regenWait = p.hp && this.config.regen ? 6 * ticksPerSecond : 0
    this.regenCredit[i] = 0
    return lost
  }
  stepHealth(p, i) {
    const rate = this.config.regen
    if (p.regenWait) {
      p.regenWait--
    } else if (p.hp > 0 && p.hp < 100 && rate) {
      // Carry partial points in integer units even when the rate doesn't divide 60.
      this.regenCredit[i] += rate
      if (this.regenCredit[i] >= ticksPerSecond) {
        p.hp++
        this.regenCredit[i] -= ticksPerSecond
      }
    }
  }
  setPractice(i, mode, start) {
    if (this.flag || this.infection || this.gun) return
    if (this.phase !== 'warmup' || !this.online[i] || this.online.filter(Boolean).length !== 1)
      return
    if (this.teamSize > 1 && i !== 0) return
    if (mode === 'off') {
      this.practice = null
      return
    }
    if (mode !== 'still' && mode !== 'moving') return
    // Survey positions are authored eye points, not client coordinates.
    // Only an unopposed host can start a fresh drill at a numbered stop.
    let place
    if (start !== undefined) {
      if (
        i !== 0 ||
        this.teamSize !== 1 ||
        !Number.isInteger(start?.stop) ||
        start.stop < 1 ||
        start.map !== this.map
      )
        return
      place = viewsFor(this.map)[start.stop - 1]
      if (!place) return
    }
    if (!this.practice || place) {
      this.reset('warmup')
      this.practice = { owner: i, hits: 0, downs: 0 }
      if (place) {
        this.practice.stop = start.stop
        // Some views look up at a ladder or past a railing. Lower the
        // untouched first view enough to keep the target above the rifle.
        // Preserve the exact heading when the player has looked around.
        const [x, y, z] = practiceLanes[this.map][start.stop - 1]
        const pitch = Math.min(
          place.pitch,
          Math.atan2(y + 1.15 - place.y, Math.hypot(x - place.x, z - place.z)),
        )
        Object.assign(this.players[i], {
          x: place.x,
          y: place.y - eye,
          z: place.z,
          yaw: Number.isFinite(start.yaw) && Math.abs(start.yaw) <= 10000 ? start.yaw : place.yaw,
          pitch: Number.isFinite(start.pitch) ? Math.max(-1.5, Math.min(1.5, start.pitch)) : pitch,
        })
      }
    }
    Object.assign(this.practice, {
      mode,
      target: dummy(i, this.map, this.practice.stop),
      respawn: 0,
      time: 0,
    })
  }
  stepPractice() {
    const practice = this.practice
    if (!practice || !this.online[practice.owner]) return
    if (practice.respawn) {
      if (--practice.respawn === 0) {
        practice.target = dummy(practice.owner, this.map, practice.stop)
        practice.time = 0
      }
      return
    }
    if (practice.mode !== 'moving') return
    const t = (++practice.time / 60) * 1.65
    const target = practice.target
    const { x, z } = target
    // Ordinary practice uses the same mirrored strips in front of either spawn.
    const lane = practice.stop && practiceLanes[this.map][practice.stop - 1]
    const center = lane ? lane[0] : (practice.owner ? 1 : -1) * maps[this.map].spawnX
    const dx = lane ? lane[3] : 1.45
    target.x = center + dx * Math.sin(t)
    target.vx = dx * 1.65 * Math.cos(t)
    if (lane) {
      target.z = lane[2] + lane[4] * Math.sin(t)
      target.vz = lane[4] * 1.65 * Math.cos(t)
    }
    target.walk = true
    advanceStride(target, x, z)
  }
  stopBurst(i) {
    if (!this.players[i].burst) return
    this.players[i].burst = 0
    this.cool[i] = burstRecoveryTicks
  }
  stopShells(p) {
    p.reload = p.reloadTotal = 0
    p.reloadStartAmmo = undefined
    delete p.queueShell
  }
  startReload(i) {
    this.stopBurst(i)
    // Capture the duration once. A switch during the animation cannot shorten the timer.
    const p = this.players[i]
    if (p.sidearm) {
      p.handgunReload = p.handgunTotal = reloadTicks(this.config, 'Cove', !p.handgunAmmo)
      return
    }
    const style = this.appearance[i]?.style
    if (tubeFed(style)) {
      if (p.ammo >= magazine(this.config, style)) return this.stopShells(p)
      if (p.cycle) {
        p.queueShell = true
        return
      }
      delete p.queueShell
    }
    p.reloadSniper = isSniper(style)
    p.reloadStartAmmo = p.ammo
    p.reloadTotal = reloadTicks(this.config, style, !tubeFed(style) && p.ammo === 0)
    p.cycle = 0
    p.reload = p.reloadTotal
  }
  requestReload(i) {
    const p = this.players[i]
    if (p.emote || p.emoteRecovery) return cancelEmote(p)
    const slot = equipped(p)
    const limit = p.sidearm ? handgunCapacity : magazine(this.config, this.appearance[i]?.style)
    if (
      !p.knife &&
      !p.utility &&
      !p.throwRecovery &&
      !slot.reload &&
      (slot.ammo < limit || this.phase === 'warmup')
    )
      this.startReload(i)
  }
  input(i, m) {
    if (!this.validSeat(i)) return
    if (m.type === 'map' || m.type === 'mode') {
      if (
        i !== 0 ||
        !this.online[0] ||
        this.online.some((on, seat) => seat !== 0 && on) ||
        this.phase !== 'warmup' ||
        m.epoch !== this.epoch
      )
        return
      if (m.type === 'mode') {
        if (
          (m.mode === 'flag' && this.map !== 'flare') ||
          (m.mode !== 'infected' && m.mode !== 'gun' && !Number.isInteger(this.teamSize)) ||
          this.practice ||
          !['elimination', 'flag', 'infected', 'gun'].includes(m.mode) ||
          m.mode === this.mode
        )
          return
        if (this.infection || this.gun) {
          this.appearance = this.online.map(() => null)
          this.appearance[0] = this.previousGear ?? null
          this.previousGear = null
        }
        if (m.mode === 'infected' || m.mode === 'gun') this.previousGear = this.appearance[0]
        this.mode = m.mode
        this.reset('warmup')
        return
      }
      if (!validMap(m.map) || this.map === m.map) return
      if (!this.infection && !this.gun) this.mode = 'elimination'
      const mode = this.practice?.mode
      this.map = m.map
      if (mode) {
        this.practice = null
        this.setPractice(i, mode)
      } else this.reset('warmup')
      return
    }
    if (m.type === 'playerName') {
      // Bind to the socket's seat. Empty is an explicit return to guest,
      // while invalid data cannot erase or replace a previously chosen name.
      if (!this.online[i] || !canSetName(this.phase)) return
      const name = cleanPlayerName(m.name)
      if (name || m.name === '') this.names[i] = name
      return
    }
    if (m.type === 'cosmetics') {
      if (!this.online[i] || !['warmup', 'ready', 'match', 'paused'].includes(this.phase)) return
      const kit = cosmetics(m)
      if (kit.ring !== this.appearance[i]?.ring) delete this.players[i].swingReverse
      const defaults = { style: 'Delta', suppressed: false }
      this.appearance[i] = { ...(this.appearance[i] ?? defaults), ...kit }
      if ((this.infection || this.gun) && i === 0)
        this.previousGear = { ...(this.previousGear ?? defaults), ...kit }
      return
    }
    if (this.gun && ['appearance', 'utilities'].includes(m.type)) return
    if (this.infection && ['appearance', 'utilities', 'settings'].includes(m.type)) return
    if (m.type === 'utilities') {
      if (
        !this.online[i] ||
        !(this.phase === 'countdown' ? this.config : this.next).grenades ||
        m.epoch !== this.epoch ||
        !['ready', 'match', 'countdown', 'warmup'].includes(this.phase) ||
        !Array.isArray(m.picks) ||
        m.picks.length !== 2 ||
        !m.picks.every((kind) => ['smoke', 'flash', 'molotov'].includes(kind))
      )
        return
      this.picks[i] = [...m.picks]
      if (this.config.grenades) {
        this.players[i].utilities = [...m.picks]
        this.players[i].utility = null
      }
      return
    }
    if (m.type === 'appearance') {
      // Both the selected primary and its counter stay fixed during play.
      // The silencer can change in play and is sampled when a shot is accepted.
      if (
        ['live', 'result'].includes(this.phase) &&
        m.style !== (this.appearance[i]?.style ?? 'Delta')
      )
        return
      if (primaryChoices.includes(m.style)) {
        const old = this.appearance[i]?.style
        cancelEmote(this.players[i])
        if (old !== m.style) {
          this.stopBurst(i)
          const p = this.players[i]
          const from = spareSlot[old]
          const to = spareSlot[m.style]
          if (from || to) {
            this.stopShells(p)
            // Equipment changes cannot bypass the current shot's cooldown.
            p.cycle = tubeFed(m.style) ? this.cool[i] : 0
          }
          // Route each transition through the rifle counter.
          if (from) [p.ammo, p[from]] = [p[from], p.ammo]
          if (isSniper(old) !== isSniper(m.style)) [p.ammo, p.stowed] = [p.stowed, p.ammo]
          if (to) [p.ammo, p[to]] = [p[to], p.ammo]
        }
        this.appearance[i] = {
          ...this.appearance[i],
          style: m.style,
          suppressed: m.style !== 'Spas' && !isLeverOrBelt(m.style) && m.suppressed === true,
        }
      }
      return
    }
    if (m.type === 'settings' && i === 0) {
      if (!this.gun && typeof m.values?.grenades === 'boolean')
        this.next.grenades = m.values.grenades
      for (const [k, min, max, step] of [
        ['goal', 1, maxGoal, 1],
        ['pickSeconds', 3, 12, 1],
        ['seconds', 30, 180, 5],
        ['speed', 3, 8, 0.1],
        ['knifeBoost', 0, 40, 5],
        ['damage', 10, 100, 1],
        ['regen', 0, 30, 1],
        ['delay', 100, 500, 10],
        ['bloom', 0, 20, 1],
        ['settle', 50, 300, 10],
        ['capacity', 3, 30, 1],
        ['reloadMs', 500, 3500, 10],
      ]) {
        const n = m.values?.[k]
        if (Number.isFinite(n))
          this.next[k] = +Math.max(min, Math.min(max, Math.round(n / step) * step)).toFixed(1)
      }
      if (this.phase !== 'match') this.checkGoal()
      if (['warmup', 'ready'].includes(this.phase)) {
        if (
          this.config.capacity !== this.next.capacity ||
          this.config.reloadMs !== this.next.reloadMs
        )
          this.players.forEach((p, seat) =>
            Object.assign(p, counters(this.next, this.appearance[seat]?.style)),
          )
        const newUtilities = this.config.grenades !== this.next.grenades
        this.config = { ...this.next }
        if (this.gun) this.config = { ...this.config, grenades: false, goal: 1, pickSeconds: 3 }
        if (newUtilities) {
          this.effects = []
          this.refreshUtilities()
        }
      }
    }
    if (
      m.type === 'ready' &&
      ((!this.flag && !this.infection && !this.gun && m.epoch === undefined) ||
        m.epoch === this.epoch) &&
      ['ready', 'match'].includes(this.phase) &&
      this.online.every(Boolean)
    ) {
      this.ready[i] = true
      if (this.ready.every(Boolean)) {
        if (this.phase === 'match') this.clearScoreboard()
        this.reset('countdown')
      }
    }
    const moving = this.infection
      ? this.phase === 'countdown' || this.phase === 'live'
      : this.phase === 'warmup' || this.phase === 'live'
    if (!this.online[i] || m.epoch !== this.epoch || !moving) return
    if (!this.players[i].hp) return
    // Other seats stay in the same epoch when only one player respawns.
    if ((this.flag || this.infection || this.gun) && (m.life ?? 0) !== this.players[i].life) return
    if (m.type === 'practice') return this.setPractice(i, m.mode, m.start)
    if (m.type === 'reload' && this.phase !== 'countdown') return this.requestReload(i)
    if (m.type !== 'move') return
    if (
      !Number.isSafeInteger(m.seq) ||
      !Number.isFinite(m.yaw) ||
      !Number.isFinite(m.pitch) ||
      Math.abs(m.yaw) > 10000
    )
      return
    const q = this.queues[i]
    if (m.seq <= (q.at(-1)?.seq ?? this.players[i].seq)) return
    const command = {
      seq: m.seq,
      k: m.k & (31 | walkBit | crouchBit),
      yaw: m.yaw,
      pitch: Math.max(-1.5, Math.min(1.5, m.pitch)),
      knife: m.knife === true,
      sidearm: m.knife !== true && m.sidearm === true,
      karambit: m.knife === true && m.karambit === true,
      swing: m.knife === true && m.swing === true,
      reload: m.reload === true,
      utilitySlot: m.utilitySlot === 0 || m.utilitySlot === 1 ? m.utilitySlot : null,
      throwSlot: m.throwSlot === 0 || m.throwSlot === 1 ? m.throwSlot : null,
      fire: m.fire === true,
      scoped: m.scoped === true,
    }
    if (this.phase !== 'countdown' && (m.emote === 'stop' || isEmote(m.emote)))
      command.emote = m.emote
    if (this.infection) {
      const infected = this.players[i].infected
      command.knife = infected
      command.karambit = false
      command.swing = infected && m.swing === true
      command.throwKnife = infected && m.throwKnife === true
      command.insert = infected && m.insert === true
      if (infected || this.phase === 'countdown') {
        command.sidearm = command.fire = command.reload = command.scoped = false
        command.utilitySlot = command.throwSlot = null
      }
    }
    if (this.gun) {
      const stage = ladder[this.gun.levels[i]]
      command.sidearm = stage === 'Cove'
      command.knife = stage === 'Knife'
      command.karambit = command.knife && m.karambit === true
      command.swing = command.knife && m.swing === true
      command.fire = !command.knife && command.fire
      command.utilitySlot = command.throwSlot = null
    }
    enqueue(q, command)
  }
  finish(i) {
    if (this.mode === 'elimination') this.stats?.commit()
    this.flagStats?.commit()
    this.queuedCut.fill(false)
    this.effects = []
    if (this.infection) {
      this.infection.radar = null
      this.infection.knives = []
    }
    for (const p of this.players) {
      p.utility = null
      stopEmote(p)
    }
    this.players.forEach((_, seat) => this.stopBurst(seat))
    this.winner = i
    if (this.gun) {
      this.phase = 'match'
      this.ticks = 0
      this.ready = this.online.map(() => false)
      return
    }
    // Keep the last 32 outcomes even if repeated draws extend a match.
    // Scores and the round number stay independent of this display window.
    this.history = (this.history + (i < 0 ? 'D' : i)).slice(-32)
    if (i >= 0) this.scores[i]++
    this.phase = i >= 0 && this.scores[i] >= this.config.goal ? 'match' : 'result'
    this.ticks = 150
    this.ready = this.online.map(() => false)
  }
  // Resolve one trigger pull for accuracy stats, with independent stops for
  // each pellet. Use the closest enemy contact for the primary hit marker.
  resolveShot(i, direction, previousHP) {
    if (this.players[i].lastStyle !== 'Spas') return this.resolveRay(i, direction, previousHP)
    // A volley sees one pose per living opponent. Its nine pellets
    // still take independent paths through cover.
    const heads = []
    const contacts = spasDirections(direction, this.random).map((ray) =>
      this.resolveRay(i, ray, previousHP, false, heads),
    )
    let primary = contacts[0]
    for (const c of contacts)
      if (c.impact.hit && (!primary.impact.hit || c.impact.distance < primary.impact.distance))
        primary = c
    const pellets = contacts
      .filter((c) => c !== primary)
      .map(({ impact }) => ({
        ...impact,
        point: impact.point.map((v) => Math.round(v * 1000) / 1000),
        distance: Math.round(impact.distance * 1000) / 1000,
      }))
    return { ...primary, impact: { ...primary.impact, pellets }, contacts }
  }
  // Evaluate the entire ray against the same set of living players for each
  // shot in this tick. A teammate can shield an opponent but takes no damage.
  allies(i, j) {
    if (this.gun) return i === j
    return this.infection ? this.players[i].infected === this.players[j].infected : i % 2 === j % 2
  }
  resolveRay(i, direction, previousHP, sniper = isSniper(this.players[i].lastStyle), heads) {
    const ray = castWorld(this.players[i], direction, this.boards, sniper)
    if (this.phase !== 'live') {
      const dummy = this.practice?.target
      return { impact: traceTarget(ray, dummy?.hp ? dummy : null) }
    }
    let impact, victim
    for (const [seat, other] of this.players.entries()) {
      if (seat === i || !previousHP[seat]) continue
      let center = heads?.[seat]
      if (!center) {
        const target = equipped(other)
        center = headCenter({
          ...target,
          reloadProgress: target.reload ? 1 - target.reload / target.reloadTotal : 1,
          reloadTail: finishFraction(this.config, target.reloadTotal),
        })
        if (heads) heads[seat] = center
      }
      const hit = traceTarget(ray, other, center)
      if (
        !impact ||
        hit.distance < impact.distance ||
        (hit.hit && hit.distance === impact.distance && this.allies(seat, i))
      ) {
        impact = hit
        victim = seat
      }
    }
    if (!impact) impact = traceTarget(ray, null)
    if (impact.hit && (this.infection || this.teamSize > 1)) {
      if (this.allies(victim, i)) {
        impact.blockedBy = victim
        impact.hit = impact.headshot = impact.legshot = false
      } else impact.target = victim
    }
    return { impact, victim }
  }
  // Contact is resolved at the blade's crossing, using the poses, boards
  // and living seats shared by this tick's shots. No swing can inherit the
  // primary's penetration or hit somebody through a board it just broke.
  strike(i, previousHP) {
    const p = this.players[i]
    const aim = direction(p)
    const reach = p.infected ? 1.9 : bladeReach
    const { impact, victim } = this.resolveRay(i, aim, previousHP, false)
    const cone = p.infected ? 0.62 : 0.77
    if (impact.board != null && impact.distance <= bladeReach) {
      p.breaches = (p.breaches ?? 0) + 1
      p.lastBreach = impact.board
      return impact.board
    }
    if (impact.blockedBy != null && impact.distance <= reach) return
    const live = this.phase === 'live'
    const candidates = live ? this.players : [this.practice?.target]
    let nearest = reach,
      target
    for (const q of candidates) {
      if (!q || q === p || !(live ? previousHP[q.seat] : q.hp)) continue
      const x = q.x - p.x,
        y = q.y - p.y,
        z = q.z - p.z
      const d = Math.hypot(x, y, z)
      if (d > nearest) continue
      const forward = x * aim[0] + z * aim[2]
      if (d > 0.4 && forward + y * aim[1] < d * cone) {
        // A close croucher can put the crosshair steeply above or below
        // the feet-to-feet cone. Only a direct hit may relax its pitch.
        if (
          !impact.hit ||
          impact.distance > reach ||
          (live && victim !== q.seat) ||
          forward < Math.hypot(x, z) * Math.cos(p.pitch) * cone
        )
          continue
      }
      if (
        !visibleFrom(p, eyeHeight(p), q.x, q.y + chestHeight(q), q.z, this.boards) &&
        !visibleFrom(p, eyeHeight(p), q.x, q.y + eyeHeight(q), q.z, this.boards)
      )
        continue
      nearest = d
      target = q
    }
    if (!target || (live && this.allies(i, target.seat))) return
    p.bladeHits = (p.bladeHits ?? 0) + 1
    if (!live) this.hitDummy(60, { distance: nearest, blade: true })
    else if (
      this.damage(target.seat, p.infected || this.gun ? 100 : 60, !p.infected, i) &&
      !target.hp
    ) {
      const kit = this.appearance[i]
      target.fatal = {
        owner: i,
        zone: 'body',
        distance: nearest,
        weapon: p.karambit ? (kit?.ring ?? 'Karambit') : (kit?.blade ?? 'Knife'),
      }
    }
  }
  // A repeated click sent one cycle later can reach us a few ticks early.
  // Keep just one continuation in the same 150 ms window as the client.
  // It carries neither aim nor damage. Both are resolved at the next contact.
  stepCut(i, p, m) {
    const changed = m && (!m.knife || p.karambit !== m.karambit)
    if (changed) {
      p.swing = 0
      if (p.swingReverse !== undefined) delete p.swingReverse
    }
    if (this.queuedCut[i] || m?.swing) {
      const interrupted =
        changed ||
        !p.knife ||
        p.toss ||
        p.emote ||
        p.utility ||
        p.throwRecovery ||
        m?.emote ||
        m?.throwKnife ||
        m?.insert ||
        m?.utilitySlot != null ||
        m?.throwSlot != null
      if (interrupted) this.queuedCut[i] = false
      else if (m?.swing && p.swing > 0 && p.swing <= cutWindow) this.queuedCut[i] = true
    }
    if (p.swing || this.bladeWait[i]) return
    // Infected starts normally go through infectedActions, where a throw
    // has priority. A queued cut may mature between input packets.
    if (!this.queuedCut[i] && (this.infection || !m?.swing)) return
    this.queuedCut[i] = false
    p.swing = swingTicks
    if (!this.infection) this.bladeWait[i] = swingTicks
    // Carry the last accepted hand across idle frames. A remote view can
    // miss an entire stroke during a render stall or enter mid-combination.
    if ((m?.karambit ?? p.karambit) && pairedBlade(this.appearance[i]?.ring))
      p.swingReverse = p.swingReverse === false
  }
  tick() {
    // Only retransmit the secondary marks for five snapshots, including
    // when the last shot ended the match and the action is frozen.
    for (const p of this.players) {
      if (!p.shot || p.shotAge >= 60) continue
      if (p.impact?.pellets || this.phase === 'live' || this.phase === 'warmup') p.shotAge++
      if (p.shotAge === 10 && p.impact?.pellets) delete p.impact.pellets
    }
    if (['paused', 'ready', 'match'].includes(this.phase)) return
    if (this.phase === 'countdown') {
      if (--this.ticks === 0) {
        this.phase = 'live'
        this.ticks = this.gun ? 0 : this.config.seconds * 60
        if (this.infection) outbreak(this)
        return
      }
      if (!this.infection) return
    }
    if (this.phase === 'result') {
      if (--this.ticks === 0) {
        this.round++
        this.reset('countdown')
      }
      return
    }
    // The remaining clock becomes a recap timer on the decisive tick.
    // Keep a monotonic simulation clock through that last snapshot.
    if (this.phase === 'live') this.roundTick++
    if ((this.flag || this.infection || this.gun) && this.phase === 'live') this.stepRespawns()
    const previousHP = this.players.map((p) => p.hp)
    this.stepPractice()
    const commands = this.queues.map(take)
    this.players.forEach((p, i) => {
      const m = commands[i]
      if (!p.hp) {
        if (p.scoped) delete p.scoped
        return
      }
      const primary = this.appearance[i]?.style
      const tube = tubeFed(primary)
      if (this.cool[i] > 0) this.cool[i]--
      if (p.throwRecovery > 0) p.throwRecovery--
      recoverKick(p)
      if (p.cycle > 0) p.cycle--
      if (p.handgunCool > 0) p.handgunCool--
      if (p.handgunReload && --p.handgunReload === 0) {
        p.handgunTotal = 0
        p.handgunAmmo = handgunCapacity
      }
      if (p.swing > 0) p.swing--
      if (this.bladeWait[i]) this.bladeWait[i]--
      if (p.reload > 0 && --p.reload === 0) {
        if (tube) {
          if (++p.ammo < magazine(this.config, primary)) {
            const pump =
              primary === 'Spas' && p.ammo === spasCapacity - 1 && p.reloadStartAmmo === 0
            p.reload = p.reloadTotal =
              primary === 'Lever' ? leverRoundTicks : reloadTicks(this.config, primary, pump)
          } else this.stopShells(p)
        } else {
          const current = p.reloadSniper === isSniper(this.appearance[i]?.style)
          if (current) p.ammo = magazine(this.config, this.appearance[i]?.style)
          else p.stowed = p.reloadSniper ? sniperCapacity : this.config.capacity
          p.reloadTotal = 0
          p.reloadStartAmmo = undefined
        }
      }
      if (m) {
        p.seq = m.seq
        p.yaw = m.yaw
        p.pitch = m.pitch
      }
      // Let prediction and the room consume the same interrupt. During the
      // lock, acknowledge aim but remove the command before any action runs,
      // including queued cuts, equipment changes and Infected abilities.
      // A remaining count of 1 expires at the start of this step.
      if (p.emote || p.emoteRecovery > 1) {
        if (m) this.held[i] = m.fire
        this.queuedCut[i] = false
        commands[i] = undefined
        stepPlayer(p, m?.k ?? 0, this.config, m?.knife, this.boards, m)
        return
      }
      if (m) {
        // Derive the visible item from this seat's inventory. A slot change
        // must also stop a burst that would fire on its own between packets.
        p.utility =
          this.config.grenades && !p.throwRecovery && m.utilitySlot !== null
            ? (p.utilities[m.utilitySlot] ?? null)
            : null
        if (p.utility || p.throwRecovery || (this.config.grenades && m.throwSlot !== null)) {
          this.stopBurst(i)
          m.fire = m.swing = m.knife = m.karambit = m.sidearm = m.reload = false
        } else if (m.knife || m.sidearm) this.stopBurst(i)
      }
      this.stepCut(i, p, m)
      if (this.online[i]) {
        // A skipped command stops movement, but mustn't pop a stationary
        // player out of cover when packets arrive in a burst.
        // Don't treat network silence as releasing Jump while hooked.
        const latch = p.hookHeld || p.ride?.armed === false
        const keys = m?.k ?? (p.crouchHeld ? crouchBit : 0) | (latch ? 16 : 0)
        stepPlayer(p, keys, this.config, m?.knife, this.boards, m)
        const stowed = p.sidearm || p.knife || p.utility || p.throwRecovery || m?.throwSlot != null
        if (tube && stowed) this.stopShells(p)
        // Switching primaries can interrupt an empty belt change. Start it again
        // on re-equipping, without reissuing reload requests every tick.
        const autoReload = tube ? p.queueShell || !p.ammo : primary === 'Belt' && !p.ammo
        if (m?.reload || (!stowed && !p.cycle && !p.reload && autoReload)) this.requestReload(i)
        if (
          this.config.grenades &&
          m &&
          !p.throwRecovery &&
          m.throwSlot !== null &&
          p.utilities[m.throwSlot] &&
          !atUtilityLimit(this.effects, i)
        ) {
          throwUtility(this, i, p.utilities[m.throwSlot])
          p.utilities[m.throwSlot] = null
          p.utility = null
          p.throwRecovery = Math.round(utilityRecoveryMs / (1000 * dt))
        }
        // Replay metadata only. Retain focus across input gaps, clear it
        // on a slot change and leave every ordinary snapshot unchanged.
        if (p.scoped || m?.scoped) {
          if (
            this.phase === 'live' &&
            this.mode === 'elimination' &&
            !stowed &&
            !p.reload &&
            !p.emote &&
            isSniper(this.appearance[i]?.style) &&
            (!m || m.scoped)
          ) {
            p.scoped = true
          } else delete p.scoped
        }
      }
    })
    if (this.phase === 'countdown') return
    this.takeArmor()
    let damagedBoards
    const previousArmor = this.players.map((p) => p.armor)
    this.players.forEach((p, i) => {
      const m = commands[i]
      if (!this.online[i] || !previousHP[i] || (!m && !p.burst)) return
      // Keep the edge across gaps in network input. A held press during a cycle
      // or reload must never turn into an automatic shot when the timer expires.
      const fresh = m?.fire && !this.held[i]
      if (m) this.held[i] = m.fire
      const style = p.sidearm ? 'Cove' : (this.appearance[i]?.style ?? 'Delta')
      const sniper = isSniper(style)
      const surge = style === 'Surge'
      const ammo = p.sidearm ? 'handgunAmmo' : 'ammo'
      const cooling = p.sidearm ? p.handgunCool : this.cool[i]
      const shotgun = style === 'Spas'
      const tube = tubeFed(style)
      if (p.knife || cooling || !p[ammo]) return
      if (tube && fresh && p.reload) {
        if (shotgun && p.reloadStartAmmo === 0 && p.ammo === spasCapacity - 1) return
        this.stopShells(p)
      }
      if (equipped(p).reload) return
      // Once accepted, a tap runs on the simulation clock with the latest aim.
      const startingBurst = surge && !p.burst
      if (
        !p.burst &&
        (!m?.fire || ((tube || sniper || surge || p.sidearm || style === 'Deagle') && !fresh))
      )
        return
      if (startingBurst) p.burst = Math.min(burstSize, p.ammo)
      if (surge) p.burst--
      if (p.sidearm) p.handgunCool = shotTicks(this.config, style)
      else if (surge && !p.burst) this.cool[i] = burstRecoveryTicks
      else this.cool[i] = shotTicks(this.config, style, p.shot)
      p.shot++
      p.shotAge = 0
      if (p.lastStyle !== style) p._kickBeat = 0
      p.lastStyle = style
      p.lastSuppressed = !shotgun && !isLeverOrBelt(style) && this.appearance[i]?.suppressed === true
      p[ammo]--
      if (tube) p.cycle = this.cool[i]
      else if (!p[ammo]) this.startReload(i)
      else if (sniper) p.cycle = cycleTicks
      const practice = this.practice
      // The pellet pattern adds its intrinsic spread around this center ray.
      const bloom = shotgun ? p.bloom : shotBloom(style, m?.scoped, p.bloom)
      const direction = shotDirection({ ...p, bloom }, this.random)
      const shot = this.resolveShot(i, direction, previousHP)
      p.impact = shot.impact
      if (this.boards) {
        for (const { impact } of shot.contacts ?? [shot]) {
          if (impact.board == null) continue
          // Use a copy so simultaneous shots see the same cover and
          // archived frames retain their original state.
          damagedBoards ??= this.boards.slice()
          damagePanel(damagedBoards, maps[this.map].boards, impact.board, sniper ? boardHP : 1)
        }
      }
      // Apply after tracing so the first shot always starts at the current aim.
      applyKick(p, style, startingBurst ? 0 : undefined)
      if (!p.impact.hit) return
      let dummyDamage = 0
      for (const { impact, victim } of shot.contacts ?? [shot]) {
        if (!impact.hit) continue
        let amount =
          impact.headshot && !shotgun
            ? 100
            : damageFor(
                style,
                this.config.damage,
                impact.distance,
                p.lastSuppressed,
                impact.legshot,
                impact.headshot,
              )
        if (impact.entry) amount = Math.round(amount * (impact.headshot ? 0.9 : 0.65))
        if (practice) dummyDamage += amount
        else {
          const torso = !impact.headshot && !impact.legshot
          const lost = this.damage(victim, amount, torso, i, impact.headshot)
          if (lost && !this.players[victim].hp)
            this.players[victim].fatal = {
              owner: i,
              weapon: style,
              zone: impact.headshot ? 'head' : torso ? 'body' : 'legs',
              distance: impact.distance,
            }
          if (sniper && torso && !impact.entry) this.players[victim].armor = 0
        }
      }
      if (practice) this.hitDummy(dummyDamage, p.impact)
    })
    if (this.infection) infectedActions(this, commands, previousHP)
    for (const [i, p] of this.players.entries()) {
      if (
        !this.online[i] ||
        !previousHP[i] ||
        !p.knife ||
        p.toss ||
        p.swing !== swingTicks - strikeTick
      )
        continue
      const board = this.strike(i, previousHP)
      if (board != null) {
        damagedBoards ??= this.boards.slice()
        damagePanel(damagedBoards, maps[this.map].boards, board, boardHP, true)
      }
    }
    if (damagedBoards) this.boards = damagedBoards
    if (this.effects.length)
      advanceUtility(this, (victim, amount, owner) => {
        if (victim === 'dummy') this.hitDummy(amount)
        else if (this.damage(victim, amount, false, owner) && !this.players[victim].hp)
          this.players[victim].fatal = { owner, zone: 'fire' }
      })
    if (this.phase === 'live') {
      // Resolve the whole volley before eliminating anyone. Mutual
      // knockouts remain possible regardless of seat order.
      const totals = [0, 0]
      this.players.forEach((p, i) => {
        if (!p.hp) {
          if ((this.teamSize > 1 || this.flag || this.infection || this.gun) && previousHP[i]) {
            this.queues[i].length = 0
            this.stopBurst(i)
            p.utility = null
            p.vx = p.vy = p.vz = 0
          }
          return
        }
        if (p.hp === previousHP[i] && p.armor >= previousArmor[i]) this.stepHealth(p, i)
        totals[i % 2] += p.hp
      })
      if (this.gun) return this.scoreGun(previousHP)
      if (this.infection) return scoreInfection(this, previousHP)
      if (this.flag) {
        // Finish the volley first: a carrier killed on the line cannot score.
        this.stepFlag()
        if (this.phase === 'live' && --this.ticks === 0) this.finish(-1)
        return
      }
      const [a, b] = totals
      if (--this.ticks === 0 || !a || !b) {
        this.finish(a === b ? -1 : a > b ? 0 : 1)
        // Several knockouts can share a network report. Prefer this exact
        // tick, then the lowest victim seat if two shots landed together.
        if (this.phase === 'match' && this.teamSize > 1) {
          this.finalVictim = this.players.findIndex(({ hp, fatal }, seat) => {
            const owner = fatal?.owner
            return (
              previousHP[seat] &&
              !hp &&
              seat % 2 !== this.winner &&
              previousHP[owner] &&
              owner % 2 === this.winner
            )
          })
        }
      }
    }
  }
  state() {
    const { players, ready, scores, config, next, phase, winner, round, epoch, ticks } = this
    return {
      protocol,
      teamSize: this.teamSize,
      mode: this.mode,
      flag: this.flag,
      infection: this.infection,
      ...(this.gun ? { gun: this.gun } : {}),
      boards: this.boards,
      map: this.map,
      armorSpot: this.armorSpot,
      effects: this.effects,
      names: this.names.slice(),
      appearance: this.appearance,
      practice: this.practice,
      players,
      ready,
      scores,
      ...(phase === 'match' && this.finalVictim >= 0 ? { finalVictim: this.finalVictim } : {}),
      ...(this.stats && this.mode === 'elimination' && phase !== 'warmup'
        ? { scoreboard: this.stats.rows, roundTick: this.roundTick }
        : {}),
      ...(this.flagStats && phase !== 'warmup'
        ? { flagBoard: this.flagStats.rows, roundTick: this.roundTick }
        : {}),
      history: this.history,
      config,
      next: this.infection || this.gun ? config : next,
      phase,
      winner,
      round,
      epoch,
      left: Math.ceil(ticks / 60),
    }
  }
}
