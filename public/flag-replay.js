import { direction, dt } from './arena.js'
import { flagHome } from './flag-home.js'
import { eyeHeight } from './stance.js'
import { visibleFrom } from './utility.js'

// Choose the second view only after the capture. A defender who saw the
// runner go by makes a better angle than one who respawned a metre away.
export function flagCameras(frames, map, winner) {
  const end = frames.at(-1)
  const runner = end?.flag?.carrier
  if (!Number.isInteger(runner) || runner % 2 !== winner || !end.players[runner]?.hp) return
  const weights = new Map()
  for (let i = 1 - winner; i < end.players.length; i += 2) weights.set(i, 0)
  let last = Infinity
  for (let j = frames.length - 1; j >= 0; j--) {
    const frame = frames[j],
      { tick, players, boards } = frame
    if (last - tick < 6) continue
    last = tick
    const target = players[runner]
    for (const [seat, weight] of weights) {
      const p = players[seat]
      if (!p.hp) continue
      const dx = target.x - p.x,
        dz = target.z - p.z
      const head = eyeHeight(p),
        goal = target.y + eyeHeight(target) - 0.11
      const dy = goal - p.y - head
      const d = Math.hypot(dx, dy, dz)
      const [vx, vy, vz] = direction(p)
      const facing = (dx * vx + dy * vy + dz * vz) / Math.max(0.01, d)
      const carrying = frame.flag?.carrier === runner
      const sees =
        target.hp &&
        facing > 0.67 &&
        visibleFrom({ ...p, map }, head, target.x, goal, target.z, boards)
      const approach = 1 / (1 + d / 6)
      weights.set(
        seat,
        weight + 1 + (target.hp ? approach : 0) + (sees ? (carrying ? 6 : 2) + approach * 4 : 0),
      )
    }
  }
  let rival,
    best = -1
  for (const [seat, weight] of weights)
    if (weight > best) {
      best = weight
      rival = seat
    }
  return rival === undefined ? undefined : [rival, runner]
}

// This string can be burned into a saved movie. Never include chat, user
// names, profile details or room identifiers in the export.
export function flagReadout(flag, players, pov, done) {
  const carrier = flag?.carrier
  if (!Number.isInteger(carrier)) return flag?.returnTicks ? 'Dropped flag' : 'Tower flag'
  const team = carrier % 2 ? 'Bravo' : 'Alpha',
    pad = carrier % 2 ? 'B' : 'A'
  if (done) return team + ' scores · Pad ' + pad
  const home = flagHome(carrier),
    raw = players[carrier]
  const left = Math.max(
    1,
    Math.ceil(Math.hypot(raw.x - home.x, raw.y - home.y, raw.z - home.z) - home.radius),
  )
  return (pov === carrier ? 'Carrying' : team + ' carries') + ' · ' + left + ' m to ' + pad
}

export function respawnText(player, since) {
  const remaining = Math.max(0, (player.respawnTicks - since) * dt)
  return 'Respawn in ' + remaining.toFixed(1) + ' s'
}

export function flagChanges(frames, start) {
  const times = []
  for (let j = 1; j < frames.length; j++) {
    const old = frames[j - 1].flag,
      next = frames[j].flag
    if (!next || frames[j].tick < start) continue
    if (old?.carrier !== next.carrier || (old?.returnTicks && !next.returnTicks))
      times.push(frames[j].tick - start)
  }
  return times
}
