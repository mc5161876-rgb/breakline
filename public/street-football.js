import { kicks } from './street-kicks.js'
import {
  accent,
  arc,
  band,
  cream,
  cut,
  enamel,
  frame,
  hem,
  ink,
  lacquer,
  mix,
  pants,
  point,
  shade,
  shirt,
  sides,
  silver,
  trim,
  turn,
} from './street-tailor.js'

// Slab numbers with mitred corners. Sample the long strokes too so they
// stay flush over a round shell or the chest's change of slope.
const type = {
  2: [
    [
      [0, 42],
      [0, 56],
      [12, 69],
      [52, 69],
      [64, 56],
      [64, 16],
      [0, -37],
      [0, -69],
      [64, -69],
      [64, -48],
    ],
  ],
  4: [
    [
      [49, -80],
      [49, 69],
      [37, 69],
      [-2, -13],
      [-2, -23],
      [73, -23],
    ],
  ],
  7: [
    [
      [0, 48],
      [0, 69],
      [64, 69],
      [64, 51],
      [19, -78],
    ],
  ],
  8: [
    [
      [18, 0],
      [0, 12],
      [0, 57],
      [12, 69],
      [52, 69],
      [64, 57],
      [64, 12],
      [46, 0],
      [64, -12],
      [64, -57],
      [52, -69],
      [12, -69],
      [0, -57],
      [0, -12],
      [18, 0],
      [51, 0],
    ],
  ],
}
function number(g, project, away, h, size, border = false) {
  const levels = border
    ? [
        [ink, 16, 2],
        [accent, 14, 3.6],
        [trim, 10, 5],
      ]
    : [[lacquer, 11, 1.9]]
  const pair = away ? [8, 7] : [2, 4]
  for (const [tone, weight, depth] of levels) {
    pair.forEach((digit, index) => {
      for (const path of type[digit]) {
        const offsets = path.map(([x, y], i) => {
          const a = path[Math.max(0, i - 1)],
            b = path[Math.min(i + 1, path.length - 1)]
          const prev = Math.atan2(y - a[1], x - a[0]),
            next = Math.atan2(b[1] - y, b[0] - x)
          const angle = i === 0 ? next : i === path.length - 1 ? prev : (prev + next) / 2
          const radius = weight / Math.cos(i === 0 ? 0 : angle - prev)
          return [Math.sin(angle) * radius, -Math.cos(angle) * radius]
        })
        for (let i = 1; i < path.length; i++) {
          const [x, y] = path[i - 1],
            [xx, yy] = path[i]
          const steps = Math.max(1, Math.ceil((Math.hypot(x - xx, y - yy) * size) / 19))
          g.grid(tone, 1, steps, (u, v) => {
            const [du, dv] = point(offsets[i - 1], offsets[i], v)
            return project(
              (index * 104 - 84 + mix(x, xx, v) + (2 * u - 1) * du) * size,
              h + size * (mix(y, yy, v) + (2 * u - 1) * dv),
              depth,
            )
          })
        }
      }
    })
  }
}

