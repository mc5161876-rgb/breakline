import * as T from './three.js'
import { pieces, piping } from './costume.js'
import { arc, band, frame, mix, sides, turn } from './street-tailor.js'
import { tones } from './wardrobe.js'

// Both rangers carry the same three-leaf pin and split swallowtail flights.
// Fit the new mantle and ears to the bearded ranger. The archer's braid,
// ears, layered shoulder plates and leather case are part of her base mesh.
const dark = 0,
  cloak = 1,
  fold = 2,
  lining = 3,
  braid = 4,
  amber = 5,
  ivory = 6,
  leather = 7
const gold = 8,
  glint = 9,
  jade = 11,
  feather = 12,
  flesh = 17,
  inside = 18,
  ridge = 19

function colors({ shirt, trim }, kit) {
  const skin = new T.Color(tones[kit.skin] ?? 0xe8a078)
  const cloth = new T.Color(shirt)
  return [
    0x221911,
    cloth.clone().multiplyScalar(0.64),
    cloth.clone().multiplyScalar(0.28),
    0x793221,
    trim,
    0xc98231,
    0xffefd1,
    0x54311d,
    0xf4be59,
    0xffeeb7,
    0,
    0x0b8770,
    shirt,
    0,
    0,
    0,
    0,
    skin,
    skin.clone().multiplyScalar(0.53).lerp(new T.Color(0xaf3025), 0.13),
    skin.clone().multiplyScalar(1.19),
  ]
}

// Cartilage folds around a recessed bowl. The outer point sweeps both up
// and back along the hairline. Skin color follows the active complexion.
function ears(g) {
  const edge = [
    [-1, -24],
    [6, -34],
    [16, -37],
    [27, -32],
    [37, -22],
    [46, -9],
    [61, 6],
    [82, 22],
    [104, 40],
    [119, 53],
    [96, 52],
    [75, 49],
    [56, 43],
    [41, 36],
    [27, 29],
    [11, 22],
    [-1, 12],
  ]
  for (const s of sides) {
    const p = (x, y, d = 0) => [
      11 + s * (68 + x * 0.94),
      1655 + y,
      -102 + 11 * s + 0.46 * x + 0.11 * y + d,
    ]
    const rings = (tone, profile) =>
      g.grid(
        tone,
        edge.length,
        profile.length - 1,
        (_u, _v, i, j) => {
          const [scale, d] = profile[j]
          const [a, b] = edge[i]
          return p(mix(28, a, scale), mix(-3, b, scale), d * Math.max(0.04, 1 - a / 123))
        },
        true,
      )
    rings(flesh, [
      [0, 31],
      [0.62, 24],
      [0.935, 8],
      [1, 1],
      [0.966, -6],
      [0.882, -10],
      [0.794, -5],
    ])
    rings(inside, [
      [0.794, -5],
      [0.55, 4],
      [0.28, 6],
      [0, 4],
    ])
    piping(
      g,
      ridge,
      3.2,
      [
        [35, -22],
        [43, -9],
        [61, 8],
        [86, 29],
        [112, 49],
      ].map(([x, y]) => p(x, y, -3)),
      10,
    )
    piping(
      g,
      flesh,
      4,
      [
        [17, -22],
        [31, -13],
        [37, 3],
        [50, 15],
        [76, 32],
      ].map(([x, y]) => p(x, y, -7)),
      10,
    )
    piping(
      g,
      flesh,
      3,
      [
        [37, 1],
        [32, 10],
        [21, 16],
      ].map(([x, y]) => p(x, y, -7)),
      6,
    )
    for (const x of [53, 63]) {
      const top = x === 53 ? 42 : 46,
        low = x === 53 ? -3 : 6
      g.cord(
        gold,
        2.15,
        arc(16, (u) => {
          const a = turn * u
          return p(
            x + 3 * Math.cos(a),
            (top + low) / 2 + ((top - low) / 2 + 1) * Math.cos(a),
            2 + 8 * Math.sin(a),
          )
        }),
      )
    }
    g.ball(gold, p(25, -23, -6), 7, 7, 6, 10, 5)
    g.ball(jade, p(25, -23, -10), 4.3, 4.3, 4.3, 8, 4)
  }
}

