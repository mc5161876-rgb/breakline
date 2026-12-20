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
  ribbon = 12,
  trim = 13,
  seed = 14,
  ivory = 15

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
    original ? 0x963836 : shirt,
    original ? 0xffe29a : trim,
    0x522819,
    0xffefc6,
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
    const z = -48 - (141 - v * 9 + d) * Math.cos(a)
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
    [163, 1854, -85],
    [219, 1842, -89],
    [249, 1801, -61],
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
  g.cord(leaf, 1.7, [sign(-18, -10, 8), sign(12, -5, 8), sign(22, 1, 8)], 4)
  g.ball(ivory, sign(18, 8, 6), 4, 4, 3, 7, 4)
}

// Tapered steel blade with a rolled lip, pressed ribs and ash handle.
function spade(g) {
  const shaft = frame([68, 1192, 155], [-232, 1482, 162])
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
    const t = 1.018 + v * (0.479 - 0.21 * Math.abs(x) ** 2)
    const r = 76 + 17 * Math.sin(v * Math.PI)
    return shaft(t, x * r, 7 - 22 * x * x + 8 * Math.sin(v * Math.PI) + d)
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
      (u * 2 - 1) * (57 - 14 * Math.abs(2 * v - 1) ** 4),
      -9 - 10 * (2 * u - 1) ** 2 + d,
    )
  g.grid(bark, 8, 10, (u, v) => pack(u, v))
  for (const edge of [0, 1]) {
    g.grid(umber, 1, 10, (u, v) => pack(edge, v, -66 * u))
    g.grid(umber, 8, 1, (u, v) => pack(u, edge, -66 * v))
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
      11 + (122 + 63 * v + d) * Math.sin(a),
      1153 + 246 * v,
      191 + (80 + 17 * v + d) * Math.cos(a),
    ]
  }
  g.grid(tan, 32, 3, (u, v) => map(u, v), true)
  for (let i = 0; i < 18; i++) {
    const row = i / 18
    g.grid(
      i % 3 ? honey : tan,
      32,
      2,
      (u, v) => map(u, row + v * 0.043, 4 + 2 * Math.sin(Math.PI * v)),
      true,
    )
  }
  for (let i = 0; i < 16; i++)
    g.cord(
      bark,
      3.6,
      arc(18, (v) => map(i / 16, v, 4 + 5 * Math.cos(v * 18 * Math.PI))),
      4,
    )
  for (const v of [0, 0.11, 0.88, 0.97, 1]) {
    g.cord(
      v === 0.97 ? ribbon : tan,
      7,
      arc(32, (u) => map(u, v, 7)),
      6,
    )
  }
  g.grid(umber, 32, 1, (u, v) => point(map(u, 0.976), [11, 1392, 191], v), true)
  g.grid(tan, 32, 1, (u, v) => point(map(u, 0), [11, 1153, 191], v), true)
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
    g.ball(enamel, [10 + s * 45, 1408, 240], 43, 41, 40, 11, 6)
    plant(g, pine, [10 + s * 45, 1442, 240], [10 + s * 78, 1460, 256], 12)
    g.cord(bark, 3, [
      [10 + s * 45, 1432, 240],
      [10 + s * 40, 1455, 240],
    ])
    for (const i of [0, 1, 2]) {
      const start = [10 + s * (97 + 13 * i), 1330, 210 - i * 26]
      const top = [10 + s * (126 + 28 * i), 1463 + 34 * Math.sin(i * 4 + s), 232 - i * 42]
      const root = frame(start, top)
      band(g, root, carrot, 0.14, 0.94, 11, 26, 11)
      g.ball(carrot, top, 26, 28, 26, 10, 6)
      for (const side of [-1, 0, 1]) {
        const end = [
          top[0] + s * (32 + 48 * Math.cos(i) + side * 19),
          top[1] + 71 + 30 * Math.cos(i * side),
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
