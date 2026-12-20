import { kicks } from './street-kicks.js'
import {
  accent,
  arc,
  band,
  cut,
  frame,
  gold,
  hem,
  ink,
  lens,
  mix,
  shade,
  shirt,
  sides,
  silver,
  trim,
  turn,
} from './street-tailor.js'

// The same cut-out monogram is stitched to the cap and record label.
function station(g, project, tone, size = 1) {
  const shapes = [
    [
      [-27, -19],
      [-27, 19],
      [-3, 19],
      [-3, 11],
      [-19, 11],
      [-19, 4],
      [-6, 4],
      [-6, -4],
      [-19, -4],
      [-19, -19],
    ],
    [
      [1, -19],
      [1, 19],
      [9, 19],
      [16, 5],
      [23, 19],
      [31, 19],
      [31, -19],
      [23, -19],
      [23, 4],
      [16, -10],
      [9, 4],
      [9, -19],
    ],
  ]
  for (const shape of shapes)
    g.polygon(tone, shape, (u, v) => project((u - 2 + 0.12 * v) * size, v * size))
}

function shades(g, female) {
  const x = female ? 27 : 32,
    y = female ? 1597 : 1641,
    z = female ? -212 : -193
  const width = female ? 82 : 77
  const fit = (u, v, d = 0) => [x + u, y + v, z + 0.0042 * u * u + 0.092 * v - d]
  for (const s of sides) {
    // One smooth curved pane. Sweep the rim around the same rounded
    // corners as the lens so there are no radiating triangular highlights.
    const pane = (u, v, d = 0) => {
      const a = 2 * u - 1,
        b = 2 * v - 1
      const side = (width - 10) * 0.5
      const x = 10 + side + a * (side - (5 - 2 * b) * b ** 4) + b * 2
      const y = b * (21 - (5 - b) * a ** 4) + (female ? 4 : 1) * a
      return fit(s * x, y, d)
    }
    g.grid(lens, 10, 8, (u, v) => pane(u, v))
    g.cord(ink, 4.1, [
      ...arc(8, (v) => pane(0, v, 1)).slice(0, -1),
      ...arc(10, (u) => pane(u, 1, 1)).slice(0, -1),
      ...arc(8, (v) => pane(1, 1 - v, 1)).slice(0, -1),
      ...arc(10, (u) => pane(1 - u, 0, 1)),
    ])
    g.cord(
      gold,
      1.5,
      arc(10, (u) => pane(u, 1, 5)),
    )
    const temple = pane(1, 0.84)
    g.cord(ink, 4, [
      temple,
      [x + s * (width + 2), y + 12, z + 58],
      [x + s * (width + 1), y + 5, -87],
      [x + s * 78, y - 8, -62],
    ])
    g.stud(gold, fit(s * (width - 6), 16, 4), [0, 0, -1], 4, 4, 8)
    if (!female) {
      g.stud(gold, [x + s * 71, 1601, -79], [s, 0, -0.25], 9, 7, 10)
      g.ball(silver, [x + s * 78, 1601, -81], 5, 5, 5, 8, 4)
    }
  }
  g.cord(ink, 3.7, [fit(-13, 13), fit(0, 16), fit(13, 13)])
  g.cord(gold, 2.2, [fit(-12, 11, 4), fit(0, 13, 4), fit(12, 11, 4)])
}