function brooch(g, origin, size, angle) {
  const [ox, oy, oz] = origin
  const face = (x, y, d) => [ox + size * x, oy + size * y, oz + size * (angle * x - d)]
  g.stud(leather, face(0, 25, -34), [0, 0, -1], 23 * size, 36 * size)
  for (const [h, w, a] of [
    [58, 15, -0.72],
    [62, 16, 0.68],
    [84, 22, 0.05],
  ]) {
    const map = (x, y, d = 0) =>
      face(
        x * Math.cos(a) + y * Math.sin(a),
        y * Math.cos(a) - x * Math.sin(a),
        d + (a === 0.05 ? 10 : 0),
      )
    const edge = [
      [0, 0],
      [-0.78, 0.28],
      [-1, 0.52],
      [-0.84, 0.69],
      [-0.42, 0.8],
      [0, 1],
      [0.49, 0.77],
      [0.84, 0.68],
      [1, 0.52],
      [0.82, 0.28],
    ]
    for (const [tone, scale, d] of [
      [dark, 1.1, 0],
      [gold, 1, 2],
      [cloak, 0.74, 4],
    ]) {
      g.polygon(tone, edge, (x, y) => map(x * w * scale, (y - 0.5) * h * scale + h * 0.5, d))
    }
    g.cord(glint, 1.5 * size, [map(0, 1, 6), map(0, h * 0.94, 6)], 5)
    for (const s of sides)
      for (const n of [0.27, 0.47])
        g.cord(gold, 1.5 * size, [map(0, n * h, 6), map(s * w * 0.66, (n + 0.15) * h, 6)], 4)
  }
  for (const [tone, r, d] of [
    [dark, 23, 0],
    [gold, 20, 6],
    [glint, 15, 10],
    [jade, 12, 15],
  ]) {
    g.ball(tone, face(0, 0, d), r * size, r * size, r * 0.6 * size, 12, 6)
  }
}

// A raised fold at the collar rolls down the wearer's right shoulder. The
// same surface carries the cord, colored border and gold sprig embroidery.
function mantle(g) {
  const guides = [
    [
      [92, 1358, -190],
      [182, 1350, -169],
    ],
    [
      [87, 1442, -182],
      [230, 1396, -161],
    ],
    [
      [106, 1522, -132],
      [252, 1443, -102],
    ],
    [
      [104, 1554, -35],
      [258, 1481, 8],
    ],
    [
      [95, 1547, 75],
      [258, 1467, 103],
    ],
    [
      [72, 1502, 144],
      [257, 1394, 166],
    ],
    [
      [44, 1415, 171],
      [249, 1329, 194],
    ],
    [
      [35, 1322, 172],
      [228, 1222, 218],
    ],
    [
      [46, 1235, 178],
      [213, 1179, 221],
    ],
  ]
  const curve = (side) => new T.CatmullRomCurve3(guides.map((row) => new T.Vector3(...row[side])))
  const near = curve(0),
    far = curve(1)
  const place = (u, v, d = 0) => {
    const [x, y, z] = near.getPoint(v).lerp(far.getPoint(v), u).toArray()
    const angle = Math.PI * Math.min(v / 0.6, 1)
    const ripple = Math.sin(16 * u + 1.4 * v) + 0.37 * Math.sin(24 * u - 3 * v)
    const rise = (4 + v * 9) * ripple + d + 10 * Math.sin(Math.PI * u)
    const drape = v ** 4 * (59 * Math.sin(Math.PI * u) - 9 * Math.cos(5 * turn * u))
    return [x + 0.29 * rise, y + Math.sin(angle) * rise - drape, z - Math.cos(angle) * rise]
  }
  g.grid(cloak, 36, 25, (u, v) => place(u, v))
  for (const [a, b] of [
    [0, 0.078],
    [0.916, 1],
  ]) {
    g.grid(fold, 4, 25, (u, v) => place(mix(a, b, u), v, 1.5))
    for (const t of [a, b])
      g.cord(
        gold,
        1.8,
        arc(30, (v) => place(t, v, 3)),
        5,
      )
    const middle = (a + b) * 0.5
    g.cord(
      braid,
      2.2,
      arc(30, (v) => place(middle + 0.018 * Math.sin(65 * v), v, 3)),
      4,
    )
  }
  g.grid(lining, 36, 3, (u, v) => place(u, 0.935 + v * 0.065, 2.7))
  for (const v of [0.932, 0.993])
    g.cord(
      gold,
      2.5,
      arc(36, (u) => place(u, v, 4)),
      5,
    )
  const stem = (t) => place(0.48 - 0.13 * t, 0.65 + t * 0.26, 4)
  g.cord(braid, 2.2, arc(20, stem), 5)
  for (let i = 0; i < 4; i++) {
    for (const s of sides) {
      const t = 0.68 + i * 0.059
      const u = 0.463 - i * 0.03
      const length = 0.19 + 0.04 * i
      const leaf = (a, b, d) =>
        place(u + s * a * length, t - 0.038 * a * a + 0.015 * b * Math.sin(Math.PI * a) ** 0.74, d)
      g.grid(braid, 10, 3, (a, b) => leaf(a, b * 2 - 1, 4.3))
      g.cord(
        fold,
        1.3,
        arc(7, (a) => leaf(a * 0.77, 0, 6)),
        4,
      )
    }
  }
  brooch(g, [148, 1370, -187], 1, 0.15)
}

