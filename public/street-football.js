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
const number24 = [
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
  [
    [49, -80],
    [49, 69],
    [37, 69],
    [-2, -13],
    [-2, -23],
    [73, -23],
  ],
]
function number(g, project, h, size, border = false) {
  const levels = border
    ? [
        [ink, 17, 2],
        [accent, 14, 3.6],
        [trim, 9.5, 5],
      ]
    : [[lacquer, 11, 1.9]]
  for (const [tone, weight, depth] of levels) {
    number24.forEach((path, index) => {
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
    })
  }
}

// TIDE's wraparound crest. Broken wake at the back of the ear guard, with
// the player number high on the crown, visible from either sideline.
function helmet(g, center, female) {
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
    number(g, patch, 24, 0.42)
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

function pads(g, female) {
  const w = female ? -35 : -12
  const rows = [
    [893, 0, -17, 194, 146, 0],
    [932, 0, -17, 203, 159, 0],
    [954, 0, -17, 212, 162, 0],
    [970, 0, -17, 204, 155, 0],
    [991, 2, -19, 217 + w * 0.35, 165, 0.015],
    [1020, 3, -20, 211 + w * 0.5, 150, 0.025],
    [1052, 4, -22, 208 + w * 0.85, 144, 0.04],
    [1110, 8, -30, 194 + w, 134, 0.08],
    [1150, 10, -37, 202 + w, 140, 0.11],
    [1190, 11, -43, 209 + w, 150, 0.15],
    [1250, 12, -49, 222 + w, 166, 0.19],
    [1310, 14, -52, 231 + w, 176, 0.23],
    [1355, 16, -47, 243 + w, 167, 0.28],
    [1400, 18, -37, 252 + w, 151, 0.32],
    [1442, 20, -42, 243 + w, 131, 0.34],
    [1472, 20, -47, 199 + w, 108, 0.34],
    [1495, 20, -48, 133, 91, 0.29],
    [1500, 20, -53, 92, 72, 0.12],
  ]
  // Ease at the back keeps the lower jersey number clear of the shoulder
  // blades and the curved waistband clear of the hips.
  for (const row of rows) {
    const ease = row[0] < 945 ? 1 : row[0] < 1210 ? 13 : 6
    row[2] += ease
    row[4] += ease
  }
  const jersey = cut(rows)
  // Let the fabric gather above the belt, keeping the upper chest flat
  // for the numbers and the side seams pinned to the same profile.
  g.grid(
    shirt,
    40,
    jersey.rows.length - 1,
    (u, v, i, j) => {
      const t = turn * u
      const p = jersey.around(t, jersey.rows[j][0])
      if (j >= 2 && j <= 6) {
        const fold = Math.cos(t) ** 4
        p[1] += fold * (10 * Math.sin(5 * t + 0.7 * j) + 6 * Math.sin(11 * t))
        p[2] += fold * (j % 2 ? 6 : -3) * Math.sin(7 * t + 0.28 * j)
      }
      return p
    },
    true,
  )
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
            [1485, 13, -58, 100, 102, 0.21],
            [1504, 13, -62, 97, 95, 0.19],
            [1522, 12, -72, 92, 87, 0.12],
            [1525, 12, -74, 75, 76, 0.11],
          ],
    ),
  )
  const front = jersey.face()
  for (const s of sides) {
    // Raglan shoulder seams, side gussets and the two-tone V neck.
    for (const back of [true, false]) {
      const map = jersey.face(back)
      g.cord(
        shade,
        2.1,
        arc(10, (u) => map(s * (105 + 110 * u - 59 * u * u), 1464 - u * 250, 2.1)),
      )
      g.grid(shade, 5, 8, (u, v, i, j) =>
        jersey.around(
          (s * Math.PI) / 2 + (back ? 1 : -1) * u * (0.29 + 0.13 * v),
          jersey.rows[j + 2][0],
          3.5,
        ),
      )
      g.grid(accent, 1, 8, (u, v, i, j) =>
        jersey.around(
          (s * Math.PI) / 2 + (back ? 1 : -1) * (0.28 + 0.13 * v + 0.025 * u),
          jersey.rows[j + 2][0],
          6,
        ),
      )
    }
    for (const [tone, a, b] of [
      [trim, 0, 17],
      [accent, -16, -4],
    ]) {
      g.grid(tone, 1, 9, (u, v) => front(s * 79 * v, 1395 + 65 * v + mix(a, b, u), 4))
    }
    g.grid(ink, 6, 6, (u, v) => front(s * 76 * u * v, 1417 + 76 * v, 8))
  }
  // One embroidered crest at the collar, echoing the helmet wave.
  for (const [tone, y] of [
    [trim, 1368],
    [accent, 1357],
  ]) {
    g.grid(tone, 8, 1, (u, v) => front((u - 0.5) * 65, y + 6 * v + 4 * Math.sin(turn * u), 4))
  }
  number(g, front, 1238, 1.18, true)
  number(g, jersey.face(true), 1245, 1.38, true)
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