function cap(g, female) {
  // Forward flat peak for the bomber, stitched bucket hat above the curls.
  const x = female ? 28 : 36,
    y = female ? 1662 : 1672,
    z = female ? -84 : -92
  const w = female ? 135 : 114,
    d = female ? 147 : 133
  const top = female ? 104 : 125
  const p = (a, h, b) => [x + a, y + h + a * 0.08 - b * 0.049, z + b]
  function dome(theta, v, extra = 0) {
    const r = Math.pow(Math.max(0, 1 - v ** (female ? 5 : 2.3)), female ? 0.19 : 0.42)
    return p((w * r + extra) * Math.sin(theta), top * v, -(d * r + extra) * Math.cos(theta))
  }
  const crown = arc(9, (u) => Math.sin((u * Math.PI) / 2))
  g.grid(shirt, 28, 9, (u, v, i, j) => dome(turn * u, crown[j]), true)
  g.grid(shade, 28, 1, (u, v) => dome(turn * u, 0.08 * v, 1.5), true)
  g.grid(trim, 28, 1, (u, v) => dome(turn * u, 0.095 + 0.033 * v, 1.6), true)
  for (let j = 0; j < 6; j++) {
    const t = ((j + 0.5) * turn) / 6
    g.cord(
      shade,
      1.7,
      arc(8, (v) => dome(t, Math.sin((v * Math.PI) / 2), 1.1)),
    )
    if (j > 0 && j < 5) g.stud(gold, dome(t, 0.64), [Math.sin(t), 0.5, -Math.cos(t)], 4, 3, 8)
  }
  if (female) {
    const brim = (t, v, pad = 0) =>
      p(
        (w + 41 * v) * Math.sin(t),
        -v * 30 + pad + 6 * Math.sin(3 * t) * v,
        -(d + 45 * v) * Math.cos(t),
      )
    g.grid(trim, 36, 3, (u, v) => brim(turn * u, v, -4), true)
    g.grid(shirt, 36, 3, (u, v) => brim(turn * u, v), true)
    g.cord(
      accent,
      3,
      arc(36, (u) => brim(turn * u, 1, -1)),
    )
    for (const v of [0.38, 0.65])
      g.cord(
        shade,
        1.3,
        arc(36, (u) => brim(turn * u, v, 1)),
      )
  } else {
    const peak = (u, v, extra = 0) => {
      const a = u * 2 - 1
      return p(a * (96 + 4 * v), -8 * a * a + extra + v * 3 + 3, -63 + v * (-133 + 39 * a * a))
    }
    g.grid(hem, 22, 3, (u, v) => peak(u, v, -6))
    g.grid(shirt, 22, 3, (u, v) => peak(u, v))
    g.grid(trim, 22, 1, (u, v) => peak(u, 1, -6 * v))
    for (const v of [0.86, 0.94])
      g.cord(
        shade,
        1.3,
        arc(18, (u) => peak(u, v, 1)),
      )
    for (const s of [0, 1]) g.grid(trim, 1, 1, (u, v) => peak(s, u, -6 * v))
    g.ball(shirt, p(0, top, 0), 11, 6, 11, 10, 5)
    const sticker = peak(0.74, 0.72, 1)
    g.stud(gold, sticker, [0.07, 1, 0], 14, 2)
    g.stud(ink, [sticker[0], sticker[1] + 1.5, sticker[2]], [0.07, 1, 0], 10, 2)
  }
  const badge = (u, v, pad = 0) => dome(-u / w, (49 + v) / top, 4 + pad)
  g.grid(ink, 10, 6, (u, v) => badge((u - 0.5) * 85, (v - 0.5) * 57))
  g.cord(
    gold,
    2.3,
    arc(10, (u) => badge((u - 0.5) * 85, 28, 2)),
  )
  station(g, (u, v) => badge(u, v, 6), gold, 1.09)
}