function arrows(g, base, angle, width) {
  for (let i = 0; i < 5; i++) {
    const x = i - 2
    const root = [
      base[0] + x * width * 0.32,
      base[1] - 37,
      base[2] + (i % 2 ? 1 : -1) * width * 0.23,
    ]
    const tip = [
      base[0] + angle + x * width * 0.8,
      base[1] + [115, 166, 136, 185, 153][i],
      base[2] + 35 * Math.cos(i + 1) + 55,
    ]
    const shaft = frame(root, tip)
    band(g, shaft, leather, 0, 1, 3.1, 3.1, 7)
    band(g, shaft, amber, 0.86, 0.97, 3.8, 3.8, 7)
    band(g, shaft, ivory, 0.94, 1, 4.2, 4.2, 7)
    for (const s of sides) {
      const featherMap = (a, b) => shaft(a, b * s, (s * 4.4 * b) / 15)
      const vanes = [
        [0.51, 2],
        [0.61, 9],
        [0.83, 14],
        [0.925, 10],
        [0.865, 2],
      ]
      g.polygon(i % 2 ? ivory : feather, vanes, featherMap)
      for (const a of [0.6, 0.675, 0.75])
        g.polygon(
          i % 2 ? braid : glint,
          [
            [a, 2],
            [a + 0.045, 10],
            [a + 0.066, 10],
            [a + 0.02, 2],
          ],
          featherMap,
        )
    }
  }
}

