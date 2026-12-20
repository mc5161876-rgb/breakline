import {
  arc,
  cut,
  enamel,
  frame,
  gold,
  hem,
  ink,
  lacquer,
  mix,
  pants,
  shirt,
  sides,
  trim,
  turn,
} from './street-tailor.js'

// Five rising leaves inside a sun. The same original mon appears in
// repoussé on the helmet, on the small side guards, and on the back plate.
function crest(g, project, radius, n = 20) {
  const ring = (tone, a, b, d) =>
    g.grid(
      tone,
      n,
      1,
      (u, v) => {
        const r = mix(a, b, v) * radius
        return project(r * Math.sin(u * turn), r * Math.cos(u * turn), d)
      },
      true,
    )
  ring(pants, 0, 1, 1)
  ring(gold, 0.83, 1, 2)
  ring(trim, 0, 0.19, 3)
  for (let i = 0; i < 5; i++) {
    const t = (i * turn) / 5
    g.polygon(
      gold,
      [
        [0, 0.24],
        [-0.21, 0.46],
        [0, 0.76],
        [0.21, 0.46],
      ],
      (x, y) =>
        project(
          radius * (x * Math.cos(t) + y * Math.sin(t)),
          radius * (y * Math.cos(t) - x * Math.sin(t)),
          3,
        ),
    )
  }
}

function helmet(g) {
  const p = (x, y, z) => [11 + x, y, -63 + z]
  // Ridged bowl and flared visor, with the brow low enough to cast a
  // shadow while leaving the original expression visible.
  const dome = (t, v, d = 0) => {
    const a = (v * Math.PI) / 2
    return p(
      (128 + d) * Math.sin(t) * Math.cos(a),
      1692 + (130 + d) * Math.sin(a),
      -(146 + d) * Math.cos(t) * Math.cos(a),
    )
  }
  g.grid(pants, 36, 9, (u, v) => dome(u * turn, v), true)
  for (let j = 0; j < 12; j++) {
    const t = (j * turn) / 12
    g.cord(
      j % 3 ? hem : lacquer,
      3.1,
      arc(8, (v) => dome(t, 0.91 * v, 1.8)),
      5,
    )
    g.stud(gold, dome(t, 0.09), [Math.sin(t), 0.1, -Math.cos(t)], 4, 5, 8)
  }
  g.stud(gold, p(0, 1817, 0), [0, 1, 0], 24, 9, 18)
  g.stud(pants, p(0, 1824, 0), [0, 1, 0], 14, 7)
  const brim = (u, v, pad = 0) => {
    const t = (u - 0.5) * 2.54
    return p(
      (125 + 29 * v) * Math.sin(t),
      1707 - 20 * v + 8 * Math.cos(2 * t) + pad,
      -(142 + 36 * v) * Math.cos(t),
    )
  }
  g.grid(ink, 18, 3, (u, v) => brim(u, v, -5))
  g.grid(enamel, 18, 3, (u, v) => brim(u, v))
  g.cord(
    gold,
    4,
    arc(18, (u) => brim(u, 1, -2)),
  )
  // Four overlapping lacquered neck plates. The ties pass over each lip
  // and return under the next plate like a woven ladder.
  for (let j = 0; j < 4; j++) {
    const rim = (u, v, d = 0) => {
      const t = mix(0.9 + 0.062 * j, turn - 0.9 - 0.062 * j, u)
      const fall = j + v
      const r = 125 + fall * 9 + 3.4 * v + d
      return p(
        r * Math.sin(t),
        1701 - 40 * fall + (9 + 7 * fall) * Math.cos(t),
        -(r + 24) * Math.cos(t),
      )
    }
    g.grid(enamel, 28, 2, (u, v) => rim(u, v))
    g.grid(pants, 28, 1, (u, v) => rim(u, 0.76 + 0.24 * v, 2))
    g.cord(
      j === 3 ? gold : trim,
      2.8,
      arc(28, (u) => rim(u, 1, 3)),
      4,
    )
    for (let i = 0; i < 12; i++) {
      const q = (i + 0.5) / 12
      g.grid(i % 3 === 1 ? trim : pants, 1, 2, (u, v) =>
        rim(q + 0.016 * (u - 0.5) + 0.012 * v * (j % 2 ? -1 : 1), 0.1 + 0.91 * v, 4),
      )
    }
  }
  for (const s of sides) {
    const face = (x, y, d = 0) => p(s * (122 + x), 1646 + y, -83 + x * 0.26 - y * 0.21 - d)
    const outline = [
      [-34, -28],
      [-34, 16],
      [9, 51],
      [50, 51],
      [48, 10],
      [19, -24],
      [-34, -28],
    ]
    g.polygon(pants, outline.slice(0, -1), face)
    g.cord(
      gold,
      3.9,
      outline.map(([x, y]) => face(x, y)),
    )
    crest(g, (a, b, d) => face(a + 5, b + 10, d), 23, 12)
    // A gently faceted, crescent-shaped gold front crest. Its backs and
    // edges are solid, also in the turntable's rear three-quarter view.
    const horn = (u, v, back = 0) => {
      const h = 1721 + 147 * u ** 1.75
      return p(
        s * 156 * u,
        h + v * (53 - 52 * u),
        -162 + 77 * u * u - 11 * Math.sin(v * Math.PI) * (1 - u) + back,
      )
    }
    g.grid(gold, 13, 4, (u, v) => horn(u, v))
    g.grid(trim, 13, 1, (u, v) => horn(u, v, 8))
    for (const e of [0, 1]) g.grid(lacquer, 13, 1, (u, v) => horn(u, e, v * 8))
    g.cord(lacquer, 3.2, [p(s * 122, 1629, -70), p(s * 86, 1586, -88), p(s * 50, 1537, -85)])
  }
  g.stud(ink, p(0, 1735, -133), [0, 0, -1], 40, 47, 20)
  crest(g, (u, v, d) => p(u, 1735 + v, -181 - d), 33)
}

