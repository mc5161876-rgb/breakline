import { contactPath, spatial } from './contacts.js'
import { footSurface } from './footing.js'

// Use the match mixer's clock throughout. Even if rendering stalls, the gear,
// body and surface meet at the same instant, with no pending browser timers.
export function roundEndSound(sound, m, old, me, space, listener = m.players[me]) {
  if (
    old?.phase !== 'live' ||
    m.epoch !== old.epoch ||
    (m.phase !== 'result' &&
      m.phase !== 'match' &&
      !((m.teamSize > 1 || m.mode === 'flag' || m.mode === 'infected') && m.phase === 'live'))
  )
    return
  // The last survivor has already switched in the final snapshot.
  const team = m.gun ? me : m.mode === 'infected' ? Number(old.players[me].infected) : me % 2
  const down = (i) => m.players[i].hp === 0 && old.players[i].hp > 0
  // On a simultaneous knockout each player hears their own fall.
  const seat = down(me) ? me : m.players.findIndex((_, i) => down(i))
  if (seat < 0) {
    if (m.phase !== 'live' && m.winner !== -1) sound.play(m.winner === team ? 'win' : 'loss')
    return
  }
  if (seat === me || m.phase !== 'live') sound.cancelInspect()
  const now = sound.now()
  const local = seat === me
  const p = m.players[seat]
  // Match the camera's floor, including the collision radius at crate lips.
  const body = { ...p, y: p.y - (p.clearance || 0) }
  const surface = footSurface(m.map, body)
  const location = { space, gain: 0.91, cutoff: 6900 }
  if (!local) {
    const source = spatial(listener, body)
    const path = contactPath(m.map, listener, body, 'land', surface.material, source.distance)
    location.distance = source.distance
    location.pan = source.pan
    location.gain = source.gain * path.gain
    location.cutoff = path.cutoff
  }
  if (location.gain > 0) {
    const rate = 0.94 + Math.random() * 0.12
    const landing = now + 0.68
    // Compensate for pitch variation so the torso always lands on the cut.
    sound.play('fall', { ...location, rate }, landing - 0.42 / rate)
    sound.play(
      'land',
      { ...location, ...surface, impact: 7.5, gain: location.gain * 0.78, rate: rate * 0.77 },
      landing - 0.008,
    )
  }
  // Let the last shot and the floor contact breathe before the score cue.
  if (m.phase !== 'live' && m.winner !== -1)
    sound.play(m.winner === team ? 'win' : 'loss', { gain: 0.52 }, now + 1.04)
}