// Nested shoulder plates fasten to the collar, clear of the elbow hinge.
function shoulder(g) {
  for (let i = 0; i < 3; i++) {
    const shell = (u, v, d = 0) => {
      const a = mix(-1.93, 1.85, u)
      const rear = Math.max(0, (u - 0.44) * 2)
      const start =
        -0.54 +
        i * 0.49 +
        0.25 * (2 * u - 1) ** 2 -
        0.1 * Math.cos(6 * Math.PI * u) +
        (i === 0 ? 0.36 : 0) * rear
      const b = mix(start, i === 2 ? 1.571 : i * 0.49 + 0.39, v)
      const radius = i * 6 + d
      return [
        -168 - (110 + radius) * Math.cos(a) * Math.cos(b),
        1399 + (118 + radius) * Math.sin(b),
        -102 + (145 + radius + 13 * rear) * Math.sin(a) * Math.cos(b),
      ]
    }
    g.grid(i === 1 ? cloak : fold, 28, 7, (u, v) => shell(u, v))
    g.grid(leather, 28, 1, (u, v) => shell(u, 0, -24 * v))
    for (const edge of [0, 1]) {
      g.grid(leather, 1, 7, (u, v) => shell(edge, v, -43 * u))
      g.cord(
        gold,
        2,
        arc(9, (t) => shell(edge, t, 1)),
        4,
      )
    }
    for (const [k, tone] of [
      [0, gold],
      [0.106, braid],
    ])
      g.cord(
        tone,
        k ? 1.6 : 3.5,
        arc(28, (u) => shell(u, k, 2)),
        5,
      )
    for (let j = 0; j < 5; j++) g.ball(gold, shell((j + 0.5) / 5, 0.22, 2), 4.5, 5, 5, 6, 4)
  }
}

function clasp(g) {
  const hub = [-119, 1374, -239]
  g.stud(leather, [-119, 1374, -206], [0, 0, -1], 23, 34)
  g.stud(gold, hub, [0, 0, -1], 20, 8)
  g.stud(fold, [-119, 1374, -247], [0, 0, -1], 15, 4)
  g.ball(jade, [-119, 1374, -250], 10, 10, 6)
  for (const tier of [0, 1]) {
    const trail = arc(22, (t) => {
      const s = Math.sin(t * Math.PI)
      return [
        mix(-119, 148, t),
        1370 - s * (49 - 19 * tier),
        mix(-246, -201, t) - s * (14 - 4 * tier),
      ]
    })
    g.cord(tier ? braid : gold, tier ? 2.6 : 3.5, trail)
    if (!tier) for (let i = 2; i <= 20; i += 2) g.ball(glint, trail[i], 5, 5, 5, 7, 4)
  }
}

function quiver(g) {
  const bottom = [-13, 1133, 139],
    mouth = [-185, 1516, 122]
  const shaft = frame(bottom, mouth)
  const ring = (a, t, r) => shaft(t, r * Math.cos(a), r * Math.sin(a))
  band(g, shaft, leather, 0, 1, 35, 49, 22)
  band(g, shaft, fold, 0.14, 0.86, 39, 50, 22)
  band(g, shaft, dark, 0.981, 0.982, 49, 0)
  for (const [at, r] of [
    [0, 38],
    [0.121, 42],
    [0.836, 51],
    [0.95, 53],
  ]) {
    band(g, shaft, amber, at, at + 0.044, r, r + 1, 20)
    for (const h of [at, at + 0.044])
      g.cord(
        gold,
        2.3,
        arc(18, (u) => ring(turn * u, h, r + 1)),
        4,
      )
  }
  for (let i = 0; i < 8; i++) {
    const a = (turn * i) / 8
    g.cord(
      braid,
      1.7,
      arc(15, (u) => ring(a + 0.36 * Math.sin(Math.PI * u), 0.18 + u * 0.66, 41 + 10 * u)),
      4,
    )
  }
  arrows(g, mouth, -85, 49)
  // Brass sling anchors cross behind the shoulder and connect to the case.
  for (const h of [0.17, 0.77]) {
    const root = ring(1, h, 42)
    piping(
      g,
      leather,
      14,
      [root, [root[0] + 25, root[1] + 18, 107], [root[0] + 19, root[1] + 12, 32]],
      7,
    )
  }
}

function equip(part, bones, female) {
  const g = part()
  if (female) {
    arrows(g, [-181, 1571, 42], -48, 28)
    brooch(g, [-114, 1390, -149], 0.67, -0.23)
    return
  }
  ears(g)
  mantle(g)
  quiver(g)
  shoulder(g)
  clasp(g)
}

export function elfGear(body, kit) {
  return pieces(body, kit, equip, colors, kit.sex === 'Male' ? kit.skin : '')
}