function mask(g) {
  // The half mask rises at the cheeks, clear of the eyes. Intentional
  // gaps between the cheek plates and the visor show the face beneath.
  const face = (u, v, d = 0) => {
    const a = u * 2 - 1,
      w = 72 + 12 * v
    return [
      9 + a * w,
      1511 + 22 * a * a + v * (78 + 13 * a * a),
      -155 - 45 * v + (46 + 28 * v) * a * a - d,
    ]
  }
  g.grid(pants, 16, 5, (u, v) => face(u, v))
  g.cord(
    lacquer,
    3,
    arc(16, (u) => face(u, 1)),
  )
  g.cord(
    ink,
    4,
    arc(16, (u) => face(u, 0)),
  )
  for (const s of sides) {
    g.grid(enamel, 6, 2, (u, v) => face(0.5 + s * (0.13 + 0.35 * u), 0.67 + 0.21 * u + v * 0.07, 3))
    g.grid(trim, 4, 1, (u, v) => face(0.5 + s * (0.21 + 0.23 * u), 0.14 + 0.23 * u + v * 0.055, 3))
    g.stud(gold, face(0.5 + s * 0.45, 0.48), [s * 0.5, 0, -1], 5, 6, 8)
  }
  for (let i = -2; i <= 2; i++) {
    g.grid(ink, 1, 2, (u, v) => face(0.5 + i * 0.068 + (u - 0.5) * 0.035, 0.25 + 0.29 * v, 2))
  }
}

