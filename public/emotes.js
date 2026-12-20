import { crouchBit } from './stance.js'
import { dances } from './dance-library.js'
// The room owns the clock. Snapshots and local prediction use the same
// elapsed ticks for the pose, forward travel and foot contacts.
export const griddy = { id: 'griddy', name: 'Griddy', ticks: 408, step: 0.38 }
export const emoteList = [griddy, ...dances]
export const emotes = Object.fromEntries(emoteList.map((d) => [d.id, d]))
export const isEmote = (id) => typeof id === 'string' && Object.hasOwn(emotes, id)

export const griddyBeat = (tick) => (tick / griddy.ticks) * 17 - 0.9

// Sixteen 38 cm steps. Ramp up and down over one count at each end.
// During the main phrase a count always covers exactly one step.
export function griddyDistance(tick) {
  const u = Math.max(0, Math.min(17, griddyBeat(tick) + 0.9))
  const steps = u < 1 ? 0.5 * u * u : u > 16 ? 16 - 0.5 * (17 - u) ** 2 : u - 0.5
  return griddy.step * steps
}

// Match displacement to the timeline in the character's facing frame.
// Rendering a preview and predicting a room input follow the same path.
export function travelFraction(d, tick) {
  // The two-knee skid loses speed and stops before the embrace and stand-up.
  if (d.slideUntil) {
    const u = Math.min(1, Math.max(0, (tick - 12) / (d.slideUntil * 60)))
    return u * (2 - u)
  }
  return Math.min(1, Math.max(0, (tick - 12) / (d.ticks - 24)))
}
export function danceTime(d, tick) {
  return Math.min(d.seconds, Math.max(0, (tick - 12) / 60))
}

// The contact mixer reads half turns of the existing stride clock.
// Advance on the heel strikes, starting with the right foot.
export function griddyGait(gait, tick) {
  const contact = Math.floor(griddyBeat(tick))
  if (contact < 0 || contact >= 16 || contact === Math.floor(griddyBeat(tick - 1))) return gait
  const next = Math.floor(gait / Math.PI + 1e-10) + 1
  return (next + ((next + contact) % 2)) * Math.PI
}

export function stopEmote(p) {
  if (!p.emote) return
  p.vx = p.vz = 0
  delete p.emote
  delete p.emoteTick
}

// Cancel before regular movement so a jump, shot or gear change never
// inherits the dance velocity. A tap toggles, while a menu can force stop.
export function stepEmote(p, keys, knife, m) {
  const switching =
    !!p.knife !== !!knife || (m && (!!p.karambit !== !!m.karambit || !!p.sidearm !== !!m.sidearm))
  const busy =
    p.hp === 0 ||
    p.crouch ||
    !p.on ||
    p.climbing ||
    (!p.emote && Math.hypot(p.vx, p.vz) > 0.05) ||
    p.swing ||
    p.burst ||
    p.cycle ||
    p.reload ||
    p.handgunReload ||
    p.utility ||
    p.throwRecovery
  const interrupt =
    m &&
    (m.fire ||
      m.scoped ||
      m.reload ||
      m.swing ||
      m.insert ||
      m.throwKnife ||
      m.utilitySlot != null ||
      m.throwSlot != null ||
      m.emote === 'stop')
  if (switching || busy || keys & (31 | crouchBit) || interrupt) return stopEmote(p)
  if (isEmote(m?.emote)) {
    if (m.emote === p.emote) return stopEmote(p)
    p.emote = m.emote
    p.emoteTick = 0
  } else if (p.emote && ++p.emoteTick >= emotes[p.emote].ticks) stopEmote(p)
}
