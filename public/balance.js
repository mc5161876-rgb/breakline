// The room's body damage setting applies to Ember, Delta and Surge. Headshots are
// resolved separately by the match, before body damage is applied.
const singleHit = (style) => style === 'Ridge' || style === 'Quarry'
// Distances are in arena units. The chooser and the match use the same curve.
export const spasRange = { near: 3.3, far: 10 }
export const spasSpread = 3.85
export const smgRange = { near: 8, far: 28 }
export const quietRange = { near: 16, far: 30 }
function progression(distance, range) {
  return Math.max(0, Math.min(1, (distance - range.near) / (range.far - range.near)))
}

// One shared curve for both seats, practice, challenge and the picker.
// Distance only changes the score of a contact. The center ray stays put.
export function damageFor(
  style,
  baseDamage = 34,
  distance = 0,
  suppressed = false,
  legshot = false,
  headshot = false,
) {
  // Each pellet scores only its own contact, even for a headshot.
  if (style === 'Spas') {
    // Keep a reliable close center-mass hit. The damage knee also limits
    // lucky clusters at the far edge of a room and through long alleys.
    const pellet =
      15 -
      10 * progression(distance, spasRange) -
      3 * progression(distance, { near: spasRange.far, far: 16 })
    return Math.round(pellet * (headshot ? 1.4 : legshot ? 0.75 : 1))
  }
  // The lever rifle and LMG have fixed damage and no silencer.
  if (style === 'Lever') return legshot ? 48 : 68
  if (style === 'Belt') return legshot ? 20 : 26
  let damage = baseDamage
  if (singleHit(style)) damage = legshot ? 85 : 100
  else if (style === 'Tempest') {
    const power = 37 - 7 * progression(distance, { near: 13, far: 31 })
    damage = Math.round(legshot ? power * 0.75 : power)
  } else if (style === 'Deagle') damage = legshot ? 41 : 58
  else if (style === 'Cove') damage = 25
  else if (style === 'Swift') damage = Math.round(22 - 10 * progression(distance, smgRange))
  if (!suppressed) return damage
  // One extra unarmored body hit at close range under the default rules.
  const scale = 0.9 - 0.04 * progression(distance, quietRange)
  return Math.max(1, Math.floor(damage * scale))
}

// Total spread in degrees for both the crosshair and the hit check. Keep the
// hip-fire penalty out of movement state so zooming never erases running spread.
const hipFireDegrees = 10
export function shotBloom(style, scoped = false, movementBloom = 0) {
  if (style === 'Spas') return Math.hypot(spasSpread, movementBloom)
  if (!singleHit(style) || scoped === true) return movementBloom
  return Math.hypot(hipFireDegrees, movementBloom)
}

// Recoil impulses, in thousandths of a radian. Ease the climb
// above each knee and let successive accents pull it both up and down.
// After four opening shots, repeat the same left/right sweep until recovery.
const automatic = {
  // A gentle four-round opening gives way to a wider, slower sweep.
  Belt: {
    knee: 80,
    damping: 0.19,
    rise: [14, 15, 16, 17, 18, 21, 23, 22, 20, 17, 15, 16, 18, 21, 23, 22, 20, 17, 15, 16],
    side: [0, 0, -3, -7, -21, -21, -16, -10, 2, 11, 17, 22, 21, 21, 16, 10, -2, -11, -17, -22],
  },
  Tempest: {
    knee: 55,
    damping: 0.3,
    rise: [9, 13, 10, 16, 11, 15, 9, 17, 12, 15, 11, 14],
    side: [-4, 5, -5, 4, -7, 2, -6, 4, -3, 8, -2, 6],
  },
  Delta: {
    knee: 66,
    damping: 0.24,
    rise: [15, 15, 15, 15, 17, 18, 17, 15, 13, 12, 13, 15, 17, 18, 17, 15],
    side: [0, 0, -2, -6, -19, -14, -6, 8, 16, 17, 19, 14, 6, -8, -16, -17],
  },
  Ember: {
    knee: 76,
    damping: 0.22,
    rise: [17, 17, 17, 18, 21, 25, 24, 20, 17, 15, 17, 21, 25, 24, 20, 17],
    side: [0, 0, 5, 11, 28, 21, 8, -11, -24, -24, -28, -21, -8, 11, 24, 24],
  },
  Swift: {
    knee: 42,
    damping: 0.27,
    rise: [10, 11, 12, 12, 13, 14, 12, 10, 9, 10, 12, 14, 13, 11],
    side: [0, 0, 2, 6, 16, 8, -7, -15, -15, -16, -8, 7, 15, 15],
  },
}
// A fresh three-beat arc on each accepted Surge tap.
const surge = [
  [16, 0],
  [22, 9],
  [24, 7],
]
const coveRise = [0.016, 0.016, 0.018, 0.018]
const coveSide = [0.005, 0.009, 0.005, -0.004, -0.005, -0.009, -0.005, 0.004]
const returnTicks = 22
// Faster visual recovery keeps adjacent pulses separate at the new cadence.
const pulseMs = {
  Lever: 150,
  Belt: 77,
  Spas: 185,
  Swift: 68,
  Surge: 78,
  Ridge: 115,
  Quarry: 152,
  Cove: 105,
  Deagle: 175,
  Tempest: 68,
  Ember: 110,
  Delta: 92,
}
export function shotPulse(style, ageMs) {
  const duration = pulseMs[style] ?? 110
  return Math.min(1, Math.max(0, 1 - ageMs / duration))
}