function jewelry(g, coat) {
  const curve = (t) => {
    const u = t * 2 - 1,
      a = Math.abs(u)
    const y = 1289 + 156 * Math.pow(a, 1.7)
    const x = 78 * u
    // Follow the chest curvature under the lapel on each jacket.
    const [px, , pz] = coat.face()(-x, y)
    return [px, y, pz + 3 + 23 * a ** 6]
  }
  // Interlocked curb links. Tangent and cross-section both follow the
  // drape so both ends settle into the lapels as the torso turns.
  const run = arc(48, (u) => curve(u / 2))
  let walk = 0,
    link = 0
  for (let j = 1; j < run.length; j++) {
    walk += Math.hypot(...run[j].map((v, i) => v - run[j - 1][i]))
    if (walk < 16) continue
    walk -= 16
    for (const s of sides) {
      const t = s === 1 ? j / 96 : 1 - j / 96
      const map = frame(curve(t - 0.004), curve(t + 0.004))
      const angle = (link % 2 ? 1 : -1) * 0.73
      const delta = curve(t - 0.004)
      const speed = Math.hypot(...curve(t + 0.004).map((c, i) => c - delta[i]))
      g.grid(
        gold,
        9,
        5,
        (u, v) => {
          const r = 3.5 * Math.cos(v * turn)
          const d = (8 + r) * Math.cos(u * turn)
          const z = 3.5 * Math.sin(v * turn)
          const a = (13 + r) * Math.sin(u * turn)
          return map(
            0.5 + a / speed,
            d * Math.cos(angle) - z * Math.sin(angle),
            d * Math.sin(angle) + z * Math.cos(angle),
          )
        },
        true,
      )
    }
    link++
  }
  // Jewel bail and a vintage stage microphone pendant with an inset grille.
  const [x, y, z] = curve(0.5)
  const p = (a, b, c) => [x + a + 0.16 * b, y + b, z + c - 7]
  g.cord(
    gold,
    4,
    arc(10, (t) => p(8 * Math.cos(turn * t), -7 + 11 * Math.sin(turn * t), 0)),
  )
  g.ball(gold, p(0, -41, 0), 18, 26, 16, 14, 8)
  for (const s of sides) {
    for (let j = 0; j < 4; j++)
      g.cord(ink, 1.55, [
        p(s * 3, -31 - j * 6, -15),
        p(s * 9, -31 - j * 6, -14),
        p(s * 14, -31 - j * 6, -9),
      ])
    g.stud(silver, p(s * 17, -46, 0), [s, 0, 0], 5, 7, 8)
  }
  g.cord(gold, 4, [
    p(-24, -36, 0),
    p(-24, -61, 0),
    p(-16, -73, 0),
    p(16, -73, 0),
    p(24, -61, 0),
    p(24, -36, 0),
  ])
  g.cord(gold, 5, [p(0, -73, 0), p(0, -86, 0)])
  g.cord(gold, 4, [p(-14, -86, 0), p(14, -86, 0)])
}

// An original embroidered tour patch. The waveform breaks out beyond the
// record grooves and echoes on the small varsity badge at the front.
function record(g, back, female) {
  const h = female ? 1248 : 1268,
    r = female ? 107 : 117
  const ring = (tone, a, b, d, n = 36) => {
    g.grid(
      tone,
      n,
      1,
      (u, v) => {
        const rad = r * mix(a, b, v)
        return back(rad * Math.cos(turn * u), h + rad * Math.sin(turn * u), d)
      },
      true,
    )
  }
  g.grid(
    ink,
    36,
    8,
    (u, v) => back(r * v * Math.cos(turn * u), h + r * v * Math.sin(turn * u), 6),
    true,
  )
  ring(trim, 0.95, 1, 8)
  ring(shade, 0.88, 0.91, 8)
  ring(hem, 0.76, 0.78, 8)
  ring(hem, 0.64, 0.66, 8)
  ring(hem, 0.52, 0.54, 8)
  ring(accent, 0.37, 0.42, 9)
  for (const s of sides) {
    const bars = [10, 21, 44, 28, 58, 35, 12, 24, 14, 7]
    bars.forEach((height, i) => {
      g.grid(i === 4 ? accent : trim, 1, 4, (u, v) =>
        back(s * (0.47 * r + 9 * i + 5 * u), h + (2 * v - 1) * height, 10),
      )
    })
    g.grid(trim, 8, 1, (u, v) =>
      back(
        s * (u - 0.5) * 104,
        h + s * (r + 13 + 8 * Math.cos(u * Math.PI - Math.PI / 2) + 5 * v),
        7,
      ),
    )
  }
  station(g, (u, v) => back(u, h + v, 10), trim, 1.1)
}

