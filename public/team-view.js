import { eyeHeight } from './stance.js'
import { dt } from './arena.js'
import { shotPulse } from './balance.js'
import { equipped, finishFraction, swingTicks } from './duel.js'
import { remoteMotion } from './remote-motion.js'
import { fallDirection, roundEnd } from './round-end.js'

export const side = (i) => (i % 2 ? 'Bravo' : 'Alpha')
export const tag = (i) => side(i) + ' ' + (1 + Math.floor(i / 2))
export const occupied = (s) => s.online.filter(Boolean).length
export function alive(s, side) {
  return s.players.filter((p, i) => i % 2 === side && s.online[i] && p.hp > 0).length
}

function watchable(s, me) {
  return (
    s?.mode === 'elimination' &&
    s.teamSize > 1 &&
    !s.hunt &&
    !s.challenge &&
    !s.practice &&
    s.phase === 'live' &&
    !!s.online[me] &&
    s.players[me]?.hp === 0
  )
}
export function surviving(s, me) {
  if (!watchable(s, me)) return []
  return s.players.flatMap((p, i) => (p.hp && i % 2 === me % 2 && s.online[i] ? [i] : []))
}

// Each remote character keeps an independent interpolation history. Death
// poses use the last confirmed shot direction rather than a nearby teammate.
export function squadView() {
  const tracks = new Map()
  let cameraFall, observer, phaseEpoch
  function release() {
    tracks.clear()
    cameraFall = observer = phaseEpoch = null
  }
  function cycle(s, me, step) {
    if (observer == null || !watchable(s, me)) return false
    const seats = surviving(s, me)
    if (seats.length < 2) return false
    observer = seats[(seats.indexOf(observer) + step + seats.length) % seats.length]
    return true
  }
  function observe(s, me, now, first, yaw, pitch) {
    if (first || s.epoch !== phaseEpoch) {
      release()
      phaseEpoch = s.epoch
    }
    for (const [seat, p] of s.players.entries()) {
      if (!s.online[seat]) {
        tracks.delete(seat)
        continue
      }
      if (!tracks.has(seat)) tracks.set(seat, { motion: remoteMotion(seat), kick: -500 })
      const entry = tracks.get(seat)
      entry.motion.observe(s, me, now, first)
      if (p.shot && p.shot !== entry.shot) entry.kick = now - p.shotAge * dt * 1000
      entry.shot = p.shot
      if (!p.hp && !entry.death) {
        const source = s.players[p.fatal?.owner] ?? s.players[seat ^ 1] ?? s.players[0]
        entry.death = { ...fallDirection(p, source, s.round), at: now }
        if (seat === me) cameraFall = roundEnd(s, me, now, yaw, pitch)
      }
      if (p.hp) entry.death = null
    }
    if (s.players[me].hp) cameraFall = observer = null
    if (!watchable(s, me)) observer = null
    else if (cameraFall && now - cameraFall.start > 1150) {
      const seats = surviving(s, me)
      if (!seats.includes(observer)) observer = seats[0] ?? null
    }
  }
  function frame(s, me, view, now, received, reload, cycle, reduced) {
    const bodies = []
    for (const [seat, entry] of tracks) {
      if (seat === me && observer == null) continue
      const p = { ...equipped(s.players[seat]), seat, appearance: s.appearance[seat] }
      entry.motion.apply(p, now)
      p.kick = shotPulse(p.lastStyle, now - entry.kick)
      p.cycleProgress = cycle(p, now)
      const ticks = Math.max(0, now - received) / (1000 * dt)
      p.swingProgress = p.swing ? Math.min(1, 1 - (p.swing - ticks) / swingTicks) : 1
      p.reloadProgress = reload(p, now)
      p.reloadTail = finishFraction(s.config, p.reloadTotal)
      if (entry.death) p.death = { ...entry.death, time: (now - entry.death.at) / 1000 }
      if (seat === observer) {
        Object.assign(view, {
          ...p,
          y: p.y + eyeHeight(p),
          lower: 1,
          zoom: 1,
          yaw: p.yaw + (p.recoilYaw ?? 0),
          pitch: Math.min(1.5, p.pitch + p.recoil),
        })
      } else bodies.push(p)
    }
    if (cameraFall && observer == null) cameraFall.render(view, null, now, reduced)
    return bodies
  }
  return {
    observe,
    release,
    cycle,
    frame,
    get watching() {
      return observer
    },
  }
}
