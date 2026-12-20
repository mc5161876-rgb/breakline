import { fallDirection } from './round-end.js'
import { playerName } from './player-names.js'
import { gearName } from './gear-names.js'
import { dt } from './arena.js'
import { utilityRecoveryMs } from './utility.js'

const tossTicks = Math.round(utilityRecoveryMs / (dt * 1000))

// Only use a view that was alive going into the last exchange. A delayed
// Molotov can belong to a player who fell much earlier in the round.
export function finalCameras(s, previous) {
  if (s.challenge) return [0, 1]
  const players = s.players
  const live = previous.flatMap((p, i) => (p.hp ? [i] : []))
  const contenders = live.filter((i) => i % 2 === s.winner)
  const rivals = live.filter((i) => i % 2 !== s.winner)
  const direct = (i) => !players[i].hp && contenders.includes(players[i].fatal?.owner)
  const victim =
    rivals.includes(s.finalVictim) && direct(s.finalVictim) ? s.finalVictim : rivals.find(direct)
  if (victim !== undefined) return [victim, players[victim].fatal.owner]
  // Time up, self damage or a fire that outlived its owner. Show the two
  // closest opponents at the bell, preferring a survivor from each side.
  const survivors = (seats) =>
    seats.some((i) => players[i].hp) ? seats.filter((i) => players[i].hp) : seats
  let best,
    gap = Infinity
  for (const i of survivors(contenders)) {
    for (const j of survivors(rivals)) {
      const a = players[i],
        b = players[j]
      const distance = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      if (distance < gap) {
        best = [j, i]
        gap = distance
      }
    }
  }
  return best
}

// Names appear only in the local player. The movie and its filename use
// anonymous seat labels even if someone named themselves in the lobby.
export function pointOfView(s, seat, me) {
  const own = seat === me
  const team = s.teamSize > 1
  const badge = (seat % 2 ? 'Bravo ' : 'Alpha ') + (1 + Math.floor(seat / 2))
  const short = own ? 'Your POV' : s.challenge ? 'God Bot POV' : team ? badge : 'Rival POV'
  const title = team ? badge + ' POV' : short
  const file = team
    ? badge.replace(' ', '-')
    : s.challenge && !own
      ? 'God-Bot'
      : short.replace(' ', '-')
  const caption = s.challenge ? '' : own ? (team ? badge : '') : playerName(s, seat)
  return { short, title, file, caption }
}

export function replayReadout(label, player, item) {
  const weapon =
    item?.kind ??
    (player.knife
      ? player.karambit
        ? (player.appearance?.ring ?? 'Karambit')
        : (player.appearance?.blade ?? 'Knife')
      : player.sidearm
        ? 'Cove'
        : (player.appearance?.style ?? 'Delta'))
  return [label, gearName(weapon), player.hp ? player.hp + ' HP' : 'Out']
    .filter(Boolean)
    .join(' · ')
}

// Mark damage to either featured player. Counting the target instead of
// the shooter handles wall hits, burst fire, grenades and melee uniformly.
export function damageTicks(frames, start, cameras) {
  const marks = []
  for (let i = 1; i < frames.length; i++) {
    const at = frames[i].tick
    if (at < start) continue
    const first = frames[i - 1].players,
      next = frames[i].players
    if (
      cameras.some(
        (seat) =>
          next[seat].life === first[seat].life &&
          (next[seat].hp < first[seat].hp || next[seat].armor < first[seat].armor),
      )
    )
      marks.push(at - start)
  }
  return marks
}

export function damageStep(marks, position, direction, length) {
  return direction < 0
    ? (marks.findLast((t) => t < position - 0.001) ?? 0)
    : (marks.find((t) => t > position + 0.001) ?? length)
}

// Falling players and grenade gestures need history from before a seek.
// Store transition times alongside the tiny rolling snapshot window.
export function recordFalls(s, previous, tick) {
  return s.players.map((p, i) => {
    if (p.hp) return null
    if (previous?.falls[i] && previous.players?.[i]?.life === p.life) return previous.falls[i]
    const source = s.players[p.fatal?.owner] ?? s.players[i ^ 1]
    return { ...fallDirection(p, source, s.round), at: previous ? tick : tick - 2 / dt }
  })
}
export function recordThrows(s, previous, tick) {
  if (!s.config?.grenades) return
  return s.players.map((p, i) => {
    const sameLife = previous?.players?.[i]?.life === p.life
    const before = sameLife ? previous?.throws?.[i] : null
    if (p.utility) {
      if (before?.kind === p.utility && before.release === undefined) return before
      return { kind: p.utility, since: tick }
    }
    if (!p.throwRecovery) return null
    if (before?.release !== undefined && p.throwRecovery <= previous.players[i].throwRecovery)
      return before
    const slot = sameLife
      ? previous?.players[i]?.utilities?.findIndex((kind, j) => kind && !p.utilities?.[j])
      : -1
    const kind =
      previous?.players[i]?.utilities?.[slot] ??
      before?.kind ??
      s.effects?.find((e) => e.owner === i && !e.active && e.age <= tossTicks)?.kind
    if (!kind) return null
    const release = tick - (tossTicks - p.throwRecovery)
    return { kind, since: before?.since ?? release - 12, release }
  })
}
