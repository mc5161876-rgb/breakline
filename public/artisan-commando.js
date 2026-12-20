import {
  arc,
  band,
  cut,
  frame,
  hem,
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

// Chamfered radio cases, optics carriage and belt hardware. Construction
// points are relative to the centre of the case, even on an angled strap.
function casework(g, tone, [x, y, z], w, h, d, yaw = 0, c = 5) {
  const a = w / 2,
    b = h / 2
  c = Math.min(c, a * 0.8, b * 0.8)
  const ring = [
    [-a, -b + c],
    [-a + c, -b],
    [a - c, -b],
    [a, -b + c],
    [a, b - c],
    [a - c, b],
    [-a + c, b],
    [-a, b - c],
  ]
  const pt = (u, v, q) => [
    x + u * Math.cos(yaw) - q * Math.sin(yaw),
    y + v,
    z + q * Math.cos(yaw) + u * Math.sin(yaw),
  ]
  g.grid(
    tone,
    8,
    5,
    (u, v, i, j) => {
      const s = [0, 0.91, 1, 1, 0.91, 0][j]
      return pt(ring[i][0] * s, ring[i][1] * s, [-0.5, -0.5, -0.41, 0.41, 0.5, 0.5][j] * d)
    },
    true,
  )
  return pt
}

function optics(g, cx, female) {
  const h = female ? 1754 : 1736
  const z = female ? -219 : -239
  // Both tubes are parked on the forehead. Their raised line and tenon
  // leave the small eye aperture clear from either side.
  casework(g, ink, [cx, h - 16, z], 63, 67, 47, 0, 8)
  casework(g, hem, [cx, h, z - 21], 129, 29, 34)
  casework(g, shirt, [cx, h + 22, z - 33], 26, 41, 20)
  casework(g, trim, [cx, h + 24, z - 45], 13, 5, 5)
  for (const s of sides) {
    const x = cx + s * 48
    const a = [x, h - 7, z + 16],
      b = [x + s * 2, h + 16, z - 84],
      axis = frame(a, b)
    const direction = b.map((v, i) => v - a[i])
    const barrel = [
      [ink, 0, 0.18, 31, 32],
      [hem, 0.18, 0.29, 35, 35],
      [ink, 0.29, 0.53, 29, 28],
      [shirt, 0.53, 0.62, 31, 32],
      [hem, 0.62, 0.86, 35, 35],
      [ink, 0.86, 0.99, 36, 36],
    ]
    for (const [tone, t, u, r0, r1] of barrel) band(g, axis, tone, t, u, r0, r1, 16)
    g.stud(ink, axis(0.97), direction, 36, 6, 20)
    g.stud(silver, axis(1.02), direction, 28, 3, 20)
    g.stud(pants, axis(1.04), direction, 25, 3, 20)
    g.grid(
      lens,
      18,
      4,
      (u, v) =>
        axis(1.13 - 0.051 * v * v, 21 * v * Math.cos(turn * u), 21 * v * Math.sin(turn * u)),
      true,
    )
    for (let i = 0; i < 12; i++) {
      const t = (i * turn) / 12
      const cord = (u) => axis(u, 35 * Math.cos(t), 35 * Math.sin(t))
      g.cord(i === 3 ? trim : ink, 2.2, [cord(0.65), cord(0.82)], 4)
    }
    g.stud(hem, axis(0.48, s * 25, 0), [s, 0, 0], 12, 12, 10)
    g.stud(ink, axis(0.48, s * 35, 0), [s, 0, 0], 8, 5, 8)
    g.cord(ink, 4, [
      [x, h + 9, z - 10],
      [x + s * 17, h + 24, z + 19],
      [x + s * 45, h - 13, z + 56],
      [x + s * 46, female ? 1705 : 1697, z + 66],
    ])
  }
}

function cover(g, female) {
  const x = female ? 19 : 29
  const shift = female ? 9 : 0
  const cloth = cut([
    [1452, x, -56, 103, 95],
    [1481, x, -72, 103, 122],
    [1518, x, -86, 99, 129],
    [1540, x, -91, 98, 133],
    [1576, x, -99, 99, 131],
    [1606, x, -100, 99, 131],
    [1620, x, -97, 101, 130],
    [1638, x, -91, 101, 119],
    [1664, x, -87, 103, 106],
    [1690, x, -87, 105, 100],
  ])
  const point = (u, v, d = 0) => {
    const t = turn * u,
      c = Math.cos(t)
    const eye = Math.max(0, Math.min(1, (c - 0.66) / 0.15))
    const top = 1686 - eye * (73 - 14 * Math.pow(Math.max(c, 0), 24))
    const h = mix(1456, top, v)
    const [a, b, q] = cloth.around(t, h, d + 3 * Math.sin(v * 20) * Math.max(0, 1 - v * 2))
    return [a, b + shift, q + (female ? 10 : 0)]
  }
  g.grid(ink, 38, 12, (u, v) => point(u, v), true)
  g.cord(
    hem,
    3.1,
    arc(38, (u) => point(u, 1)),
    5,
  )
  // Curved flatlock seams and a perforated mouth panel.
  for (const s of sides) {
    g.cord(
      hem,
      2.3,
      arc(9, (t) => point(s * (0.063 + 0.094 * t), 1 - 0.68 * t, 3)),
      5,
    )
    for (let i = 0; i < 3; i++) {
      g.grid(hem, 4, 1, (u, v) =>
        point(s * (0.017 + u * 0.062), 0.44 + 0.085 * i + v * 0.031 + 0.067 * u, 2.8),
      )
    }
  }
  for (const side of sides) {
    const p = (u, h, z) => [x + side * u, h + shift, z + (female ? 14 : 0)]
    // Comms headset with a separate cushion, shell, yoke and switch.
    g.ball(ink, p(106, 1610, -75), 32, 65, 51, 12)
    g.ball(shirt, p(122, 1610, -75), 27, 57, 45, 14)
    g.stud(hem, p(142, 1610, -75), [side, 0, 0], 31, 10, 16)
    g.stud(ink, p(151, 1610, -75), [side, 0, 0], 24, 6, 16)
    g.stud(trim, p(155, 1610, -75), [side, 0, 0], 9, 4, 12)
    g.cord(hem, 6, [p(141, 1622, -112), p(139, 1655, -98), p(134, 1676, -69), p(117, 1699, -76)])
    g.cord(ink, 4, [
      p(122, 1566, -61),
      p(122, 1541, -56),
      p(104, 1520, -45),
      p(106, 1482, -22),
      p(96, 1451, -16),
    ])
    const strap = (t, u, d = 0) => [
      x + side * ((female ? 130 : 123) + d) * Math.sin(t),
      1681 + shift + u * 26,
      (female ? -87 : -101) -
        ((female ? 135 : 139) - 13 * Math.max(0, -Math.cos(t)) + d) * Math.cos(t),
    ]
    g.grid(pants, 14, 1, (u, v) => strap(mix(0, Math.PI, u), v, 6))
    for (const v of [0, 1]) g.grid(ink, 14, 1, (u, q) => strap(Math.PI * u, v, 6 - q * 22))
    for (const t of [1.01, 1.16, 1.31])
      g.grid(trim, 1, 1, (u, v) => strap(t + 0.034 * u, v * 0.59 + 0.2, 8))
  }
  const mouth = [x + 23, 1576 + shift, female ? -229 : -239]
  g.cord(ink, 4.6, [
    [x + 151, 1599 + shift, -84],
    [x + 143, 1575 + shift, -131],
    [x + 108, 1556 + shift, -198],
    [x + 69, 1562 + shift, -224],
    mouth,
  ])
  g.ball(hem, mouth, 25, 12, 13, 12, 5)
  g.cord(ink, 3.4, [
    mouth.map((v, i) => v + [18, 4, -10][i]),
    mouth.map((v, i) => v + [-16, 4, -10][i]),
  ])
  optics(g, x, female)
}

function chest(g, female) {
  const cover = cut([
    [1046, 6, -21, 214, 215, 0.085],
    [1094, 9, -24, 235, 231, 0.083],
    [1156, 10, -19, 241, 244, 0.084],
    [1245, 11, -16, 231, 250, 0.093],
    [1273, 9, -24, 230, 231, 0.12],
    [1357, 10, -36, 225, 213, 0.15],
    [1406, 11, -37, 221, 192, 0.2],
    [1456, 11, -38, 215, 171, 0.25],
    [1491, 10, -37, 176, 147, 0.25],
    [1525, 10, -45, 127, 124, 0.23],
  ])
  const face = cover.face()
  // Curved ceramic insert, webbing slots and elastic magazine retainers.
  const plate = (u, v, d = 0) => face((2 * u - 1) * (172 - 41 * v * v), 1232 + v * 184, d)
  g.grid(shade, 17, 7, (u, v) => plate(u, v))
  for (const s of [0, 1]) g.grid(ink, 2, 7, (u, v) => plate(s, v, -78 * u))
  for (const j of [0, 1]) g.grid(ink, 17, 1, (u, v) => plate(u, j, -82 * v))
  for (let j = 0; j < 4; j++) {
    const y = 0.11 + j * 0.224
    g.grid(ink, 17, 1, (u, v) => plate(u, y + v * 0.158, 3.3))
    g.grid(hem, 17, 1, (u, v) => plate(u, y + v * 0.118, 5))
    for (let i = 0; i < 7; i++)
      g.grid(pants, 1, 1, (u, v) => plate((i + 0.42 + u * 0.19) / 7, y + v * 0.131, 6))
  }
  // Hook-and-loop patch with two embroidered broken chevrons.
  const insignia = (u, v, d = 0) => face(-31 + u, 1365 + v, d)
  g.grid(ink, 7, 3, (u, v) => insignia((u - 0.5) * 102, (v - 0.5) * 73, 9))
  for (const s of sides)
    for (const h of [3, 24]) {
      g.grid(trim, 4, 1, (u, v) => insignia(s * u * 35, h - u * 17 - v * 8, 11))
    }
  for (const t of [-0.49, 0, 0.49]) {
    const pocket = (u, v, d = 0) => cover.around(t + (u - 0.5) * 0.44, 1072 + v * 164, d)
    g.grid(ink, 7, 6, (u, v) => pocket(u, v))
    for (const end of [0, 1]) {
      g.grid(pants, 1, 6, (u, v) => pocket(end, v, -62 * u))
      g.grid(hem, 7, 1, (u, v) => pocket(u, end, -61 * v))
    }
    g.grid(hem, 7, 3, (u, v) => pocket(u, 0.47 + v * 0.53, 6))
    g.cord(
      pants,
      3,
      arc(7, (u) => pocket(u, 0.47, 7)),
      5,
    )
    g.grid(shade, 3, 5, (u, v) => pocket(0.39 + 0.22 * u, 0.25 + v * 0.72, 10))
    g.stud(silver, pocket(0.5, 0.36, 9), [Math.sin(t), 0, -Math.cos(t)], 6, 4, 10)
    g.grid(trim, 2, 1, (u, v) => pocket(0.42 + 0.15 * u, 0.78 + 0.043 * v, 11))
  }
  for (const s of sides) {
    const rise = female ? 112 : 127
    const strap = (u, v, d = 0) => face(s * (112 + 40 * u - 29 * v), 1370 + rise * v, d)
    g.grid(pants, 3, 7, (u, v) => strap(u, v))
    for (const j of [0, 1]) g.grid(hem, 1, 7, (u, v) => strap(j, v, -40 * u))
    const roll = (u, v, d = 0) => {
      const [x, y, z] = strap(u, 1)
      return [
        x + s * 20 * v,
        y + (female ? 8 : 15) * Math.sin(v * Math.PI) - 44 * v * v + d,
        z + v * ((female ? 65 : 101) - z),
      ]
    }
    g.grid(pants, 4, 7, (u, v) => roll(u, v))
    for (const j of [0, 1]) g.grid(hem, 1, 7, (u, v) => roll(j, v, -42 * u))
    // Fold the webbing back under the carrier where the two packs differ in depth.
    g.grid(hem, 4, 2, (u, v) => {
      const [x, y, z] = roll(u, 1)
      return [x - s * 29 * v, y - 67 * v, z - 24 * v]
    })
    for (const t of [0.17, 0.33, 0.77]) g.grid(hem, 3, 1, (u, v) => strap(u, t + 0.091 * v, 4))
    g.grid(trim, 3, 1, (u, v) => strap(u, 0.65 + 0.038 * v, 4))
  }
  // Handset and coiled lead on the non-firing side.
  const radio = casework(g, ink, face(112, 1344, 17), 69, 102, 48, -0.38, 8)
  const mic = (u, v, d = 0) => radio(u, v, -25 - d)
  for (let j = 0; j < 5; j++) g.cord(hem, 3, [mic(-22, 7 * j), mic(22, 7 * j)], 5)
  casework(g, hem, mic(0, -24), 46, 24, 8, -0.38)
  casework(g, trim, mic(0, -24, 5), 25, 5, 4, -0.38)
  g.stud(hem, radio(-14, 43, 0), [0, 1, 0], 11, 15)
  g.cord(ink, 5, [radio(18, 37, 0), [-91, 1430, -216], [-92, 1473, -177], [-94, 1500, -92]])
  const rear = female ? 139 : 239
  casework(g, hem, [8, 1304, rear - 40], 158, 186, 77, 0, 9)
  casework(g, pants, [8, 1304, rear], 159, 189, 48, 0, 11)
  const flap = casework(g, shirt, [8, 1353, rear + 28], 162, 89, 24)
  for (const s of sides) {
    casework(g, hem, flap(s * 44, -57, 17), 29, 163, 12)
    casework(g, ink, flap(s * 44, -83, 23), 36, 39, 12)
    casework(g, trim, flap(s * 44, -86, 30), 24, 7, 6)
  }
  // Flexible aerial, tucked against the pack instead of sticking above the head.
  g.cord(ink, 8, [
    [86, 1314, rear - 9],
    [96, 1380, rear],
    [118, 1502, rear - 42],
  ])
  g.cord(hem, 4, [
    [118, 1502, rear - 42],
    [169, 1630, rear - 78],
  ])
  g.ball(trim, [169, 1630, rear - 78], 6, 9, 6, 8, 4)
}

export function commando(part, pose, female) {
  const torso = part('Torso')
  cover(torso, female)
  chest(torso, female)
  for (const side of ['Left', 'Right']) {
    const arm = part(side + 'Arm')
    const axis = frame(pose[side + 'Arm'], pose[side + 'ForeArm'])
    const left = side === 'Left'
    const map = (t, u, v) => axis(t, u + (left ? -6 : 2), v - (female ? 6 : 18))
    const w = female ? 69 : 87
    band(arm, map, ink, 0.714, 0.874, w, w - 5)
    band(arm, map, hem, 0.734, 0.841, w + 1, w - 2)
    band(arm, map, trim, 0.757, 0.781, w + 2)
    band(arm, map, ink, 0.714, 0.714, w, 38)
    band(arm, map, ink, 0.874, 0.874, w - 5, 38)
    // A fluted shell over the outer elbow. The rim tucks
    // underneath the armband, leaving the inner arm free to bend.
    const pad = (u, v, d = 0) => {
      const t = 0.968 + v * 0.155
      const a = -0.86 + u * (0.89 - 0.17 * v * v)
      const r = w + 7 - 12 * v * v - 9 * u * u + d
      return map(t, (left ? -1 : 1) * Math.cos(a) * r, Math.sin(a) * r)
    }
    arm.grid(ink, 10, 5, (u, v) => pad(2 * u - 1, 2 * v - 1))
    for (const s of sides) {
      arm.grid(ink, 10, 1, (u, v) => pad(2 * u - 1, s, -27 * v))
      arm.grid(ink, 1, 5, (u, v) => pad(s, 2 * v - 1, -27 * u))
    }
    arm.grid(hem, 9, 5, (u, v) => pad(1.7 * u - 0.85, 1.58 * v - 0.79, 3))
    for (const v of [-0.49, -0.07, 0.35])
      arm.grid(pants, 7, 1, (u, q) => pad(1.18 * u - 0.59, v + 0.14 * q, 6))
  }
}