function cuirass(g) {
  const coat = cut([
    [1066, -5, -3, 184, 157, 0.06],
    [1110, -4, -11, 169, 142, 0.08],
    [1165, 0, -34, 151, 139, 0.1],
    [1220, 2, -51, 159, 156, 0.11],
    [1278, 4, -56, 173, 164, 0.14],
    [1342, 8, -43, 186, 164, 0.19],
    [1400, 8, -27, 196, 152, 0.23],
    [1440, 9, -27, 207, 135, 0.22],
    [1478, 8, -30, 179, 116, 0.21],
    [1501, 8, -36, 136, 99, 0.16],
    [1520, 8, -42, 88, 79, 0.11],
    [1522, 8, -45, 72, 68, 0.09],
  ])
  g.loft(pants, coat, 32)
  g.cord(
    lacquer,
    3.5,
    arc(32, (u) => coat.around(turn * u, 1518, 2)),
  )
  // Rounded shoulder ties bridge the cuirass and the moving armoured sleeve.
  for (const s of sides) {
    const tie = (u, v, d = 0) => {
      const t = 0.62 + u * 1.74
      return coat.around(
        t * s,
        1447 + 38 * v + 8 * Math.sin(u * Math.PI),
        5 + 6 * Math.sin(v * Math.PI) + d,
      )
    }
    g.grid(enamel, 14, 4, (u, v) => tie(u, v))
    g.cord(
      gold,
      3,
      arc(14, (u) => tie(u, 0.1, 2)),
      5,
    )
    g.cord(
      trim,
      3,
      arc(14, (u) => tie(u, 0.89, 2)),
      5,
    )
  }
  // The two folded lapels cross beneath the collar.
  for (const s of sides) {
    const lapel = (u, v, d = 0) =>
      coat.face()(s * (72 + 24 * u - 96 * v), 1505 - 82 * v, 5 + d + (s > 0 ? 5 : 0))
    g.grid(hem, 3, 8, (u, v) => lapel(u, v, 3 * Math.sin(Math.PI * u)))
    g.cord(
      lacquer,
      3,
      arc(8, (v) => lapel(0, v, 3)),
    )
  }
  for (const back of [false, true]) {
    const sign = back ? 1 : -1
    function layer(u, h, d = 0) {
      const t = (u - 0.5) * 2.99
      return coat.around((back ? Math.PI : 0) + t, h + 23 * Math.sin(t) ** 2, d)
    }
    for (let row = 0; row < 4; row++) {
      const strip = (u, v, d = 0) => layer(u, 1102 + row * 54 + v * 54, 8 * (1 - v) + d)
      g.grid(enamel, 24, 2, (u, v) => strip(u, v))
      g.grid(pants, 24, 1, (u, v) => strip(u, v * 0.26, 3))
      g.cord(
        row === 0 ? gold : trim,
        2.9,
        arc(24, (u) => strip(u, 0, 4)),
        4,
      )
      for (let i = 0; i < 14; i++) {
        const t = (i + 0.5) / 14
        g.grid(i % 4 === 0 ? trim : pants, 1, 2, (u, v) =>
          strip(t + (u - 0.5) * 0.012 + 0.012 * v * (row % 2 ? -1 : 1), 0.19 + 0.75 * v, 5),
        )
      }
    }
    const bib = (u, v, d = 0) => {
      const width = 0.93 - 0.31 * v * v
      const scallop = 101 + 17 * Math.sin(Math.PI * u) ** 2 - 15 * Math.sin(Math.PI * u) ** 12
      return layer(0.5 + width * (u - 0.5), 1318 + v * scallop, 4 + d)
    }
    g.grid(enamel, 24, 5, (u, v) => bib(u, v))
    g.cord(
      trim,
      4,
      arc(24, (u) => bib(u, 0.95, 3)),
    )
    g.cord(
      gold,
      3,
      arc(24, (u) => bib(u, 0.09, 3)),
    )
    for (const edge of [0, 1]) {
      g.cord(
        pants,
        6,
        arc(10, (v) => bib(edge, v, 1)),
        5,
      )
      g.grid(pants, 1, 10, (u, v) => bib(edge, v, -20 * u))
    }
    const project = coat.face(back)
    crest(g, (a, b, d) => project(a, 1374 + b, 9 + d), back ? 43 : 36)
    for (const s of sides) {
      g.grid(enamel, 3, 7, (u, v) => project(s * (84 + 26 * u - 11 * v), 1416 + 82 * v, 7))
      g.cord(
        gold,
        4,
        arc(8, (v) => project(s * (84 - 11 * v), 1416 + 82 * v, 8)),
      )
      g.cord(
        ink,
        14,
        arc(7, (u) => project(s * (96 + 20 * u), 1416 - 110 * u, 5)),
      )
      g.cord(
        enamel,
        9,
        arc(7, (u) => project(s * (96 + 20 * u), 1416 - 110 * u, 13)),
      )
      g.stud(gold, project(s * 109, 1346, 16), [s * sign * 0.3, 0, sign], 12, 7)
    }
  }
}

// A sleeve-mounted sode follows the upper arm instead of hovering over
// the ribs when the player changes grips or raises both arms in victory.
function shoulder(g, pose, side) {
  const s = side === 'Left' ? -1 : 1
  const map = frame(pose[side + 'Arm'], pose[side + 'ForeArm'])
  const pad = [
    [-0.3, 2],
    [-0.26, 42],
    [-0.18, 73],
    [0.07, 88],
    [0.29, 85],
    [0.48, 80],
    [0.67, 71],
    [0.73, 55],
  ]
  g.grid(
    pants,
    16,
    pad.length - 1,
    (u, v, i, j) => {
      const [t, r] = pad[j]
      return map(t, r * Math.cos(u * turn), r * Math.sin(u * turn) - 11)
    },
    true,
  )
  for (let row = 0; row < 4; row++) {
    const lath = (u, v, d = 0) => {
      const t = (u - 0.5) * (2.99 + 0.06 * row)
      const h = row + v
      const r = 94 - 2 * row + 8 * v + d - 25 * Math.max(0, 1 - h) ** 2 - 7 * Math.sin(t) ** 2
      return map(
        -0.275 + h * 0.226 + 0.075 * Math.sin(t) ** 2,
        s * r * Math.cos(t),
        r * Math.sin(t) - 11,
      )
    }
    g.grid(enamel, 12, 4, (u, v) => lath(u, v))
    g.grid(pants, 12, 1, (u, v) => lath(u, 1, -32 * v))
    for (const end of [0, 1]) g.grid(pants, 2, 1, (u, v) => lath(end, u, -28 * v))
    g.grid(pants, 12, 1, (u, v) => lath(u, 0.76 + 0.24 * v, 2))
    g.cord(
      row === 3 ? gold : trim,
      3,
      arc(12, (u) => lath(u, 1, 3)),
      5,
    )
    for (const edge of [0, 1])
      g.cord(
        gold,
        3.4,
        arc(4, (v) => lath(edge, v)),
        5,
      )
    for (let i = 0; i < 8; i++)
      g.grid(i % 3 === 0 ? trim : pants, 1, 2, (u, v) =>
        lath((i + 0.5) / 8 + (u - 0.5) * 0.03 + 0.031 * v * (row % 2 ? 1 : -1), 0.06 + v * 0.88, 4),
      )
    if (row === 0) {
      g.grid(pants, 12, 1, (u, v) => lath(u, 0, -49 * v))
      g.cord(
        gold,
        4,
        arc(12, (u) => lath(u, 0, 2)),
      )
    }
  }
}