function sleeve(g, pose, side, female) {
  const start = pose[side + 'Arm'],
    end = pose[side + 'ForeArm']
  const sign = side === 'Left' ? -1 : 1
  const axis = frame(start, end)
  // Compress the high outside edge of each pad, then let the lower
  // portion gather in small rolls above the sleeve band.
  const map = (t, u, v) => {
    const crease = Math.max(0, 1 - Math.abs(t - 0.28) * 8)
    const r = 1 + 0.046 * crease * Math.sin(0.12 * v + 0.032 * u)
    return axis(t, u * r * 0.96, v * r)
  }
  const w = female ? -17 : -10
  const slices = [
    [-0.32, 40],
    [-0.28, 72],
    [-0.18, 103],
    [-0.04, 120],
    [0.1, 120],
    [0.27, 115],
    [0.35, 112],
    [0.4, 106],
    [0.43, 103],
    [0.52, 98],
    [0.55, 95],
    [0.6, 90],
    [0.63, 88],
    [0.66, 80],
    [0.64, 66],
  ]
  const bands = [shirt, trim, shirt, accent, shirt, trim, shade, shade]
  g.grid(
    shirt,
    22,
    1,
    (u, v) => {
      const r = (slices[0][1] + w) * v
      return map(slices[0][0], r * Math.sin(u * turn), r * Math.cos(u * turn))
    },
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
    band(g, map, bands[j - 7], a, b, r + w, t + w, 22)
  }
  const yoke = (u) => {
    const t = -0.235
    const [a, r0] = slices[1]
    const [b, r1] = slices[2]
    const r = mix(r0, r1, (t - a) / (b - a)) + w + 0.8
    return map(t, r * Math.sin(turn * u), r * Math.cos(turn * u))
  }
  g.cord(shade, 2, arc(22, yoke), 5)
  // The close-knit compression cuff stays inside the pads as the arm swings.
  const under = (t, u, v) => map(t, u + (sign < 0 ? -6 : -3), v - 4)
  band(g, under, ink, 0.605, 0.807, 72, 64)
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
    0,
    0.49,
  )
}

