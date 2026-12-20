import {
  accent,
  arc,
  cream,
  gold,
  ink,
  mix,
  shade,
  shirt,
  sides,
  trim,
  turn,
} from './street-tailor.js'

// Toe and heel centres differ by shoe, not by foot bone. Preserve the
// individual stance and the original sole contact instead of moving the feet.
const lasts = {
  tee: [
    [-225, -335, -171, -5],
    [226, -135, 177, 215],
  ],
  athlete: [
    [-186, -315, -163, 5],
    [198, -113, 180, 213],
  ],
  track: [
    [-212, -297, -171, -24],
    [212, -90, 183, 193],
  ],
  bomber: [
    [-223, -330, -165, -11],
    [224, -118, 165, 207],
  ],
  street: [
    [-254, -313, -207, 2],
    [236, -56, 193, 255],
  ],
}

export function kicks(g, model, side) {
  const sport = model === 'tee' || model === 'athlete'
  const female = model === 'street' || model === 'athlete' || model === 'track'
  const [toe, front, heel, back] = lasts[model][side === 'Left' ? 0 : 1]
  const narrow = model === 'track' ? -13 : model === 'street' ? -9 : model === 'bomber' ? -4 : 2
  const w = model === 'tee' ? 74 : 67 + narrow
  // Distance down the shoe, half width and tongue height. The knitted
  // upper sweeps up the instep and then turns back under the ankle.
  const sections = [
    [0, 7, 39],
    [0.022, 28 + narrow, 51],
    [0.092, 52 + narrow, 64],
    [0.18, 64 + narrow, 74],
    [0.28, 69 + narrow, 90],
    [0.36, 70 + narrow, 116],
    [0.43, 70 + narrow, 141],
    [0.51, w, 162],
    [0.58, w + 1, 168],
    [0.7, w, 152],
    [0.83, w - 2, 148],
    [0.91, w - 7, 135],
    [0.97, w - 22, 129],
    [1, 8, 81],
  ]
  const n = sections.length - 1
  function upper(t, u, thickness = 0) {
    const i = Math.min(n - 1, Math.floor(t * n))
    const f = t * n - i,
      a = sections[i],
      b = sections[i + 1]
    const stride = mix(a[0], b[0], f)
    const width = mix(a[1], b[1], f)
    const top = mix(a[2], b[2], f) + (model === 'track' ? 25 * Math.max(0, 1 - 2.3 * stride) : 0)
    const sole = (sport ? 25 : 30) + 8 * stride + 8 * (stride - 0.44) ** 2
    const y = sole + (top - sole) * (1 - 0.59 * Math.abs(u) ** 2.7)
    return [
      mix(toe, heel, stride) + u * (width + thickness),
      y + thickness,
      mix(front, back, stride),
    ]
  }
  const sole = (t, u, y, padding = 0) => {
    const [x, , z] = upper(t, u, padding)
    const stride = (z - front) / (back - front)
    return [
      x,
      mix(
        3 + 14 * (stride - 0.5) ** 2,
        (sport ? 25 : 30) + 8 * stride + 8 * (stride - 0.44) ** 2,
        y,
      ),
      z,
    ]
  }
  const exterior = sport ? shirt : cream
  for (const s of sides) {
    // A split midsole, recessed heel cushion and high quarter panel.
    for (const [tone, low, high, pad] of [
      [ink, 0, 0.24, 1.4],
      [cream, 0.24, 0.81, 1.4],
      [sport ? trim : shirt, 0.81, 1, 1.4],
    ]) {
      g.grid(tone, n, 1, (t, v) => sole(t, s, mix(low, high, v), pad))
    }
    const quarter = (t, v, pad = 0) => {
      const top = upper(t, s, pad)
      const bottom = sole(t, s, 1, pad)
      return [top[0], mix(bottom[1], top[1], v), top[2]]
    }
    g.grid(exterior, n, 1, (t, v) => quarter(t, v))
    g.cord(
      exterior,
      2.1,
      arc(n, (t) => quarter(t, 0.9, 1)),
      5,
    )
    for (const [tone, a, b] of [
      [sport ? trim : shirt, 0.48, 0.68],
      [accent, 0.28, 0.4],
    ]) {
      g.grid(tone, 8, 1, (u, v) =>
        quarter(0.25 + 0.57 * u, mix(a, b, v) + 0.24 * Math.sin(Math.PI * u) - 0.14 * u, 2.5),
      )
    }
    g.grid(shade, 3, 1, (u, v) => quarter(0.75 + 0.23 * u, 0.12 + 0.83 * v, 2))
    g.grid(accent, 3, 1, (u, v) => sole(0.66 + 0.21 * u, s, 0.34 + 0.31 * v, 4))
    g.cord(
      exterior,
      2.3,
      arc(6, (u) => upper(0.21 + 0.31 * u, s * 0.5, 1)),
    )
    for (let j = 0; j < 5; j++) {
      const t = 0.23 + 0.058 * j
      g.cord(
        sport ? cream : shirt,
        3.1,
        arc(4, (u) => upper(t + 0.057 * u, s * 0.46 * (1 - 2 * u), 4.4)),
      )
    }
  }
  g.grid(exterior, n, 10, (t, v) => upper(t, v * 2 - 1))
  g.grid(sport ? shade : trim, 5, 4, (t, v) => upper((3 + t * 4) / n, (v - 0.5) * 0.75, 1))
  g.cord(
    sport ? trim : shirt,
    3,
    arc(10, (u) => upper(0.215, u * 1.98 - 0.99, 2)),
  )
  for (const t of [0, 1]) {
    g.grid(cream, 1, 1, (u, v) => sole(t, 2 * u - 1, v, 3))
    g.grid(exterior, 3, 1, (u, v) => {
      const a = sole(t, 2 * u - 1, 1),
        b = upper(t, 2 * u - 1)
      return [a[0], mix(a[1], b[1], v), a[2]]
    })
  }
  // A padded ankle roll closes the cuff above the laces.
  const ankle = (u, v) => {
    const r = (sport ? 69 : 64) + (female ? -5 : 0) + 4 * Math.sin(v * Math.PI)
    const [x, , z] = upper(0.749, 0)
    return [
      x + r * Math.sin(u * turn),
      105 + 61 * v + 14 * Math.cos(turn * u),
      z - r * Math.cos(u * turn),
    ]
  }
  g.grid(exterior, 20, 3, ankle, true)
  // A ribbed ankle binding buries the top edge of the heel.
  g.grid(
    sport ? shade : shirt,
    20,
    1,
    (u, v) => {
      const [x, y, z] = ankle(u, 0.79 + 0.1 * v)
      return [x + Math.sin(turn * u) * 1.5, y, z - Math.cos(turn * u) * 1.5]
    },
    true,
  )
  g.grid(
    sport ? shade : shirt,
    16,
    1,
    (u, v) => {
      const [x, y, z] = ankle(u, 1)
      return [x - 32 * v * Math.sin(u * turn), y + v * 4, z + 32 * v * Math.cos(u * turn)]
    },
    true,
  )
  // An embossed metal eyelet on the tongue of each high-top.
  if (!sport) g.stud(gold, upper(0.51, 0, 3), [0, 1, -1], female ? 7 : 9, 4, 8)
}
