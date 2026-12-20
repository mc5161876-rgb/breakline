import { arc, frame, mix, turn, band, point, sides } from './street-tailor.js'
import { piping, tab } from './costume.js'

// Hat pin, enamel bib patch and field tools. All coordinates are millimetres
// in bind space. The shovel and carrier sit above the resting wrists.
const umber = 0,
  bark = 1,
  tan = 2,
  honey = 3,
  straw = 4,
  pine = 5,
  leaf = 6,
  carrot = 7
const steel = 8,
  brass = 9,
  enamel = 11,
  ribbon = 17,
  trim = 18,
  seed = 19,
  ivory = trim

export function farmTones({ shirt, trim }, kit) {
  const original = kit.suit === 'Standard'
  return [
    0x382113,
    0x63391f,
    0x986039,
    0xd28b39,
    0xffd963,
    0x204629,
    0x61913b,
    0xf67a12,
    0xbcc5c3,
    0xf5b34c,
    0,
    0xd73626,
    ...Array(5).fill(0), // Reserve the strand and indicator slots.
    original ? 0x85362c : shirt,
    original ? 0xffe7ab : trim,
    0x522819,
  ]
}

// Raised centre veins keep the leaves readable from either side.
function plant(g, tone, start, end, width, arch = 8) {
  const root = frame(start, end)
  g.grid(tone, 4, 6, (u, v) => {
    const r = Math.sin(Math.PI * v) ** 0.72
    return root(v, (u * 2 - 1) * width * r, (arch + Math.abs(u - 0.5) * width * 0.64) * r)
  })
  g.cord(
    pine,
    1.4,
    arc(5, (v) => root(v * 0.9, 0, arch * Math.sin(Math.PI * v * 0.9) ** 0.72)),
    4,
  )
}

function sunflower(g) {
  const face = (x, y, d = 0) => [108 + x * 0.71 + d * 0.7, 1761 + y, -104 + x * 0.7 - d * 0.71]
  g.stud(pine, face(0, 0, -30), [0.7, 0, -0.71], 18, 34)
  for (const [layer, petals] of [14, 11].entries()) {
    for (let i = 0; i < petals; i++) {
      const a = (turn * i) / petals + layer * 0.17,
        sin = Math.sin(a),
        cos = Math.cos(a)
      g.grid(layer ? straw : carrot, 4, 5, (u, v) => {
        const reach = 12 + (45 - 8 * layer + 4 * Math.sin(i * 3)) * v
        const w = (u * 2 - 1) * (14 - 2 * layer) * Math.sin(v * Math.PI) ** 0.84
        const d = layer * 6 + Math.abs(w) * 0.32 + v * (4 + 7 * Math.cos(i * 2))
        return face(cos * reach - sin * w, sin * reach + cos * w, d)
      })
    }
  }
  g.ball(seed, face(0, 0, 7), 18, 19, 18, 14, 7)
  for (let i = 0; i < 31; i++) {
    const a = i * 2.4,
      r = 2.95 * Math.sqrt(i)
    g.ball(
      i % 2 ? honey : bark,
      face(Math.cos(a) * r, Math.sin(a) * r, 26 - r * r * 0.032),
      2.8,
      2.8,
      2.8,
      5,
      3,
    )
  }
  plant(g, leaf, face(0, 0, -8), face(73, -19, 0), 16, -5)
}

// Two straw braids and a fan of golden ears held by the side of the hat.
function hat(g) {
  const brim = (a, v, d = 0) => {
    const z = -48 - (143 - v * 9 + d) * Math.cos(a)
    return [35 + (127 - 6 * v + d) * Math.sin(a), 1697 + 48 * v - 0.35 * (z + 60), z]
  }
  g.grid(ribbon, 42, 3, (u, v) => brim(u * turn, v), true)
  for (const v of [0, 1])
    g.cord(
      trim,
      3,
      arc(42, (u) => brim(u * turn, v, 1)),
      5,
    )
  for (let i = 0; i < 34; i++) {
    const a = (i * turn) / 34
    g.cord(straw, 1.6, [brim(a, 0.22, 1), brim(a + 0.077, 0.22, 1)], 4)
  }
  const anchor = brim(1.23, 0.26)
  for (const [i, end] of [
    [160, 1815, -85],
    [200, 1806, -89],
    [226, 1784, -61],
  ].entries()) {
    const blade = frame(anchor, end)
    g.cord(honey, 2.8, [anchor, end])
    for (let j = 0; j < 12; j++) {
      const branch = j % 2 ? 1 : -1
      const v = 0.37 + j * 0.046
      const a = blade(v, branch * 2, 0)
      const b = blade(v + 0.17, branch * 11, 2)
      const strand = frame(a, b)
      g.grid(
        (i + j) % 3 ? straw : honey,
        6,
        4,
        (u, t) => {
          const r = 5 * Math.sin(t * Math.PI)
          return strand(t, Math.cos(turn * u) * r, Math.sin(turn * u) * r)
        },
        true,
      )
      if (j > 7) g.cord(straw, 1, [b, blade(v + 0.35, branch * 15, 3)], 4)
    }
  }
  g.ball(brass, anchor, 9, 9, 9)
}