// TIDE's wraparound crest. Broken wake at the back of the ear guard, with
// the player number high on the crown, visible from either sideline.
function helmet(g, center, away, female) {
  const dome = female ? 176 : 145
  const [cx, cy, cz] = center
  const p = (x, y, z) => [cx + x, cy + y, cz + z]
  const edge = (t) => {
    if (female && Math.cos(t) < 0)
      return -79 - 32 * Math.sin(t) ** 2 + 131 * Math.max(0, 1 - (Math.sin(t) / 0.74) ** 2) ** 0.72
    const opening = Math.max(0, Math.min(1, (Math.cos(t) - 0.44) / 0.32))
    return -79 - 32 * Math.sin(t) ** 2 + opening * opening * (3 - 2 * opening) * 137
  }
  function shell(t, y, d = 0) {
    const dy = (y - 19) / (y > 19 ? dome : 240)
    const r = Math.sqrt(Math.max(0, 1 - dy * dy))
    return p(
      (119 * r + d) * Math.sin(t),
      y,
      -((141 + (female ? 23 : 0) * Math.max(0, -Math.cos(t))) * r + d) * Math.cos(t),
    )
  }
  g.grid(
    enamel,
    44,
    12,
    (u, v) => {
      const t = u * turn
      return shell(t, mix(edge(t), 19 + dome, Math.sin((v * Math.PI) / 2)))
    },
    true,
  )
  g.grid(ink, 44, 1, (u, v) => shell(u * turn, edge(u * turn) - v, -18 * v), true)
  g.cord(
    ink,
    4.5,
    arc(44, (u) => shell(u * turn, edge(u * turn))),
  )
  // Follow the full meridian, brow to nape, without tapering at the top.
  for (const [tone, a, b] of [
    [lacquer, -11, 11],
    [accent, -20, -15],
    [accent, 15, 20],
  ]) {
    g.grid(tone, 2, 24, (u, v) => {
      const t = mix(-Math.acos(39 / dome), female ? 1.382 : 1.982, v),
        x = mix(a, b, u)
      const r = Math.sqrt(1 - (x / 119) ** 2)
      return p(
        x,
        19 + (Math.cos(t) > 0 ? dome + 2 : 242) * r * Math.cos(t),
        (143 + (female && Math.sin(t) > 0 ? 23 : 0)) * r * Math.sin(t),
      )
    })
  }
  // Crown tape starts at the open brow. Split at the equator on the rear.
  for (const side of sides) {
    const patch = (u, y, d) => shell(side * 1.75 - u / 132, y, d)
    number(g, patch, away, 24, 0.42)
    for (const dy of [0, -10]) {
      g.grid(dy ? lacquer : accent, 12, 1, (u, v) =>
        patch(69 - 150 * u, dy - 42 + 8 * v + 13 * Math.sin(Math.PI * u * 1.4) + 18 * u, 2.8),
      )
    }
    for (const t of [1.17, 1.55, 1.96]) {
      g.grid(ink, 4, 2, (u, v) => shell(side * (t + u * 0.25), 74 + 10 * v + u * 13, 2))
    }
    const ear = p(side * 104, -57, -2)
    g.stud(hem, ear, [side, 0, 0], 23, 12)
    g.stud(ink, p(side * 115, -57, -2), [side, 0, 0], 16, 3)
    g.stud(lacquer, p(side * 117, -57, -2), [side, 0, 0], 11, 4)
    for (const dy of [-1, 1]) g.stud(ink, p(side * 120, -57 + dy * 4, -2), [side, 0, 0], 3, 2, 8)
    // Two independent webbing straps to the padded chin cup.
    for (const [y, z] of [
      [-22, -67],
      [-89, 12],
    ]) {
      g.grid(cream, 1, 6, (u, v) =>
        p(side * (112 - 73 * v * v), mix(y, -112, v) + 13 * (u - 0.5), mix(z, -124, v)),
      )
      g.stud(silver, p(side * 96, y, z), [side, 0, 0], 7, 20, 10)
    }
  }
  g.grid(lacquer, 8, 1, (u, v) => shell((u - 0.5) * 0.7, 58 + 17 * v, 3.5))
  for (const x of [-1, 1]) g.stud(silver, p(x * 29, 66, -124), [0, 0, -1], 4, 10, 8)

  // Spring steel face mask with an uninterrupted eye opening. Each return
  // is bolted into an ear guard, the two outside uprights brace the mouth.
  const rails = [
    [
      [116, -16, -60],
      [113, -28, -105],
      [83, -33, -148],
      [43, -31, -170],
      [0, -31, -175],
    ],
    [
      [110, -78, -36],
      [113, -82, -94],
      [91, -79, -146],
      [47, -76, -170],
      [0, -76, -176],
    ],
    [
      [104, -91, -41],
      [102, -112, -91],
      [76, -122, -135],
      [37, -124, -155],
      [0, -124, -161],
    ],
  ]
  if (female) for (const q of rails[0]) q[1] -= 18
  for (const row of rails) {
    const path = row.concat(
      row
        .slice(0, -1)
        .reverse()
        .map(([x, y, z]) => [-x, y, z]),
    )
    g.cord(
      hem,
      5.6,
      path.map((q) => p(...q)),
      7,
    )
  }
  for (const s of sides) {
    for (const j of [1, 3])
      g.cord(
        hem,
        5.5,
        rails.map((row) => {
          const [x, y, z] = row[j]
          return p(s * x, y, z)
        }),
      )
    g.cord(hem, 5, [p(s * 115, -22, -76), p(s * 94, 5, -110), p(s * 69, 58, -114)])
    g.stud(silver, p(s * 107, -23, -71), [s, 0, 0], 8, 13)
  }
  g.ball(cream, p(0, -111, -102), 49, 26, 33, 16)
  g.ball(ink, p(0, -117, -133), 23, 5, 4, 10, 4)
}