function belt(g) {
  const r = 215
  const waist = cut([
    [891, 0, -17, r - 6, 163, 0],
    [899, 0, -9, r, 177, 0],
    [932, 0, -9, r, 177, 0],
    [939, 0, -9, r - 6, 170, 0],
  ])
  g.loft(ink, waist)
  for (let i = 0; i < 8; i++) {
    g.grid(pants, 2, 3, (u, v) =>
      waist.around(
        ((i + 0.5) * turn) / 8 + u * 0.114 - 0.057,
        891 + v * 48,
        4 + 4 * Math.sin(v * Math.PI),
      ),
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

function shorts(g, side, female) {
  const s = side === 'Right' ? 1 : -1
  // The lead knee is forward, the trailing shin angled back. Use the
  // bind-pose centres down each leg so both stripes reach the knee guard.
  const leg = cut([
    [433, s * 155, s < 0 ? -117 : 0, 80, 81],
    [468, s * 153, s < 0 ? -126 : -16, 88, 97],
    [510, s * 151, s < 0 ? -130 : -30, 90, 101],
    [553, s * 143, s < 0 ? -120 : -39, 93, 99],
    [601, s * 138, s < 0 ? -108 : -43, 91, 96],
    [650, s * 132, s < 0 ? -95 : -39, 97, 106],
    [730, s * 120, s < 0 ? -69 : -31, 110, 117],
    [814, s * 110, s < 0 ? -43 : -28, 111, 122],
    [870, s * 106, s < 0 ? -26 : -24, 108, 128],
    [909, s * 102, -18, 104, 140],
  ])
  const n = leg.rows.length - 1
  const profile = (t, j, d = 0) => {
    const fit = female ? Math.min(0, (j - 7) * 2) : 0
    const p = leg.around(t, leg.rows[j][0], fit + d)
    // Flare both inseams under the belt to blend into the waist.
    if (j >= 6) {
      const flare = Math.max(0, 1 - Math.abs(p[0]) / 140)
      p[0] -= s * flare * (j - 6) * 22
      p[2] -= Math.cos(t) * flare * (j - 6) * 20
    }
    return p
  }
  g.grid(pants, 24, n, (u, v, i, j) => profile(turn * u, j), true)
  for (const [tone, x, w] of [
    [shirt, 0, 0.42],
    [accent, 0, 0.14],
    [trim, -0.25, 0.04],
    [trim, 0.25, 0.04],
  ]) {
    g.grid(tone, 4, n - 1, (u, v, i, j) =>
      profile((s * Math.PI) / 2 + x + (u - 0.5) * w, j + 1, tone === accent ? 4 : 2),
    )
  }
  // A padded pocket in the same cloth as the leg, with a ribbed
  // surround and a pair of pressed seams cupping the kneecap.
  const pad = (u, v, d = 0) => {
    const a = u * 2 - 1
    const b = v * 2 - 1
    const theta = a * (0.69 - 0.15 * b ** 4)
    const h = 525 + b * (69 - 8 * a ** 4)
    const depth = (1 - a * a) * (1 - b * b) * 12
    return leg.around(theta, h, (female ? (h - 814) * 0.039 : 0) + depth + d + 4)
  }
  g.grid(pants, 10, 9, (u, v) => pad(u, v))
  for (const edge of [0, 1]) {
    g.cord(
      ink,
      2,
      arc(10, (u) => pad(u, edge)),
      4,
    )
    g.cord(
      ink,
      2,
      arc(9, (v) => pad(edge, v)),
      4,
    )
    g.cord(
      ink,
      1.8,
      arc(8, (u) => pad(0.21 + 0.58 * u, 0.37 + 0.22 * edge + 0.045 * (2 * u - 1) ** 2, 1)),
      4,
    )
  }
  // An asymmetric rally towel with a folded corner and woven end stripes.
  if (s > 0) {
    const towel = (u, v, d) => {
      const x = (u - 0.5) * 79
      const fold = 11 * Math.sin(u * 10 + 2 * v) + 4 * Math.sin(v * 17)
      return [106 + x + 14 * v, 926 - 185 * v - 11 * u, -180 + x * 0.24 + 19 * v + fold - d]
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
  const w = female ? -13 : 0
  const slices = [
    [0.066, 65],
    [0.16, 97],
    [0.25, 102],
    [0.29, 100],
    [0.32, 99],
    [0.39, 98],
    [0.42, 97],
    [0.46, 96],
    [0.54, 93],
    [0.79, female ? 79 : 88],
    [0.97, female ? 70 : 76],
  ]
  const tones = [shade, shirt, trim, shirt, accent, shirt, trim, shirt, shirt, shade]
  for (let i = 1; i < slices.length; i++) {
    const [a, r] = slices[i - 1],
      [b, t] = slices[i]
    band(g, map, tones[i - 1], a, b, r + w, t + w)
  }
}

export function footballGear(part, pose, female) {
  const torso = part('Torso')
  helmet(torso, female ? [15, 1644, -49] : [7, 1667, -105], female)
  pads(torso, female)
  belt(part('Pelvis'))
  for (const side of ['Left', 'Right']) {
    sleeve(part(side + 'Arm'), pose, side, female)
    shorts(part(side + 'UpLeg'), side, female)
    socks(part(side + 'Leg'), pose, side, female)
    kicks(part(side + 'Foot'), female ? 'athlete' : 'tee', side)
  }
}