function patch(g, female) {
  const sign = (u, v, d = 0) =>
    female
      ? [8 + u, 1226 + v, -169 + u * 0.077 - v * 0.182 - d]
      : [14 + u, 1167 + v, -172 + u * 0.05 - v * 0.19 - d]
  tab(g, bark, sign, 0, 0, 69, 46, -3, 10)
  tab(g, ivory, sign, 0, 0, 62, 39, 0.5, 8)
  const set = (tone, path, d) => g.polygon(tone, path, (a, b) => sign(a, b, d))
  set(
    honey,
    [
      [-26, 7],
      [-22, 13],
      [20, 13],
      [26, 8],
      [26, -6],
      [-26, -6],
    ],
    5,
  )
  set(
    enamel,
    [
      [-15, -7],
      [-15, 4],
      [-3, 14],
      [10, 4],
      [10, -7],
    ],
    6.4,
  )
  set(
    umber,
    [
      [-8, -6],
      [-8, 3],
      [1, 3],
      [1, -6],
    ],
    7,
  )
  set(
    pine,
    [
      [-26, -2],
      [-4, -4],
      [20, 3],
      [26, 6],
      [26, -9],
      [18, -14],
      [-21, -14],
      [-26, -9],
    ],
    7.8,
  )
  // Fine saddle stitching around the curved bib patch.
  for (let i = 0; i < 24; i++) {
    const stitch = (t) => {
      const x = Math.cos(t),
        y = Math.sin(t)
      return sign(
        32 * Math.sign(x) * Math.abs(x) ** 0.57,
        20 * Math.sign(y) * Math.abs(y) ** 0.57,
        3,
      )
    }
    g.cord(honey, 1.05, [stitch((turn * i) / 24), stitch((turn * (i + 0.62)) / 24)], 4)
  }
  g.cord(leaf, 1.7, [sign(-18, -10, 8), sign(12, -5, 8), sign(22, 1, 8)], 4)
  g.ball(ivory, sign(18, 8, 6), 4, 4, 3, 7, 4)
}

// Tapered steel blade with a rolled lip, pressed ribs and ash handle.
function spade(g) {
  const shaft = frame([68, 1192, 149], [-192, 1462, 99])
  band(g, shaft, tan, 0.015, 1.04, 14, 14, 14)
  for (const a of [0, 0.97]) {
    band(g, shaft, steel, a, a + 0.11, 17, 19)
    g.stud(brass, shaft(a + 0.055, 0, 15), [0, 0, 1], 4, 5, 8)
  }
  const handle = (t, u = 0, d = 0) => shaft(t, u, d)
  for (const s of sides)
    piping(
      g,
      bark,
      11,
      [handle(0.06), handle(-0.017, s * 18), handle(-0.09, s * 46), handle(-0.17, s * 48)],
      7,
    )
  g.cord(honey, 16, [handle(-0.17, -55), handle(-0.17, 55)], 10)
  for (const s of sides) g.cord(steel, 17, [handle(-0.17, s * 40), handle(-0.17, s * 55)], 10)
  const blade = (u, v, d = 0) => {
    const x = u * 2 - 1
    const t = 1.018 + v * (0.423 - 0.18 * Math.abs(x) ** 2)
    const r = 58 + 20 * Math.sin(v * Math.PI) - v * 6
    return shaft(t, x * r, 7 - 27 * x * x + 8 * Math.sin(v * Math.PI) + d)
  }
  g.grid(steel, 24, 12, (u, v) => blade(u, v))
  g.cord(
    umber,
    3,
    arc(24, (u) => blade(u, 1, 0)),
    5,
  )
  g.cord(
    steel,
    5,
    arc(24, (u) => blade(u, 0, 0)),
    6,
  )
  for (const u of [0.24, 0.5, 0.76])
    g.cord(
      steel,
      u === 0.5 ? 7 : 3.6,
      arc(10, (t) => blade(u, t * 0.67, 1)),
      6,
    )
  // A leather carrier holds the shaft close against the overall straps.
  const pack = (u, v, d = 0) =>
    shaft(
      0.105 + v * 0.568,
      (u * 2 - 1) * (49 - 10 * Math.abs(2 * v - 1) ** 4),
      -9 - 10 * (2 * u - 1) ** 2 + d,
    )
  g.grid(bark, 8, 10, (u, v) => pack(u, v))
  g.grid(umber, 8, 10, (u, v) => pack(u, v, -32))
  for (const edge of [0, 1]) {
    g.grid(umber, 1, 10, (u, v) => pack(edge, v, -32 * u))
    g.grid(umber, 8, 1, (u, v) => pack(u, edge, -32 * v))
    g.cord(
      tan,
      3,
      arc(12, (v) => pack(edge, v)),
      5,
    )
    g.cord(
      tan,
      3,
      arc(8, (u) => pack(u, edge)),
      5,
    )
  }
  for (const t of [0.165, 0.602]) {
    band(g, shaft, bark, t - 0.039, t + 0.046, 18)
    band(g, shaft, brass, t - 0.036, t - 0.028, 19)
    for (const s of sides) {
      g.grid(tan, 6, 1, (u, v) => shaft(t + 0.067 * (v - 0.5), u * 41 * s, 18 - 30 * u ** 1.6))
      g.ball(brass, shaft(t, 36 * s, -4), 6, 5, 6, 7, 4)
    }
  }
}