function pads(g, female, away) {
  const w = female ? -18 : 0
  const jersey = cut([
    [893, 0, -17, 207, 151, 0],
    [932, 0, -17, 218, 171, 0],
    [954, 0, -17, 223, 174, 0],
    [970, 0, -17, 220, 171, 0],
    [991, 2, -19, 225 + w * 0.35, 175, 0.015],
    [1020, 3, -20, 220 + w * 0.5, 172, 0.025],
    [1052, 4, -22, 211 + w * 0.85, 169, 0.04],
    [1110, 8, -30, 207 + w, 165, 0.08],
    [1150, 10, -37, 209 + w, 163, 0.11],
    [1190, 11, -43, 208 + w, 168, 0.15],
    [1250, 12, -49, 220 + w, 179, 0.19],
    [1310, 14, -52, 231 + w, 184, 0.23],
    [1355, 16, -47, 247 + w, 178, 0.28],
    [1400, 18, -37, 255 + w, 162, 0.32],
    [1442, 20, -42, 244 + w, 141, 0.34],
    [1472, 20, -47, 214 + w, 120, 0.34],
    [1495, 20, -48, 145, 100, 0.29],
    [1500, 20, -53, 92, 72, 0.12],
  ])
  g.loft(shirt, jersey, 32)
  g.loft(
    ink,
    cut(
      female
        ? [
            [1485, 20, -54, 96, 75, 0.12],
            [1506, 20, -54, 97, 77, 0.12],
            [1512, 20, -54, 87, 69, 0.12],
            [1513, 20, -54, 56, 44, 0.12],
          ]
        : [
            [1485, 13, -58, 149, 119, 0.21],
            [1506, 13, -62, 137, 112, 0.19],
            [1527, 12, -72, 116, 97, 0.12],
            [1530, 12, -74, 75, 76, 0.11],
          ],
    ),
  )
  for (const h of [979, 996, 1023]) {
    g.cord(
      shade,
      1.3,
      arc(19, (v) => jersey.around(-0.76 + v * 1.47, h + 6 * Math.sin(v * 7), 1)),
    )
  }
  for (const s of sides) {
    // Raglan shoulder seams, side gussets and the two-tone V neck.
    for (const back of [true, false]) {
      const map = jersey.face(back)
      g.cord(
        shade,
        3.2,
        arc(10, (u) => map(s * (145 + 60 * u - 45 * u * u), 1443 - u * 397, 1)),
      )
      g.grid(shade, 5, 11, (u, v) =>
        jersey.around(
          (s * Math.PI) / 2 + (back ? 1 : -1) * u * (0.29 + 0.13 * v),
          970 + v * 350,
          3.5,
        ),
      )
      g.grid(accent, 1, 10, (u, v) =>
        jersey.around(
          (s * Math.PI) / 2 + (back ? 1 : -1) * (0.28 + 0.13 * v + 0.025 * u),
          970 + v * 350,
          6,
        ),
      )
    }
    const front = jersey.face()
    for (const [tone, a, b] of [
      [trim, 0, 24],
      [accent, -10, -4],
    ]) {
      g.grid(tone, 1, 9, (u, v) => front(s * 79 * v, 1395 + 65 * v + mix(a, b, u), 4))
    }
    g.grid(ink, 6, 6, (u, v) => front(s * 76 * u * v, 1417 + 76 * v, 8))
    g.cord(
      shade,
      3.5,
      arc(12, (v) => front(s * (63 + 104 * v), 1376 + 22 * v - 22 * v * v, 1.8)),
    )
    const pitch = (u, h) => front(s * (99 + u), 1410 + h - 0.27 * u, 4)
    g.polygon(
      trim,
      [
        [-21, 6],
        [18, 10],
        [12, 2],
        [-19, -1],
      ],
      pitch,
    )
    g.polygon(
      accent,
      [
        [-13, -5],
        [10, -2],
        [6, -9],
        [-9, -11],
      ],
      pitch,
    )
  }
  number(g, jersey.face(), away, 1257, 1.15, true)
  number(g, jersey.face(true), away, 1245, 1.38, true)
  // The nameplate on the upper back uses a narrow varsity stencil.
  const back = jersey.face(true)
  const letters = [
    ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  ]
  letters.forEach((lines, i) =>
    lines.forEach((line, j) => {
      for (let k = 0; k < 5; k++)
        if (line[k] === '1') {
          g.grid(trim, 1, 1, (u, v) => back((7 * i + k - 13 + u) * 6.9, 1431 - (j + v) * 6.9, 3.6))
        }
    }),
  )
}