// Apply after the current hit check. Keep all burst state on the player so a
// copied snapshot can be advanced independently, without touching movement bloom.
export function applyKick(player, style, beat = player._kickBeat ?? 0) {
  const profile = automatic[style]
  const up = player.recoil ?? 0
  const across = player.recoilYaw ?? 0
  if (profile) {
    const { knee, damping, rise, side } = profile
    const i = beat < rise.length ? beat : 4 + ((beat - 4) % (rise.length - 4))
    player.recoil = up + rise[i] / 1000 - Math.max(0, up - knee / 1000) * damping
    player.recoilYaw = across * 0.92 + side[i] / 1000
  } else if (style === 'Lever') {
    player.recoil = Math.min(0.09, up + 0.058)
    player.recoilYaw = across * 0.5 + 0.006
  } else if (style === 'Spas') {
    player.recoil = Math.min(0.11, up + 0.082)
    player.recoilYaw = across * 0.5 - 0.009
  } else if (style === 'Deagle') {
    player.recoil = Math.min(0.09, up + 0.064)
    player.recoilYaw = across * 0.6 + (beat % 2 ? -0.006 : 0.008)
  } else if (style === 'Surge') {
    const [rise, side] = surge[beat % surge.length]
    player.recoil = up + rise / 1000
    player.recoilYaw = across + side / 1000
  } else {
    const single = singleHit(style)
    const lift = single ? 0.022 : coveRise[beat % coveRise.length]
    const side = single || beat < 2 ? 0 : coveSide[(beat - 2) % coveSide.length]
    player.recoil = Math.min(single ? 0.07 : 0.06, up + lift)
    player.recoilYaw = Math.max(-0.018, Math.min(0.018, across + side))
  }
  player.recoilHold = 3
  player._kickBeat = singleHit(style) ? 0 : beat + 1
  player._kickLength = style === 'Surge' ? 13 : style === 'Swift' ? 15 : returnTicks
  player._kickReturn = player._kickLength
}

const smooth = (t) => t * t * (3 - 2 * t)

// One 60 Hz step. Scale both axes along the same smoothstep curve without
// storing a second pair of angles. The last step lands exactly at rest.
export function recoverKick(player) {
  player.recoil ??= 0
  player.recoilYaw ??= 0
  player.recoilHold ??= 0
  if (player.recoilHold > 0) {
    player.recoilHold--
    return
  }
  if (!player.recoil && !player.recoilYaw) return
  const length = player._kickLength || returnTicks
  const left = player._kickReturn || length
  player._kickReturn = left - 1
  if (left === 1) {
    player.recoil = player.recoilYaw = player._kickBeat = 0
    return
  }
  const scale = smooth((left - 1) / length) / smooth(left / length)
  player.recoil *= scale
  player.recoilYaw *= scale
}