function jacket(g, female) {
  const w = female ? -31 : -9
  const bottom = female ? 875 : 937
  const rows = [
    [bottom, 0, -13, female ? 225 : 178, female ? 201 : 157, 0.05],
    [bottom + 44, 0, -12, female ? 223 : 185, female ? 194 : 158, 0.08],
    [bottom + 57, 0, -13, female ? 220 : 196, female ? 184 : 163, 0.09],
    [1038, 2, -17, 196 + w * 0.42, 151, 0.11],
    [1118, 6, -29, 194 + w, 144, 0.17],
    [1155, 10, -37, 196 + w, 147, 0.21],
    [1210, 18, -45, 196 + w, 153, 0.27],
    [1270, 21, -48, 203 + w, 165, 0.31],
    [1342, 20, -49, 215 + w, 164, 0.34],
    [1402, 20, -44, 222 + w, 151, 0.34],
    [1443, 19, -40, 210 + w, 128, 0.34],
    [1465, 21, -46, 146, 105, 0.27],
    [1480, 22, -52, 106, 94, 0.18],
  ]
  // Allow for the bomber's gathered back under the vinyl patch without
  // pushing the lapels or microphone away from the chest.
  if (!female)
    for (const row of rows) {
      const ease = row[0] < 1410 ? 14 : 6
      row[2] += ease
      row[4] += ease
    }
  const coat = cut(rows)
  const open = (h) =>
    0.32 + 0.17 * (1 - (h - bottom) / (1480 - bottom)) + 0.044 * Math.cos(h * 0.024)
  function panel(u, h, d = 0) {
    const a = open(h)
    const t = a + (turn - 2 * a) * u
    const pleats = Math.sin(t * 11 + h * 0.016) + 0.55 * Math.sin(t * 18 - h * 0.014)
    const hem =
      Math.min(1, Math.max(0, (h - bottom - 43) / 22)) * Math.max(0, 1 - (h - bottom - 70) / 166)
    return coat.around(t, h, d + 6 * hem * pleats)
  }
  g.grid(shirt, 30, coat.rows.length - 1, (u, v, i, j) => panel(u, coat.rows[j][0]))
  // Exposed tee, rolled neckline and an internal facing. The panel is
  // on the torso with the lapels, so weapon changes cannot pull it apart.
  const bottomTee = female ? 1105 : 923
  const inner = (u, v, d = 0) => {
    const collar = 1458 + 20 * u * u
    const h = mix(bottomTee, collar, v)
    const theta = open(h) * u
    return coat.around(theta, h, -9 + d + 8 * v ** 6 + 2 * Math.sin(v * 23 + 4 * u))
  }
  g.grid(ink, 10, 18, (u, v) => inner(u * 2 - 1, v))
  g.cord(
    trim,
    6,
    arc(14, (u) => inner(u * 2 - 1, 1, 2)),
  )
  g.cord(
    ink,
    4,
    arc(14, (u) => inner(u * 2 - 1, 0.98, 2)),
  )
  // Narrow hem ribs in the same cut as the sleeves, over the gathered edge.
  for (const [tone, a, b] of [
    [shade, 0, 45],
    [trim, 8, 14],
    [trim, 22, 28],
  ]) {
    g.grid(tone, 32, 2, (u, v) => panel(u, bottom + mix(a, b, v), a ? 6 : 3))
  }
  for (const s of sides) {
    const front = coat.face()
    const zip = (h, d = 0, a = 0) => coat.around(s * (open(h) + a), h, d)
    const edge = (n, d, a) => arc(n, (v) => zip(mix(bottom, 1480, v), d, a))
    // Line the opening and roll the inner edge onto the original undershirt.
    g.grid(shade, 2, 18, (u, v) => zip(mix(bottom, 1480, v), -(48 - 39 * v ** 8) * u, -0.026 * u))
    g.cord(shade, 7, edge(18, 1, 0.012))
    g.cord(gold, 2.2, edge(18, 9, 0.005))
    g.cord(trim, 2.7, edge(18, 5, 0.074))
    for (let i = 0; i < 6; i++) {
      const h = bottom + 87 + i * 74
      if (s < 0 || h < 1306) g.stud(gold, zip(h, 1, 0.114), [0, 0, -1], 5.4, 6, 8)
    }
    g.grid(shade, 2, 8, (u, v) => front(s * (99 + v * 33 + u * 24), bottom + 92 + v * 131, 4))
    g.cord(
      trim,
      3,
      arc(8, (v) => front(s * (106 + v * 33), bottom + 92 + v * 131, 8)),
    )
    g.cord(
      shade,
      4,
      arc(12, (v) => coat.around(s * 1.61, 1042 + v * 323, 2)),
    )
    // Folded collar and gold braid.
    const fold = (u, v, pad = 0) => {
      const low = coat.around(s * (0.39 + v * 2.75), 1448 + 23 * v, 4 + pad)
      const t = s * (0.45 + v * 2.69)
      const high = [
        20 + (94 + pad) * Math.sin(t),
        1479 + 17 * v + (female ? 0 : 9),
        -58 - (93 + pad) * Math.cos(t),
      ]
      return low.map((c, i) => mix(c, high[i], u))
    }
    g.grid(shade, 13, 4, (v, u) => fold(u, v))
    g.cord(
      trim,
      4,
      arc(17, (v) => fold(0.68, v, 2)),
    )
    g.cord(
      accent,
      2.6,
      arc(17, (v) => fold(0.47, v, 2)),
    )
    g.cord(
      shade,
      6,
      arc(17, (v) => fold(1, v, 0)),
    )
    g.grid(shade, 17, 1, (v, u) => fold(1, v, -(12 + 13 * v) * u))
    g.grid(shade, 3, 5, (v, u) => fold(u, 0, -11 * v))
    g.cord(
      trim,
      2.8,
      arc(5, (u) => fold(u, 0, 1)),
    )
  }
  const place = (u, v, d = 0) => coat.face()(u - (female ? 129 : 135), v + 1353, d)
  // The five-bar chest embroidery echoes the waveform on the back.
  for (const [i, h] of [8, 18, 27, 13, 7].entries()) {
    g.grid(i === 2 ? accent : trim, 1, 3, (u, v) =>
      place((i - 2) * 13 + 8 * (u - 0.5), h * (2 * v - 1), 5),
    )
  }
  record(g, coat.face(true), female)
  jewelry(g, coat)
}

