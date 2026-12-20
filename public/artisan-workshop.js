import {
  accent,
  arc,
  band,
  blush,
  cream,
  cut,
  enamel,
  flesh,
  frame,
  gold,
  ink,
  lens,
  mix,
  pants,
  shade,
  shirt,
  sides,
  silver,
  trim,
  turn,
} from './street-tailor.js'

function star(g, map, radius, tone = gold) {
  const shape = Array.from({ length: 10 }, (_, i) => {
    const t = (i * turn) / 10
    const r = radius * (i % 2 ? 0.48 : 1)
    return [r * Math.sin(t), r * Math.cos(t)]
  })
  g.polygon(tone, shape, map)
}

function ears(g) {
  for (const s of sides) {
    // Outer ear, recessed concha and a tiny brass hoop. Both skin tones
    // come from the same appearance selection as the original face.
    const ear = (u, v, d = 0) => {
      const width = (1 - u) ** 0.76
      return [
        11 + s * (72 + 79 * u),
        1582 + 71 * u + width * v * 62 + (19 * v - 9) * Math.sin(Math.PI * u),
        -97 + u * 79 - (11 + 13 * Math.cos(turn * v)) * width - d,
      ]
    }
    g.grid(flesh, 9, 5, (u, v) => ear(u, v))
    g.grid(flesh, 8, 2, (u, v) => ear(u, v, -12 * (1 - u)))
    g.grid(blush, 7, 3, (u, v) => ear(0.13 + 0.73 * u, 0.15 + 0.67 * v, 3))
    g.cord(
      flesh,
      5,
      arc(8, (u) => ear(u, 0.93, 1)),
    )
    g.cord(
      flesh,
      5,
      arc(8, (u) => ear(u, 0, 1)),
    )
    g.cord(
      gold,
      3,
      arc(10, (t) => ear(0.18 + 0.074 * Math.sin(turn * t), 0.21 * Math.cos(turn * t), 5)),
    )
  }
}