function sleeve(g, pose, side, female, away) {
  const start = pose[side + 'Arm'],
    end = pose[side + 'ForeArm']
  const sign = side === 'Left' ? -1 : 1
  const map = frame(start, end)
  const w = female ? -7 : 0
  const slices = [
    [-0.32, 25],
    [-0.28, 66],
    [-0.18, 105],
    [-0.04, 123],
    [0.1, 127],
    [0.27, 119],
    [0.41, 105],
    [0.46, 99],
    [0.52, 98],
    [0.56, 93],
    [0.6, 90],
    [0.63, 88],
    [0.66, 80],
    [0.64, 66],
  ]
  const tones = [
    shirt,
    shirt,
    shirt,
    shirt,
    shirt,
    shirt,
    shirt,
    trim,
    shirt,
    accent,
    trim,
    shade,
    shade,
  ]
  g.grid(
    shirt,
    22,
    1,
    (u, v) => map(-0.32, 26 * v * Math.sin(u * turn), 26 * v * Math.cos(u * turn)),
    true,
  )
  g.grid(
    shirt,
    22,
    6,
    (u, v, i, j) => {
      const [t, r] = slices[j]
      return map(t, (r + w) * Math.sin(u * turn), (r + w) * Math.cos(u * turn))
    },
    true,
  )
  for (let j = 7; j < slices.length; j++) {
    const [a, r] = slices[j - 1],
      [b, t] = slices[j]
    band(g, map, tones[j - 1], a, b, r + w, t + w, 20)
  }
  // The close-knit compression cuff stays inside the pads as the arm swings.
  const under = (t, u, v) => map(t, u + (sign < 0 ? -6 : -3), v - 4)
  band(g, under, ink, 0.605, 0.807, 77, 65)
  band(g, under, shade, 0.773, 0.802, 68, 67)
  band(g, under, ink, 0.807, 0.807, 65, 41)
  // Wrap the shoulder marking around the outside of each pad.
  number(
    g,
    (u, h, d) => {
      const theta = -u / 121
      const t = 0.08 - h / 284
      const index = slices.findIndex(([a]) => a >= t)
      const [a, r0] = slices[index - 1],
        [b, r1] = slices[index]
      const r = mix(r0, r1, (t - a) / (b - a)) + w + d + 1
      return map(t, sign * r * Math.cos(theta), -sign * r * Math.sin(theta))
    },
    away,
    0,
    0.49,
  )
}

