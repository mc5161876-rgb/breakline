// One 60 Hz stance shared by prediction, the room, hit tests and the rig.
// The collision hull stays standing. A low pose protects you behind cover
// without opening one-way routes under stairs, pipes or crossing decks.
export const standingEye = 1.62
export const crouchEye = 1.16
export const crouchDrop = standingEye - crouchEye
export const crouchBit = 64
export const crouchTicks = 12
export const crouchScale = 0.35

export const eyeHeight = (p) => standingEye - crouchDrop * (p.crouch ?? 0)
export const chestHeight = (p) => 1.1 - 0.36 * (p.crouch ?? 0)
export const legHeight = (p) => 0.84 - 0.34 * (p.crouch ?? 0)

export function stepStance(p, keys, supported) {
  const low = !!(keys & crouchBit)
  if (!low && !p.crouchTick && !p.crouchHeld) return
  p.crouchHeld = low
  const delta = low && supported ? 1 : -1
  const tick = Math.max(0, Math.min(crouchTicks, (p.crouchTick ?? 0) + delta))
  const t = tick / crouchTicks
  p.crouchTick = tick
  p.crouch = t * t * (3 - 2 * t)
}