function cap(g) {
  // Local cross-sections rotate continuously round the hooked crown.
  const anchors = [
    [23, 1673, -108, 111, 108, 0],
    [23, 1696, -108, 119, 122, 0],
    [24, 1738, -110, 120, 126, 0.04],
    [28, 1783, -113, 115, 125, 0.17],
    [44, 1819, -111, 91, 94, 0.41],
    [79, 1841, -107, 68, 68, 0.81],
    [111, 1845, -105, 51, 53, 1.44],
    [150, 1840, -105, 40, 43, 2.01],
    [181, 1822, -109, 32, 32, 2.46],
    [199, 1799, -112, 20, 22, 2.77],
    [205, 1779, -116, 12, 11, 2.98],
  ]
  // A smooth bend keeps the point soft even at close range.
  const rows = []
  for (const [i, row] of anchors.entries()) {
    rows.push(row)
    if (i === anchors.length - 1) break
    const before = anchors[i - 1] ?? row
    const next = anchors[i + 1]
    const after = anchors[i + 2] ?? next
    rows.push(row.map((value, k) => (9 * (value + next[k]) - before[k] - after[k]) / 16))
  }
  const crown = (u, j, d = 0) => {
    const [x, y, z, w, r, a] = rows[j]
    const fold = Math.sin(6 * turn * u + 0.44 * j) * Math.sin(0.28 * j) * 3.3
    const q = (w + d + fold) * Math.sin(u * turn)
    return [x + Math.cos(a) * q, y - Math.sin(a) * q, z - (r + d + fold) * Math.cos(u * turn)]
  }
  g.grid(shirt, 24, rows.length - 1, (u, v, i, j) => crown(u, j), true)
  for (const u of [0, 0.25, 0.5, 0.75])
    g.cord(
      shade,
      2,
      rows.map((row, j) => crown(u, j, 1)),
      5,
    )
  for (const j of [12, 16, 20])
    g.cord(
      trim,
      3,
      arc(20, (u) => crown(u, j, 1)),
      5,
    )
  // Hammered sleigh bell on the folded point.
  g.ball(gold, [208, 1754, -116], 29, 31, 29, 14)
  g.cord(
    trim,
    3,
    arc(14, (u) => [208 + 29 * Math.sin(turn * u), 1748, -116 + 29 * Math.cos(turn * u)]),
  )
  g.stud(ink, [208, 1737, -139], [0, -0.6, -1], 4, 3, 8)
  const cuff = cut([
    [1662, 23, -108, 96, 95],
    [1667, 23, -108, 112, 118],
    [1675, 23, -108, 122, 128],
    [1701, 23, -108, 130, 137],
    [1729, 23, -108, 131, 139],
    [1739, 23, -108, 128, 137],
  ])
  g.loft(pants, cuff, 28)
  g.cord(
    cream,
    6,
    arc(30, (t) => cuff.around(t * turn, 1668, 1)),
  )
  for (const h of [1677, 1727])
    g.cord(
      trim,
      3.8,
      arc(28, (t) => cuff.around(t * turn, h, 1)),
    )
  for (let i = 0; i < 24; i++) {
    const t = ((i + 0.5) * turn) / 24
    g.grid(shirt, 1, 1, (u, v) => cuff.around(t + 0.045 * u + 0.12 * v, 1682 + 40 * v, 2))
  }
  // The magnifiers stay raised above both eyes. Each lens has a pressure
  // ring, bosses and a dark leather pad beneath the brass housing.
  for (const s of sides) {
    const c = [21 + s * 45, 1704, -231]
    const p = (u, v, d) => [c[0] + s * (u + d * 0.28), c[1] + v, c[2] - d + u * 0.28]
    const forward = [s * 0.28, 0, -1]
    for (const [tone, d, r, h] of [
      [shade, -16, 42, 21],
      [gold, 4, 40, 10],
      [ink, 13, 33, 3],
      [lens, 15, 28, 4],
    ]) {
      g.stud(tone, p(0, 0, d), forward, r, h, 20)
    }
    for (let i = 0; i < 4; i++) {
      const t = ((i + 0.5) * turn) / 4
      g.stud(silver, p(35 * Math.sin(t), 35 * Math.cos(t), 12), forward, 3, 5, 7)
    }
  }
  g.cord(gold, 6, [
    [0, 1708, -246],
    [21, 1715, -254],
    [42, 1708, -246],
  ])
  for (const s of sides) {
    const t = Math.PI + s * 0.7
    star(g, (x, y) => cuff.around(t + x / 128, 1701 + y, 4), 19)
  }
}

function cuffs(g, pose, side) {
  const map = frame(pose[side + 'Arm'], pose[side + 'ForeArm'])
  const profile = [
    [-0.34, 3],
    [-0.29, 47],
    [-0.19, 73],
    [-0.1, 87],
    [0.03, 91],
    [0.19, 87],
    [0.35, 80],
    [0.46, 82],
    [0.51, 74],
    [0.55, 71],
    [0.59, 67],
    [0.65, 61],
    [0.72, 57],
  ]
  g.grid(
    cream,
    28,
    profile.length - 1,
    (u, v, i, j) => {
      const [t, r] = profile[j]
      const size =
        r +
        (1 + 4 * Math.sin(v * Math.PI)) * Math.sin(turn * u * 6 + v * 4) +
        2.1 * Math.cos(turn * 9 * u - 4 * v)
      const drape = 0.036 * Math.sin(turn * u + 0.31 * j) * Math.sin(v * Math.PI)
      return map(t + drape, size * Math.cos(turn * u), size * Math.sin(turn * u) - 9)
    },
    true,
  )
  const hemmed = (t, u, v) => map(t + (0.025 * v) / 75, u, v - 9)
  // A turned-back knit cuff below the gathered sleeve.
  band(g, hemmed, pants, 0.55, 0.61, 69, 81, 24)
  band(g, hemmed, pants, 0.61, 0.76, 81, 72, 24)
  band(g, hemmed, pants, 0.76, 0.798, 72, 61, 24)
  band(g, hemmed, pants, 0.798, 0.798, 61, 42, 24)
  band(g, hemmed, shirt, 0.635, 0.721, 82, 76, 24)
  band(g, hemmed, trim, 0.72, 0.74, 76, 75, 24)
}

