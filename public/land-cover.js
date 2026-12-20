// Paired downward latches identify the five kinds of protective cover.
// Mark both approaches with the same silhouette, even without color.
const sides = [-1, 1]
const ink = 0x19272c
const finishes = {
  // Body, cap, latch, reflector.
  counter: [0x09443f, 0xb88539, 0x173137, 0xffdf86],
  gurney: [0x466465, 0xd8e1ce, 0x962d26, 0xfff8e3],
  inspection: [0x26445c, 0x849da1, 0x162b39, 0xffc73b],
  transfer: [0x673223, 0xe5a531, 0x202827, 0xffe0a4],
  barrier: [0xbb9e74, 0x513d31, 0xa33621, 0xffecbf],
}

function blastWall({ box }, w, d, h, body, cap) {
  // Three compression panels share a cast plinth and a rolled steel spine.
  box(0, -h / 2, 0, w, h, d - 0.052, cap, 'cast')
  box(0, 0.075 - h, 0, w, 0.15, d, cap, 'cast')
  for (let j = -1; j <= 1; j++) {
    const x = (j * w) / 3
    box(x, -0.78, 0, w / 3 - 0.066, 0.98, d, body, 'cast')
    box(x, -1.19, 0, w / 3 - 0.031, 0.094, d + 0.012, 0x846044, 'steel')
    for (const s of sides) {
      box(x + s * 0.472, -0.726, 0, 0.055, 0.79, d + 0.03, cap, 'steel')
      for (const y of [-0.42, -1.02])
        box(x + s * 0.472, y, 0, 0.083, 0.062, d + 0.055, 0xb8b0a2, 'steel')
    }
  }
  for (const s of sides) box(s * (w / 2 - 0.052), -h / 2, 0, 0.104, h, d + 0.024, cap, 'steel')
}

export function coverRail(k, { x, y, z, w, d, h }, style) {
  const { box, local } = k
  const [body, cap, latch, reflector] = finishes[style]
  const stone = style === 'counter'
  const belt = style === 'inspection'
  const blast = style === 'barrier'
  local(x, y + h, z, 0, () => {
    if (blast) blastWall(k, w, d, h, body, cap)
    if (belt) {
      // The roller bed stays recessed. Both side guards and both end
      // stops extend to the impact plane, above the parcel and its label.
      for (const s of sides) {
        box(s * (w / 2 - 0.052), -0.16, 0, 0.104, 0.32, d, body, 'steel')
        box(0, -0.16, s * (d / 2 - 0.026), w, 0.32, 0.06, body, 'steel')
      }
    } else if (style === 'gurney') {
      box(0, -0.126, 0, w, 0.246, d, body, 'steel')
      box(0, -0.025, 0, w - 0.065, 0.05, d - 0.091, cap, 'cast')
    } else if (stone) {
      box(0, -0.284, 0, w + 0.061, 0.139, d + 0.061, body, 'steel')
      box(0, -0.338, 0, w + 0.081, 0.03, d + 0.081, cap, 'steel')
    } else if (style === 'transfer') {
      // Oil-resistant impact pads on a recessed switchgear lid.
      for (const s of sides) box(s * w * 0.208, -0.018, 0, w * 0.406, 0.036, d - 0.16, ink, 'steel')
    }
    const lip = d / 2 + (stone ? 0.048 : 0.014)
    for (const side of sides) {
      local(0, 0, 0, side === 1 ? 0 : Math.PI, () => {
        const height = stone ? 0.116 : 0.235
        const center = stone ? -0.204 : -0.141
        box(0, center, lip - 0.01, w, height, 0.038, body, 'steel')
        box(0, center - height * 0.5, lip, w, 0.038, 0.036, cap, 'steel')
        box(0, -0.032, lip + 0.003, w + 0.009, 0.06, 0.036, cap, 'steel')
        if (belt) {
          for (const s of sides)
            for (const shift of [0, 0.12, 0.24])
              box(
                s * (0.64 - shift),
                -0.156,
                lip + 0.011,
                0.059,
                0.134,
                0.008,
                reflector,
                'grain',
                0,
                0,
                s * 0.38,
              )
        }
        for (const s of sides) {
          const a = s * (w / 2 - 0.24)
          box(a, -0.142, lip + 0.008, 0.286, 0.279, 0.035, ink, 'steel')
          box(a, -0.14, lip + 0.027, 0.247, 0.24, 0.012, latch, 'steel')
          for (const dir of sides)
            for (const y of [-0.181, -0.104])
              box(
                a + dir * 0.045,
                y,
                lip + 0.035,
                0.118,
                0.034,
                0.007,
                reflector,
                'grain',
                0,
                0,
                dir * 0.48,
              )
        }
      })
    }
  })
}
