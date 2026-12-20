import { advanceStride } from './gait.js'
import { interpolateBody } from './jump.js'
import { eyeHeight, chestHeight } from './stance.js'
import { move, trace } from './arena.js'
import { gearName } from './gear-names.js'

const clamp = (x, n = 1) => Math.max(-n, Math.min(n, x))
const smooth = (a, b, t) => {
  const u = Math.max(0, clamp((t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const angle = (d) => Math.atan2(Math.sin(d), Math.cos(d))

// Keep the camera on the same side of cover as the player, even on a
// narrow ledge. Use game solids so the view can't go through a wall.
function clearance(p, dx, dz, floor) {
  let distance = 0.46
  for (const y of [floor + 0.2, floor + 0.7, p.y + eyeHeight(p)]) {
    const hit = trace({ ...p, y: y - eyeHeight(p) }, null, [dx, 0, dz])
    distance = Math.min(distance, hit.distance - 0.14)
  }
  return Math.max(0, distance)
}
export function fallDirection(p, other, round) {
  const x = p.x - other.x
  const z = p.z - other.z
  const length = Math.hypot(x, z)
  const dx = length ? x / length : Math.sin(p.yaw)
  const dz = length ? z / length : Math.cos(p.yaw)
  const right = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
  const side = Math.abs(right) > 0.12 ? Math.sign(right) : (round + p.seat) % 2 ? 1 : -1
  const floor = p.y - (p.clearance || 0)
  return { side, head: p.fatal?.zone === 'head', dx, dz, floor }
}

function opponent(state, me) {
  if (!(state.teamSize > 1)) return 1 - me
  const own = state.players[me].fatal?.owner
  if (Number.isInteger(own) && own !== me) return own
  if (state.mode === 'infected') {
    const enemy = state.players.findIndex((p) => p.infected !== state.players[me].infected)
    return enemy < 0 ? me : enemy
  }
  const victim = state.players.findIndex((p, i) => i % 2 !== me % 2 && p.fatal?.owner === me)
  return victim >= 0 ? victim : me ^ 1
}

export function recap(state, me) {
  const down = state.players[me].hp === 0
  if (state.gun) {
    return {
      title: state.winner < 0 ? 'Draw' : state.winner === me ? 'You won' : 'Gun Game over',
      detail: state.gun.levels[me] + ' kills  ·  ' + state.gun.deaths[me] + ' deaths',
      down,
      trade: false,
      head: false,
    }
  }
  if (state.mode === 'infected') {
    const count = state.players.filter((p) => !p.infected).length
    const final = state.phase === 'match'
    return {
      title: !final ? 'Infected' : state.winner === 0 ? 'Survivors win' : 'Infected win',
      detail:
        (count ? count + (count === 1 ? ' survivor' : ' survivors') : 'Everyone turned') +
        '  ·  You scored ' +
        state.players[me].points +
        ' pts',
      down,
      trade: false,
      head: false,
    }
  }
  if (state.mode === 'flag' && ['result', 'match'].includes(state.phase)) {
    const tie = state.winner === -1
    const won = state.winner === me % 2
    return {
      title: tie ? 'Time up' : won ? 'Flag captured' : 'Enemy capture',
      detail: tie ? 'No capture this round' : (state.winner === 0 ? 'Alpha' : 'Bravo') + ' scored',
      down,
      trade: false,
      head: false,
    }
  }
  const victim = down ? me : opponent(state, me)
  const hit = state.players[victim].fatal
  const trade = state.players.every((p) => p.hp === 0)
  const won = state.winner === me % 2
  const stage = state.phase === 'match' ? 'Match' : 'Round'
  const title = trade
    ? 'Double KO'
    : state.challenge
      ? won
        ? 'Bot defeated'
        : 'Eliminated'
      : stage + (won ? ' won' : ' lost')
  const detail = !hit
    ? down
      ? 'Eliminated'
      : 'Elimination'
    : hit.zone === 'fire'
      ? hit.owner === victim
        ? 'Own Molotov'
        : 'Molotov'
      : [
          gearName(hit.weapon),
          { head: 'Headshot', body: 'Body hit', legs: 'Leg hit' }[hit.zone],
          Math.max(1, Math.round(hit.distance)) + ' m',
        ].join('  ·  ')
  return { title, detail, down, trade, head: hit?.zone === 'head' }
}

// A local presentation clock runs after the server stops movement. It never
// changes simulation time, hitboxes, scores, replay samples or the next spawn.
function followThrough(player) {
  const p = { ...player }
  const prev = { ...p }
  let tick = 0
  return (view, time) => {
    // Run the last bit of momentum through the real collision solver. A
    // winning jump still has to land even though the room has stopped.
    const t = Math.min(90, time * 60)
    while (tick < t) {
      Object.assign(prev, p)
      move(p, 0)
      advanceStride(p, prev.x, prev.z)
      tick++
    }
    const yaw = view.yaw
    const pitch = view.pitch
    interpolateBody(view, prev, p, t - tick + 1)
    view.on = p.on
    view.yaw = yaw
    view.pitch = pitch
  }
}

export function roundEnd(state, me, now, yaw, pitch) {
  if (['flag', 'infected', 'gun'].includes(state.mode) && ['result', 'match'].includes(state.phase))
    return { report: recap(state, me), start: now, render() {} }
  const player = state.players[me]
  const rival = state.players[opponent(state, me)]
  const down = player.hp === 0
  const mine = down ? fallDirection(player, rival, state.round) : null
  const theirs = rival.hp === 0 ? fallDirection(rival, player, state.round) : null
  const distance = Math.hypot(player.x - rival.x, player.z - rival.z)
  const bearing = Math.atan2(player.x - rival.x, player.z - rival.z)
  const turn = angle(bearing - yaw)
  const follow = 1 - smooth(0.25, 1.05, Math.abs(turn))
  const travel = down ? clearance(player, mine.dx, mine.dz, mine.floor) : 0
  const report = recap(state, me)
  const settle = followThrough(down ? rival : player)
  return {
    report,
    start: now,
    render(view, other, stamp, reduced) {
      const time = Math.max(0, (stamp - now) / 1000)
      if (other && theirs) other.death = { ...theirs, time }
      else if (other) {
        settle(other, time)
        other.pitch -= 0.09 * smooth(0.19, 1.65, time)
      }
      // A surviving player sees the target buckle and settle past the sights.
      // Retain the shot's recoil, then ease the line of sight down with them.
      const focus = smooth(0.14, 1.2, time) * follow
      if (!down) {
        settle(view, time)
        view.y += eyeHeight(player)
        const dip = Math.atan2(rival.y + 0.36 - view.y, Math.max(1, distance))
        const strength = reduced ? 0 : focus
        view.pitch += clamp(dip - view.pitch, 0.23) * strength * 0.82
        view.yaw += clamp(angle(bearing - view.yaw), 0.09) * strength * 0.6
        view.zoom += strength * (smooth(4, 19, distance) * 0.35 + 0.055 * smooth(0, 2.35, time))
        view.lower = strength * 0.11
        return
      }
      const { floor, side, head } = mine
      const force = head ? 1.18 : 0.9
      const impulse = Math.sin(Math.PI * Math.min(1, time / 0.305)) * force
      const descent = smooth(0.065, 0.74, time)
      const slide = smooth(0, 0.79, time)
      const since = Math.max(0, time - 0.68)
      const bounce = Math.sin(since * 26) * Math.exp(-since * 9)
      const h = player.y + eyeHeight(player)
      const lift = Math.max(0, player.vy || 0) * time * Math.exp(-time * 10)
      const aim = Math.atan2(
        rival.y + (theirs ? 0.32 : chestHeight(rival)) - floor - 0.225,
        distance,
      )
      view.vx = view.vz = 0
      view.lower = smooth(0.018, 0.38, time)
      view.handSide = side
      if (reduced) {
        view.y = h - (h - floor - 0.34) * smooth(0, 0.95, time)
        view.pitch = pitch + clamp(aim - pitch, 0.16) * focus
        view.yaw = yaw
        return
      }
      view.x = player.x + mine.dx * travel * slide
      view.z = player.z + mine.dz * travel * slide
      view.y = h + lift - (h - floor - 0.225) * descent + bounce * 0.092
      view.roll =
        side * (0.076 * impulse + 0.33 * descent - 0.12 * smooth(0.72, 1.6, time) + 0.054 * bounce)
      view.pitch =
        pitch +
        (aim - pitch) * focus +
        impulse * 0.105 -
        0.055 * Math.sin(Math.PI * descent) +
        0.046 * bounce
      view.yaw = yaw + turn * focus + side * (0.034 * impulse + 0.038 * Math.sin(Math.PI * slide))
      view.zoom += focus * (smooth(3, 23, distance) * 0.68 + 0.13 * smooth(0.52, 2.46, time))
    },
  }
}
