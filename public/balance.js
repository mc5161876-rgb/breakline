// The room's body damage setting applies to Ember, Delta and Surge. Headshots are
// resolved separately by the match, before body damage is applied.
const singleHit = (style) => style === 'Ridge' || style === 'Quarry'
// Distances are in arena units. The chooser and the match use the same curve.
export const spasRange = { near: 3.5, far: 10 }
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

// Original camera impulses, in thousandths of a radian. Ease the climb
// above each knee and let successive accents pull it both up and down.
// The opening plays once. The longer phrases keep their own lateral rhythm.
const automatic = {
  Tempest: {
    knee: 55,
    damping: 0.3,
    rise: [9, 13, 10, 16, 11, 15, 9, 17, 12, 15, 11, 14],
    side: [-4, 5, -5, 4, -7, 2, -6, 4, -3, 8, -2, 6],
  },
  Delta: {
    knee: 65,
    damping: 0.24,
    rise: [
      19, 16, 18, 15, 16, 17, 14, 17, 11, 14, 18, 10, 9, 15, 17, 12, 8, 13, 17, 16, 10, 8, 13, 17,
      12,
    ],
    side: [
      0, 0, -4, -6, -8, -11, -10, -5, 4, 11, 15, 15, 12, 7, 1, -7, -13, -16, -13, -10, -3, 7, 12,
      15, 11,
    ],
  },
  Ember: {
    knee: 73,
    damping: 0.22,
    rise: [
      17, 13, 16, 12, 23, 19, 25, 17, 20, 24, 13, 22, 14, 10, 21, 24, 16, 20, 11, 15, 22, 25, 17,
      12, 20,
    ],
    side: [
      0, 0, 4, 6, 12, 15, 14, 10, -4, -15, -21, -23, -17, -9, -3, 12, 22, 21, 16, 11, -5, -14, -20,
      -23, -12,
    ],
  },
  Swift: {
    knee: 40,
    damping: 0.27,
    rise: [
      10, 11, 13, 10, 13, 11, 12, 9, 13, 10, 7, 8, 13, 11, 7, 9, 12, 14, 9, 6, 11, 12, 8, 7, 12,
    ],
    side: [
      0, 0, 3, 4, 7, 8, 6, -2, -7, -11, -11, -8, -5, 1, 8, 12, 10, 6, -3, -9, -12, -9, -4, 4, 10,
    ],
  },
}
// A fresh three-beat arc on each accepted Surge tap.
const surge = [
  [16, -3],
  [20, 9],
  [23, 5],
]
const coveRise = [0.017, 0.013, 0.016, 0.012]
const coveSide = [0.004, 0.006, 0.004, -0.003, -0.006, -0.006, -0.004, 0.003]
const returnTicks = 22
// Faster visual recovery keeps adjacent pulses separate at the new cadence.
const pulseMs = {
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