function sleeve(g, fore, pose, side, female) {
  const a = pose[side + 'Arm'],
    b = pose[side + 'ForeArm']
  const base = frame(a, b)
  const outer = side === 'Right' ? 1 : -1
  const wrist = outer === 1 ? [199, 1312, -323] : [-17, 1345, -573]
  const map = (t, u, v) => base(t, u, v - (female ? 9 : 15))
  const arm = frame(b, wrist)
  const f = (t, u, v) => arm(t, u - outer * 6, v - 6)
  const w = female ? -15 : -6
  function puff(mesh, path, profile) {
    mesh.grid(
      trim,
      17,
      profile.length - 1,
      (u, v, i, j) => {
        const [t, r] = profile[j]
        const angle = turn * u
        const gather = Math.sin(angle * 3 + v * 4) + 0.44 * Math.cos(angle * 5 - v * 3)
        const loose = mesh === fore ? 1 : Math.max(0, (v - 0.45) * 2)
        const radius = r + w + gather * (1.8 + 2 * loose)
        return path(
          t + 0.061 * loose * Math.cos(angle + 4 * v),
          radius * Math.sin(angle),
          radius * Math.cos(angle),
        )
      },
      true,
    )
  }
  // Puffed satin sleeves, contrasting seam tape and striped rib cuffs.
  puff(g, map, [
    [-0.26, 20],
    [-0.21, 53],
    [-0.11, 81],
    [0.03, 98],
    [0.17, 99],
    [0.46, 89],
    [0.66, 85],
    [0.68, 79],
    [0.73, 87],
    [0.82, 81],
    [0.85, 86],
    [0.93, 82],
    [1, 76],
    [1.1, 58],
    [1.16, 17],
  ])
  puff(fore, f, [
    [-0.19, 37],
    [-0.14, 65],
    [-0.02, 79],
    [0.13, 80],
    [0.2, 72],
    [0.26, 78],
    [0.35, 76],
    [0.39, 72],
    [0.45, 76],
    [0.61, 69],
    [0.67, 71],
    [0.74, 65],
    [0.78, 68],
    [0.82, 58],
  ])
  for (const [tone, a, b, r] of [
    [shirt, 0.33, 0.44, 98],
    [shirt, 0.48, 0.51, 94],
  ]) {
    band(g, map, tone, a, b, r + w, r + w - 4, 18)
  }
  for (const [tone, a, b, r] of [
    [shade, 0.81, 0.97, 62],
    [trim, 0.86, 0.89, 63],
  ]) {
    band(fore, f, tone, a, b, r + w, r + w - 1, 16)
  }
  band(fore, f, shade, 0.967, 0.978, 60 + w, 31, 16)
}

export function stageGear(part, pose, female) {
  const torso = part('Torso')
  cap(torso, female)
  shades(torso, female)
  jacket(torso, female)
  for (const side of ['Left', 'Right']) {
    sleeve(part(side + 'Arm'), part(side + 'ForeArm'), pose, side, female)
    kicks(part(side + 'Foot'), female ? 'street' : 'bomber', side)
  }
}