function apron(g) {
  const body = cut([
    [942, 1, -24, 203, 165, 0.03],
    [1022, 2, -38, 211, 172, 0.06],
    [1097, 0, -41, 204, 175, 0.07],
    [1162, 1, -46, 176, 153, 0.085],
    [1217, 4, -69, 178, 145, 0.107],
    [1272, 9, -80, 194, 168, 0.13],
    [1311, 11, -74, 206, 177, 0.16],
    [1352, 12, -63, 204, 174, 0.18],
    [1406, 13, -52, 211, 150, 0.18],
    [1456, 13, -43, 208, 127, 0.21],
    [1483, 13, -48, 168, 108, 0.18],
    [1502, 13, -63, 90, 82, 0.11],
    [1514, 13, -71, 66, 63, 0.09],
  ])
  // A high-neck smock and the outer apron follow the same cut. Stop the
  // blouse at the belt so the fitted trousers and real tools show beneath.
  // Gather the cloth in diagonal folds above the belt and under the arms.
  g.grid(
    cream,
    44,
    25,
    (u, v) => {
      const t = u * turn
      const waist = Math.exp(-(((v - 0.16) / 0.135) ** 2))
      const side = Math.sin(t) ** 4 * Math.sin(Math.PI * v)
      const fold =
        waist * 5 * Math.sin(61 * v - 5 * Math.sin(t)) +
        side * 5 * Math.sin(29 * v + 4 * Math.cos(t))
      return body.around(t, 1097 + 417 * v, fold + 2 * Math.sin(15 * t + 4 * v))
    },
    true,
  )
  // Collar points turn out on either side of a short button placket.
  for (const s of sides) {
    const lapel = (u, v) =>
      body.around(
        s * (0.11 + u * 0.91 + v * (0.26 - u * 0.83)),
        1506 - 78 * v + 19 * u * v,
        4 + v * (5 + 6 * Math.sin(Math.PI * u)),
      )
    g.grid(cream, 10, 7, lapel)
    g.cord(
      cream,
      4,
      arc(10, (u) => lapel(u, 1)),
    )
    g.cord(
      cream,
      4,
      arc(7, (v) => lapel(0, v)),
    )
  }
  g.stud(accent, body.around(0, 1439, 1), [0, 0.18, -1], 8, 4, 10)
  g.grid(pants, 28, 1, (u, v) => body.around(turn * u, 1064 + 9 * v, 7 - 49 * v), true)
  g.cord(
    pants,
    8,
    arc(24, (u) => body.around(turn * u, 1504, 4)),
  )
  g.cord(
    trim,
    2.5,
    arc(24, (u) => body.around(turn * u, 1509, 11)),
  )
  const bib = (u, v, d = 0) => {
    const w = 113 + 98 * (1 - v) ** 2
    const scallop = 32 * u * u * (1 - v) ** 6 - 12 * (1 - u * u) * v ** 6
    const crease = 4.5 * Math.cos(14 * u + 9 * v) * u * u * Math.sin(Math.PI * v)
    return body.around((u * w) / 202, 951 + 449 * v + scallop, 13 + d + crease)
  }
  for (const [tone, y, h, d] of [
    [pants, 1064, 53, 7],
    [trim, 1070, 5, 10],
    [trim, 1103, 5, 10],
  ]) {
    g.grid(tone, 28, 3, (u, v) => body.around(u * turn, y + v * h, d), true)
  }
  g.grid(shirt, 18, 18, (u, v) => bib(u * 2 - 1, v))
  for (const v of [0.025, 0.98]) {
    g.cord(
      shade,
      7,
      arc(20, (u) => bib(2 * u - 1, v, 1)),
    )
    g.cord(
      trim,
      2,
      arc(20, (u) => bib(2 * u - 1, v, 8)),
    )
  }
  for (const s of sides) {
    g.cord(
      shade,
      6,
      arc(20, (v) => bib(s, v, 1)),
    )
    for (let j = 0; j < 26; j++)
      g.grid(trim, 1, 1, (u, v) => bib(s * (0.887 + 0.023 * u), 0.045 + (j + v * 0.56) * 0.035, 3))
    // Leather shoulder straps turn over the clavicle onto a crossed back.
    const tab = (u, t, d = 0) => {
      const cross = t < 0.34 ? 0.49 : mix(0.49, -0.84, (t - 0.34) / 0.66)
      const theta =
        t < 0.24
          ? mix(0.47, 0.89, (t / 0.24) ** 2)
          : t < 0.34
            ? mix(0.89, Math.PI - 0.49, (t - 0.24) / 0.1)
            : Math.PI - cross
      const h =
        t < 0.24
          ? mix(1373, 1490, t / 0.24)
          : t < 0.34
            ? 1490 + 8 * Math.sin((t - 0.24) * Math.PI * 10)
            : mix(1490, 1089, (t - 0.34) / 0.66)
      const raised = t > 0.34 && s === 1 ? 3 : 0
      return body.around(s * (theta + u * 0.11), h, 10 + raised + d)
    }
    g.grid(accent, 2, 50, (u, t) => tab(u * 2 - 1, t))
    for (const u of [-0.76, 0.76])
      g.cord(
        trim,
        1.8,
        arc(50, (t) => tab(u, t, 1)),
        4,
      )
    g.stud(gold, bib(s * 0.79, 0.927, 1), [0, 0, -1], 9, 8, 10)
  }
  const pocket = (u, v, d = 0) =>
    bib(
      u * 0.78,
      0.083 + 0.249 * v + 0.039 * u ** 4,
      6 + v * 14 + d + Math.sin(v * Math.PI) * 7 * Math.cos(4.8 * u),
    )
  for (const end of sides) g.grid(shade, 1, 6, (u, v) => pocket(end, v, -22 * u))
  g.grid(accent, 16, 7, (u, v) => pocket(2 * u - 1, v))
  g.cord(
    trim,
    3,
    arc(14, (u) => pocket(2 * u - 1, 0.91, 3)),
  )
  for (const x of [-0.81, -0.12, 0.82])
    g.cord(
      ink,
      2,
      arc(5, (v) => pocket(x, v, 2)),
      4,
    )
  for (const u of [-0.87, 0.87]) {
    const point = pocket(u, 0.86, 3)
    g.stud(gold, point, [0, 0, -1], 6, 6, 8)
  }
  // Sew the maker's mark to the bib so it follows the apron over the smock.
  const badge = (x, y) => bib(x / 102, (1316 + y - 951) / 449, 6)
  star(g, badge, 38)
  for (const s of sides) star(g, (x, y) => badge(s * 64 + x, y - 28), 11, cream)
  // Two carpenter pencils and a brass rule peek over the stitched pocket.
  for (const [i, tone] of [pants, gold, cream].entries()) {
    const a = pocket(-0.74 + 0.185 * i, 0.95, -7),
      b = [a[0] + i * 6 - 17, a[1] + 69 - i * 9, a[2] - 4]
    g.cord(tone, 6, [a, b])
    g.cord(trim, 4, [b, [b[0] - 2, b[1] + 9, b[2]]])
  }
  // A tiny painted nutcracker with a winding key, tucked into the other side.
  const [x, y, z] = pocket(0.42, 0.96, -15)
  const p = (a, b, c = 0) => [x + a, y + b, z + c]
  g.ball(pants, p(0, 16), 28, 38, 21)
  g.ball(trim, p(0, 54), 25, 24, 21)
  g.stud(ink, p(0, 69), [0, 1, 0], 25, 29)
  g.stud(gold, p(0, 71), [0, 1, 0], 26, 6)
  for (const s of sides) {
    g.ball(ink, p(s * 9, 58, -19), 3, 4, 3, 7, 4)
    g.cord(cream, 4, [p(s * 3, 46, -21), p(s * 13, 47, -19)])
    g.cord(
      gold,
      2,
      arc(9, (t) => p(31 + 8 * s + 8 * Math.sin(turn * t), 28 + 7 * Math.cos(turn * t), 0)),
      5,
    )
  }
  g.ball(enamel, p(0, 52, -21), 5, 5, 5, 7, 4)
  g.cord(gold, 3, [p(20, 24), p(31, 28)])
  g.ball(gold, p(0, 18, -21), 4, 4, 4, 6, 4)
}

export function workshop(part, pose) {
  const torso = part('Torso')
  ears(torso)
  cap(torso)
  apron(torso)
  for (const side of ['Left', 'Right']) cuffs(part(side + 'Arm'), pose, side)
}