function sash(g) {
  const belt = cut([
    [1015, -5, 2, 201, 151, 0.03],
    [1035, -5, 2, 207, 165, 0.03],
    [1072, -6, 2, 191, 158, 0.03],
    [1100, -5, 1, 176, 145, 0.03],
    [1120, -5, -2, 161, 141, 0.03],
  ])
  g.loft(pants, belt)
  for (const y of [1035, 1054, 1073]) {
    g.cord(
      trim,
      3.6,
      arc(28, (u) => belt.around(turn * u, y + 6 * Math.sin(turn * u), 3)),
      5,
    )
  }
  const knot = (a, b, d) => belt.face()(a, 1057 + b, 13 + d)
  for (const s of sides) {
    g.cord(
      enamel,
      8,
      arc(12, (v) => knot(s * (20 + 26 * Math.cos(v * turn)), 17 * Math.sin(v * turn), 3)),
    )
    g.cord(shirt, 6, [knot(s * 8, 1, 4), [s * 23, 1000, -208], [s * 49, 971, -189]])
  }
  crest(g, knot, 19, 12)
}

function blade(g) {
  const guard = [-259, 1003, -155],
    tip = [-288, 695, 443]
  const axis = frame(guard, tip)
  const line = (u, r = 0, d = 0) => axis(u, r, d + 54 * u * u)
  const sleeve = (tone, a, b, w, h) => {
    g.grid(
      tone,
      10,
      b - a > 0.1 ? 8 : 1,
      (u, v) => line(mix(a, b, v), w * Math.sin(u * turn), h * Math.cos(u * turn)),
      true,
    )
  }
  sleeve(pants, 0, 1, 15, 24)
  sleeve(gold, 0.967, 1.005, 17, 26)
  sleeve(lacquer, 0.01, 0.064, 17, 27)
  for (const t of [0.105, 0.158, 0.213]) sleeve(enamel, t, t + 0.033, 19, 29)
  for (const s of sides)
    g.cord(
      trim,
      2.1,
      arc(10, (t) => line(t, s * 14, 1)),
      4,
    )
  sleeve(ink, -0.315, 0, 14, 20)
  for (let j = 0; j < 10; j++) {
    for (const s of sides) {
      g.grid(
        shirt,
        8,
        1,
        (u, v) =>
          line(
            -0.316 + j * 0.03 + u * 0.031 + v * 0.012,
            16 * Math.sin(s * u * turn),
            22 * Math.cos(s * u * turn),
          ),
        true,
      )
    }
  }
  sleeve(gold, -0.325, -0.303, 17, 24)
  const normal = guard.map((x, i) => x - tip[i])
  g.stud(
    gold,
    line(1),
    normal.map((v) => -v),
    22,
    6,
  )
  g.stud(gold, line(-0.32), normal, 20, 7)
  g.stud(ink, guard, normal, 53, 12, 22)
  g.stud(gold, line(-0.016), normal, 49, 6, 22)
  g.stud(pants, line(-0.02), normal, 40, 8, 22)
  g.cord(pants, 9, [line(0.13), [-228, 1000, -58], [-187, 1047, -38]])
  g.cord(enamel, 6, [line(0.118), [-236, 914, -44], line(0.192), [-274, 858, 8]])
}

export function armor(part, pose) {
  const torso = part('Torso')
  helmet(torso)
  mask(torso)
  cuirass(torso)
  for (const side of ['Left', 'Right']) shoulder(part(side + 'Arm'), pose, side)
  sash(torso)
  blade(part('Pelvis'))
}