function basket(g) {
  // A pack with a shallow curved back. Opposite sides of every rib pass
  // over and under each successive row of wicker.
  const map = (u, v, d = 0) => {
    const a = u * turn
    return [
      11 + (91 + 67 * v + 23 * Math.sin(Math.PI * v) + d) * Math.sin(a),
      1153 + 246 * v + 7 * Math.sin(a * 2) * v,
      162 + (56 + 34 * v + 15 * Math.sin(Math.PI * v) + d) * Math.cos(a),
    ]
  }
  g.grid(tan, 32, 10, (u, v) => map(u, v), true)
  for (let i = 0; i < 15; i++) {
    const row = i / 15
    g.grid(
      i % 3 ? honey : tan,
      32,
      2,
      (u, v) =>
        map(
          u,
          row + v * 0.057,
          4 + 2 * Math.sin(Math.PI * v) + 2 * Math.cos(turn * 8 * u + Math.PI * i),
        ),
      true,
    )
  }
  for (let i = 0; i < 16; i++)
    g.cord(
      bark,
      3.6,
      arc(30, (v) => map(i / 16, v, 4 - 5 * Math.sin(v * 15 * Math.PI + i * Math.PI))),
      4,
    )
  // Twist the willow rim in pairs. The two canes wind alternately
  // behind each upright, over the canvas that caps the open weave.
  for (const s of sides) {
    g.cord(
      s > 0 ? straw : honey,
      3.9,
      arc(128, (u) => {
        const beat = turn * 16 * u
        return map(u, 0.996 + 0.018 * s * Math.sin(beat), 16 + s * 4 * Math.cos(beat))
      }),
      5,
    )
  }
  // Wrapped canvas binding and a fine contrast edge below the rim.
  g.grid(ribbon, 32, 3, (u, v) => map(u, 0.846 + 0.11 * v, 14), true)
  for (const v of [0, 0.11, 0.85, 0.96, 1]) {
    g.cord(
      v === 0.85 || v === 0.96 ? trim : tan,
      v === 0.85 || v === 0.96 ? 4 : 7,
      arc(32, (u) => map(u, v, 13)),
      6,
    )
  }
  g.grid(umber, 32, 1, (u, v) => point(map(u, 0.976), [11, 1392, 170], v), true)
  g.grid(tan, 32, 1, (u, v) => point(map(u, 0), [11, 1153, 170], v), true)
  for (const s of sides) {
    g.cord(
      bark,
      12,
      [
        [s * 72, 1196, 70],
        [s * 95, 1275, 128],
        [s * 122, 1389, 145],
        [s * 85, 1434, 43],
      ],
      8,
    )
    // Ripened produce at the lip of the basket.
    g.ball(enamel, [10 + s * 41, 1405, 209], 43, 41, 40, 11, 6)
    plant(g, pine, [10 + s * 41, 1439, 209], [10 + s * 72, 1457, 224], 12)
    g.cord(bark, 3, [
      [10 + s * 41, 1429, 209],
      [10 + s * 38, 1452, 209],
    ])
    for (const i of s > 0 ? [0, 1] : [0]) {
      const start = [10 + s * (86 + 9 * i), 1330, 193 - i * 38]
      const top = [10 + s * (110 + 29 * i), 1451 + 29 * Math.sin(i * 4 + s), 203 - i * 51]
      const root = frame(start, top)
      band(g, root, carrot, 0.14, 0.94, 11, 26, 11)
      g.ball(carrot, top, 26, 28, 26, 10, 6)
      for (const side of [-1, 0, 1]) {
        const end = [
          top[0] + s * (25 + 28 * Math.cos(i) + side * 16),
          top[1] + 56 + 23 * Math.cos(i * side),
          top[2] + 30 * side,
        ]
        plant(g, side ? pine : leaf, top, end, 15, 10)
      }
    }
  }
}

export function farmDetails(part, bones, female) {
  const torso = part()
  patch(torso, female)
  if (female) {
    sunflower(torso)
    basket(torso)
  } else {
    hat(torso)
    spade(torso)
  }
}