function belt(g) {
  const r = 228
  const waist = cut([
    [891, 0, -17, r - 6, 172, 0],
    [899, 0, -17, r, 179, 0],
    [932, 0, -17, r, 179, 0],
    [939, 0, -17, r - 6, 175, 0],
  ])
  g.loft(ink, waist)
  for (let i = 0; i < 8; i++) {
    g.grid(pants, 2, 1, (u, v) =>
      waist.around(((i + 0.5) * turn) / 8 + u * 0.114 - 0.057, 890 + v * 52, 4),
    )
  }
  for (const [tone, w, h, d] of [
    [silver, 32, 20, 4],
    [hem, 26, 15, 6],
    [accent, 20, 4, 8],
  ]) {
    g.grid(tone, 4, 1, (u, v) => waist.face()((u * 2 - 1) * w, 916 + (v * 2 - 1) * h, d))
  }
}

function shorts(g, side) {
  const s = side === 'Right' ? 1 : -1
  // Short, padded panels with a tucked-in perimeter and a topstitched
  // edge. The stripe follows the relief across each thigh.
  const leg = cut([
    [575, s * 134, s < 0 ? -89 : 4, 72, 74],
    [593, s * 132, s < 0 ? -87 : 2, 92, 94],
    [635, s * 129, s < 0 ? -82 : -8, 100, 104],
    [730, s * 119, s < 0 ? -64 : -28, 111, 122],
    [814, s * 110, s < 0 ? -43 : -28, 119, 129],
    [870, s * 106, s < 0 ? -26 : -24, 114, 134],
    [909, s * 102, -18, 99, 130],
  ])
  for (let j = 1; j < leg.rows.length; j++) {
    const profile = (u, v, d = 0) =>
      leg.around(
        (s * Math.PI) / 2 + u * 1.09,
        mix(leg.rows[j - 1][0], leg.rows[j][0], v),
        d - 20 * u ** 6,
      )
    g.grid(pants, 12, 1, (u, v) => profile(2 * u - 1, v))
    for (const [tone, x, w] of [
      [shirt, 0, 0.28],
      [accent, -0.2, 0.048],
      [accent, 0.2, 0.048],
    ]) {
      g.grid(tone, 2, 1, (u, v) => profile(x + (u - 0.5) * w, v, 3))
    }
    g.grid(shade, 2, 1, (u, v) => profile(0.7 + (u - 0.5) * 0.03, v, 3))
  }
  // An asymmetric rally towel with a folded corner and woven end stripes.
  if (s > 0) {
    const towel = (u, v, d) => {
      const x = (u - 0.5) * 94
      const fold = 11 * Math.sin(u * 10 + 2 * v) + 4 * Math.sin(v * 17)
      return [140 + x + 8 * v, 925 - 223 * v - 11 * u, -186 + x * 0.29 + 54 * v + fold - d]
    }
    g.grid(cream, 9, 9, (u, v) => towel(u, v, 0))
    for (const [tone, y] of [
      [shirt, 0.79],
      [accent, 0.87],
    ]) {
      g.grid(tone, 9, 1, (u, v) => towel(u, y + 0.04 * v, 2))
    }
  }
}

function socks(g, pose, side, female) {
  const map = frame(pose[side + 'Leg'], pose[side + 'Foot'])
  const w = female ? -9 : 0
  const slices = [
    [0.21, 73],
    [0.23, 97],
    [0.28, 96],
    [0.31, 95],
    [0.35, 94],
    [0.39, 93],
    [0.5, 91],
    [0.79, female ? 74 : 86],
    [0.97, female ? 63 : 82],
  ]
  const tones = [shade, trim, shirt, accent, trim, shirt, shirt, shade]
  for (let i = 1; i < slices.length; i++) {
    const [a, r] = slices[i - 1],
      [b, t] = slices[i]
    band(g, map, tones[i - 1], a, b, r + w, t + w)
  }
}

export function footballGear(part, pose, female, away) {
  const torso = part('Torso')
  helmet(torso, female ? [15, 1644, -49] : [7, 1667, -105], away, female)
  pads(torso, female, away)
  belt(part('Pelvis'))
  for (const side of ['Left', 'Right']) {
    sleeve(part(side + 'Arm'), pose, side, female, away)
    shorts(part(side + 'UpLeg'), side)
    socks(part(side + 'Leg'), pose, side, female)
    kicks(part(side + 'Foot'), female ? 'athlete' : 'tee', side)
  }
}
