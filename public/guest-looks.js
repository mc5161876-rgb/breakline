import { Color } from './three.js'
import { kicks } from './street-kicks.js'
import { pieces, lock, noise, piping, tab } from './costume.js'
import { arc, cut, frame, mix, turn, sides } from './street-tailor.js'

// Costume details drawn from the six supplied front and three-quarter
// references. No photo, video texture or face sprite is loaded by the game.
function liveColors({ shirt, pants, trim }) {
  return [
    0x111116,
    0x261e22,
    shirt,
    new Color(shirt).multiplyScalar(0.43),
    new Color(shirt).lerp(new Color(0xe3e3db), 0.07),
    trim,
    pants,
    0x45444a,
    0x7e7b82,
    0xbbb2a4,
    0xcc152e,
    0x252026,
    0x0c0b12,
    0x211b23,
    0x16131a,
    0x282327,
    0xfb2336,
  ]
}

function blackHair(g) {
  const rnd = noise(112)
  const x = 7
  g.ball(12, [x, 1720, -100], 99, 79, 114, 23, 14)
  g.ball(12, [x, 1634, -23], 107, 132, 65, 18, 12)
  for (let j = 0; j < 22; j++) {
    const a = (j - 10.5) * 0.134,
      sin = Math.sin(a),
      cos = Math.cos(a)
    const length = 1471 + 40 * rnd() + 15 * sin * sin
    const wave = (rnd() - 0.5) * 19
    lock(
      g,
      [14, 12, 13, 12][j % 4],
      [
        [x + 73 * sin, 1742, -94 + 80 * cos],
        [x + 96 * sin, 1690, -83 + 100 * cos],
        [x + 96 * sin - wave, 1611, -80 + 121 * cos],
        [x + 108 * sin + wave, 1552, -78 + 124 * cos],
        [x + 106 * sin, 1518, -63 + cos * 120],
        [x + 123 * sin - wave, length, -57 + cos * 110],
      ],
      20 + rnd() * 6,
      10,
      [sin, 0, cos],
      11,
      6,
    )
  }
  // Windblown waves laid over the crown, then a shorter set that
  // twists across the brow. The two sides break in opposite directions.
  g.ball(12, [x, 1730, -148], 83, 49, 62, 22, 12)
  for (let i = 0; i < 11; i++) {
    const z = -102 - i * 8,
      h = Math.sin(i * 0.41) * 8
    const wave = [
      [x - 78, 1704, z + 25],
      [x - 75, 1744 + h, z + 8],
      [x - 37, 1777 + h, z + 7],
      [x + 7, 1783 - i * 2, z],
      [x + 54, 1776 - i * 2, z + 6],
      [x + 74, 1741 - i * 2, z + 17],
      [x + 86, 1702 - i * 2, z + 33],
    ]
    lock(g, i % 3 ? 12 : 14, wave, 24, 16, [0, 1, 0], 15, 7)
  }
  for (let i = 0; i < 10; i++) {
    const start = (i - 5) * 14
    const spin = (i % 3 === 0 ? -1 : 1) * (0.35 + rnd() * 0.62)
    const crest = 1741 + 31 * rnd() - start * 0.07
    const lift = 5 + 17 * rnd()
    const side = Math.sqrt(1 - (start / 94) ** 2)
    const depth = -156 - 50 * side
    const curve = [
      [x + start - 15 * spin, crest - 13, depth + 33],
      [x + start + 3 * spin, crest + 5, depth + 17],
      [x + start + 23 * spin, crest - 10, depth],
      [x + start + 15 * spin, 1721 + lift * 0.36, depth - 3],
      [x + start - 3 * spin, 1709, depth - 3],
      [x + start - spin * 6, 1698 + lift * 0.23, depth - 2],
      [x + start + 2 * spin, 1668 + lift, depth + 1],
    ]
    lock(g, i % 2 ? 14 : 12, curve, 20 - rnd() * 7, 12, [0, 0, -1], 15, 7)
    for (let j = 0; j < 2; j++) {
      const sweep = curve.map(([a, b, c], k) => [
        a + (j * 7 - 3) + 2 * Math.sin(3 * k),
        b + (j === 1 ? 4 : -3),
        c - 10,
      ])
      lock(g, j === 0 ? 13 : 12, sweep, 3.3, 3.7, [0, 0, -1], 17, 4)
    }
  }
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const z = -126 - i * 12
      const lift = 13 * rnd()
      lock(
        g,
        i % 3 ? 12 : 14,
        [
          [x + 26 * s, 1750, z + 5],
          [x + 68 * s, 1771 + lift, z],
          [x + 90 * s, 1745 + lift, z - 3],
          [x + 86 * s, 1722, z + 10],
          [x + 102 * s, 1666 + lift, z + 31],
        ],
        23,
        15,
        [s, 0, -0.34],
        12,
        7,
      )
    }
    // Soft diagonal sweep over the crown breaks the part between the
    // shorter curls and the arch of the headset.
    for (let i = 0; i < 4; i++) {
      const y = 1781 + i * 4
      lock(
        g,
        i % 2 ? 12 : 14,
        [
          [x - 39 * s, y - 28, -169],
          [x - 7 * s, y - 4, -182 + 7 * i],
          [x + 30 * s, y - 5, -185 + 7 * i],
          [x + 59 * s, y - 16, -173 + 6 * i],
          [x + 83 * s, y - 54, -173 + 6 * i],
        ],
        12,
        11,
        [0, 0.7, -0.7],
        13,
        6,
      )
    }
    // The moustache turns down below the lip on both sides.
    for (let i = 0; i < 7; i++) {
      const off = i - 3
      lock(
        g,
        i % 2 ? 14 : 12,
        [
          [x, 1603 + off, -203],
          [x + s * 12, 1602 + off * 1.7, -201 - off * 0.3],
          [x + s * 26, 1595 + off * 1.9, -194 - off * 0.42],
          [x + s * (33 + off), 1582, -186 + off * 0.72],
          [x + s * (37 + off), 1557 + rnd() * 13, -177 + off * 0.9],
        ],
        6.1,
        6,
        [0, 0, -1],
        8,
        5,
      )
    }
  }
}

function broadcast(g) {
  blackHair(g)
  const x = 7
  // Bent sports visor with a swept-out nose bridge and a raised gasket.
  const lens = (t, h, offset = 0) => {
    const a = t * 1.24
    const nose = Math.exp(-t * t * 28)
    const top = 1686 - 11 * Math.abs(t) + 5 * nose
    const bottom = 1628 + 7 * Math.abs(t) + 18 * nose - 5 * Math.sin(Math.PI * Math.abs(t))
    return [
      x + 92 * Math.sin(a),
      mix(bottom, top, h),
      -134 - 86 * Math.cos(a) + 5 * (h - 0.5) - offset,
    ]
  }
  g.grid(10, 36, 5, (u, v) => lens(u * 2 - 1, v))
  g.grid(0, 32, 1, (u, v) => lens(u * 2 - 1, 0, -9 * v))
  for (const h of [0, 1]) {
    g.cord(
      0,
      h ? 4 : 2.2,
      arc(36, (t) => lens(t * 2 - 1, h)),
    )
    if (h)
      g.cord(
        4,
        1,
        arc(36, (t) => lens(t * 2 - 1, h, -2)),
      )
  }
  for (const s of sides) {
    g.cord(0, 4.4, [lens(s, 0), lens(s, 1), [x + 96 * s, 1676, -144], [x + 99 * s, 1665, -99]])
    g.stud(8, [x + 84 * s, 1669, -167], [s, 0, -0.44], 3, 5)
    // Elliptical ear cushions, bevelled cups and the slim outer ring.
    g.ball(0, [x + 100 * s, 1649, -93], 33, 65, 55, 16, 10)
    g.stud(2, [x + 113 * s, 1650, -96], [s, 0, 0], 50, 28, 20)
    g.stud(1, [x + 137 * s, 1650, -96], [s, 0, 0], 44, 10, 20)
    g.stud(0, [x + 145 * s, 1650, -96], [s, 0, 0], 37, 6, 20)
    g.cord(
      4,
      2,
      arc(24, (t) => [x + 151 * s, 1650 + 35 * Math.sin(t * turn), -96 + 35 * Math.cos(t * turn)]),
    )
    g.cord(2, 4, [
      [x + 153 * s, 1637, -109],
      [x + 153 * s, 1663, -99],
      [x + 153 * s, 1637, -84],
    ])
    g.cord(7, 6, [
      [x + 123 * s, 1671, -118],
      [x + 120 * s, 1710, -115],
      [x + 117 * s, 1739, -101],
    ])
    g.stud(8, [x + 123 * s, 1674, -118], [s, 0, 0], 7, 6)
  }
  for (const dz of [-16, -8, 0, 8, 16]) {
    g.cord(
      dz ? 0 : 2,
      6,
      arc(24, (t) => [
        x + 117 * Math.cos(Math.PI * t),
        1713 + 92 * Math.sin(Math.PI * t),
        -104 + dz,
      ]),
    )
  }
  piping(g, 0, 3.3, [
    [x + 128, 1614, -107],
    [x + 123, 1586, -153],
    [x + 107, 1567, -190],
    [x + 59, 1564, -225],
    [x + 42, 1564, -226],
  ])
  g.ball(1, [x + 42, 1564, -226], 20, 9, 10, 14)
  g.ball(16, [x + 50, 1564, -236], 2, 1.5, 1.5)
  // Webbed plate carrier, a raised centre, stepped shoulder straps, and
  // concentric bar tacks where the pouch straps are sewn to the front.
  const shell = cut([
    [1036, 2, -26, 144, 142, 0.15],
    [1046, 2, -27, 159, 144, 0.16],
    [1068, 2, -29, 171, 143, 0.17],
    [1148, 4, -32, 179, 148, 0.18],
    [1193, 5, -34, 180, 151, 0.18],
    [1246, 6, -39, 166, 159, 0.21],
    [1320, 13, -39, 158, 169, 0.23],
    [1372, 12, -38, 137, 168, 0.24],
    [1397, 12, -38, 119, 153, 0.24],
    [1404, 12, -39, 105, 130, 0.24],
  ])
  // Cut the sides of both plates back to the padded black cummerbund.
  // Both insert edges follow the narrowing armholes, including the bevel.
  g.loft(1, shell, 40)
  for (const center of [0, Math.PI]) {
    const arcWidths = [0.84, 0.91, 0.98, 0.98, 0.96, 0.89, 0.93, 1.04, 1.12, 1.1]
    const bib = (u, j) => {
      const h = shell.rows[j][0]
      const half = arcWidths[j]
      return shell.around(center + (2 * u - 1) * half, h, 3)
    }
    g.grid(2, 20, shell.rows.length - 1, (u, v, i, j) => bib(u, j))
    for (const edge of [0, 1]) {
      g.cord(
        3,
        3.8,
        shell.rows.map((row, j) => bib(edge, j)),
      )
      g.cord(
        4,
        1.7,
        shell.rows.map((row, j) => bib(edge ? 0.974 : 0.026, j)),
      )
    }
  }
  const face = shell.face()
  for (const h of [1042, 1392]) {
    g.cord(
      h === 1042 ? 1 : 3,
      5,
      arc(32, (u) => shell.around(u * turn, h, 2)),
    )
  }
  // These straps and the buckles share the same curved surface, even
  // where the vest narrows above the chest. The back uses the reverse axis.
  const panel = shell.face(true)
  for (const side of [face, panel]) {
    for (let row = 0; row < 3; row++) {
      const h = 1081 + row * 53
      for (let k = -2; k <= 2; k++) {
        tab(g, 3, side, k * 45, h, 43, 33, 6)
        tab(g, 2, side, k * 45, h + 2, 40, 24, 10)
      }
    }
    tab(g, 0, side, 0, 1303, 125, 55, 7, 6)
    tab(g, 7, side, 0, 1303, 115, 45, 11)
    tab(g, 0, side, 0, 1303, 110, 40, 15)
    for (let i = -1; i <= 1; i++) {
      const slash = (a, h, d) => side(a + (h - 1303) * 0.46, h, d)
      tab(g, i === 0 ? 4 : 8, slash, i * 20, 1303, 12, 28, 19, 1)
    }
  }
  for (const s of sides) {
    for (const height of [1081, 1134, 1187]) {
      g.grid(1, 14, 1, (u, v) =>
        shell.around((0.274 + 0.452 * u) * Math.PI * s, height + (v - 0.5) * 34, 3),
      )
      g.grid(3, 14, 1, (u, v) =>
        shell.around((0.274 + 0.452 * u) * Math.PI * s, height + (v - 0.5) * 27, 5),
      )
    }
    const path = [
      face(92 * s, 1256, 4),
      face(93 * s, 1320, 10),
      face(90 * s, 1372, 10),
      [11 - 99 * s, 1420, -143 - s * 29],
      [10 - 108 * s, 1477, -105 - s * 32],
      [8 - 113 * s, 1492, -50 - s * 34],
      [6 - 110 * s, 1477, 18 - s * 34],
      [5 - 106 * s, 1424, 65 - s * 34],
      panel(-97 * s, 1360, 5),
      panel(-103 * s, 1260, 2),
    ]
    for (let k = -3; k <= 3; k++)
      piping(
        g,
        Math.abs(k) === 3 ? 0 : 3,
        6,
        path.map(([x, y, z]) => [x + k * 7, y, z + k * 1.65]),
        24,
      )
    const buckle = (x, h, d) => face(x + s * (93 - 0.11 * (h - 1320)), h, d)
    tab(g, 0, buckle, 0, 1333, 66, 49, 14, 5)
    tab(g, 7, buckle, 0, 1333, 52, 34, 18)
    tab(g, 1, buckle, 0, 1333, 45, 26, 21)
    tab(g, 2, buckle, 0, 1333, 43, 10, 25)
  }
}

function doc(part) {
  broadcast(part())
}

export function guestGear(body, kit) {
  if (kit.role === 'DrDisrespect') return pieces(body, kit, doc, liveColors)
  if (kit.role === 'xQc') return pieces(body, kit, track, trackColors)
  return []
}

// The quarter zip stands clear of the chin even when aiming down.
function trackColors({ shirt, pants, trim }) {
  return [
    0x11111a,
    shirt,
    pants,
    trim,
    0xb6b8cd,
    0x30204a,
    0xe9e9e8,
    0x392739,
    0xbfc4ce,
    0xf0f0ed,
    0x325a91,
    new Color(shirt).lerp(new Color(pants), 0.64),
    0x593c29,
    0xeed398,
    0xc59867,
    0xdfbd8a,
    0,
    new Color(shirt).lerp(new Color(pants), 0.56),
  ]
}

function curtains(g) {
  const rnd = noise(952)
  const x = 15
  g.ball(12, [x, 1719, -68], 91, 47, 110, 20, 12)
  g.ball(12, [x, 1627, -8], 90, 100, 59, 18, 12)
  // Underlayer at the nape. Keep an irregular edge broken up by flyaways.
  for (let i = 0; i < 22; i++) {
    const a = (i - 10.5) * 0.151,
      sin = Math.sin(a),
      cos = Math.cos(a)
    const h = 1519 + 37 * rnd() - 15 * cos
    const spread = 91 + 13 * rnd()
    const curve = [
      [x + 63 * sin, 1737, -72 + 79 * cos],
      [x + 91 * sin, 1693, -70 + 110 * cos],
      [x + 89 * sin, 1637, -64 + 113 * cos],
      [x + 102 * sin, 1584, -55 + 115 * cos],
      [x + 94 * sin, 1547 + 20 * rnd(), -48 + 96 * cos],
      [x + spread * sin, h, -61 + 106 * cos],
    ]
    lock(g, [14, 14, 15, 14][i % 4], curve, 21, 14, [sin, 0, cos], 10)
  }
  for (const s of sides) {
    for (let i = 0; i < 11; i++) {
      const f = i / 10
      const lift = 23 * Math.sin(f * 3.14) + (s < 0 ? 1 : -5) + rnd() * 8
      const z = -172 + f * 192
      const dx = (s < 0 ? 1 : -14) + 8 * rnd()
      const twist = 24 * (rnd() - 0.5)
      const out = 23 * rnd() - 8
      const path = [
        [x + 9 + dx, 1724 + lift, z + 4],
        [x + 12 + dx + 23 * s, 1747 + lift, z - 3],
        [x + 10 + dx + 65 * s, 1732 + lift, z + 10],
        [x + (88 + twist * 0.7) * s, 1685 + lift, z + 23],
        [x + (86 + twist * 0.6) * s, 1620 + lift, z + 39],
        [x + (95 + twist * 0.6) * s, 1584 + lift, z + 44],
        [x + (87 - twist * 0.5) * s, 1552 + lift, z + 42],
        [x + (63 + out) * s, 1512 + lift + rnd() * 15, z + 35],
      ]
      const base = 13 + (i % 3)
      const normal = [0.83 * s, 0.28, -0.48 + f]
      lock(g, [14, 15, 14, 14, 15, 14, 15, 14, 14, 15, 14][i], path, base + 6, base, normal, 16, 8)
      // Thin asymmetric streaks follow the same curve as the larger locks.
      const shade = path.map(([a, b, c], j) => [
        a + s * (j > 2 ? 10 : 3),
        b + (j < 3 ? 11 : 2) + twist * 0.4,
        c + 6,
      ])
      lock(g, i % 3 ? 13 : 15, shade, 5, 7, normal, 15, 4)
    }
    const lean = s < 0 ? -10 : 10
    for (let i = 0; i < 7; i++) {
      const dx = i * 4
      const under = [
        [x + 10, 1703, -164],
        [x + 12 + s * 21, 1726 + dx, -196],
        [x + s * (36 + dx), 1703 + dx, -197],
        [x + s * (58 + dx), 1683 + dx * 0.56, -171],
        [x + s * (69 + dx), 1661 + dx * 0.6, -149],
        [x + s * (63 + dx), 1647 + dx * 0.7, -146],
      ]
      lock(g, i < 3 ? 12 : 14, under, 8, 7, [0, 0, -1], 10, 6)
    }
    for (let i = 0; i < 6; i++) {
      const f = i / 5,
        skew = rnd() * 32 - 13
      const path = [
        [x + 15, 1710 + 12 * f, -173],
        [x + 15 + 25 * s, 1737 + 21 * f, -193 + 15 * f],
        [x + (59 + 7 * f) * s, 1725 + 23 * f, -190 + 18 * f],
        [x + (63 + 24 * f) * s, 1677 + 24 * f, -178 + 24 * f],
        [x + (57 + 32 * f - lean) * s, 1638 + 22 * f + skew * 0.4, -166 + 21 * f],
        [x + (70 + 27 * f - lean * 0.6) * s, 1612 + 21 * f + skew, -153 + f * 10],
        [x + (65 + 36 * f - lean) * s, 1592 + 23 * f + skew, -144 + f * 10],
      ]
      lock(g, [14, 13, 15, 14, 15, 13][i], path, 9, 7, [0, 0, -1], 16, 6)
      lock(
        g,
        13,
        path.map(([a, b, c]) => [a + s * 2, b + 2, c - 5]),
        1.8,
        2.4,
        [0, 0, -1],
        13,
        4,
      )
      if (i === 0 && s > 0) {
        lock(
          g,
          13,
          [
            [x + 11, 1722, -184],
            [x + 39, 1720, -201],
            [x + 48, 1692, -196],
            [x + 44, 1659, -176],
            [x + 50, 1630, -168],
            [x + 46, 1616, -164],
          ],
          4.4,
          3,
          [0, 0, -1],
          12,
        )
      }
    }
  }
}

function track(part, bones) {
  const g = part()
  curtains(g)
  const collar = cut([
    [1412, 8, -26, 112, 109, 0.21],
    [1433, 9, -27, 116, 124, 0.21],
    [1449, 9, -28, 112, 119, 0.21],
    [1475, 11, -33, 99, 106, 0.21],
    [1491, 11, -36, 93, 103, 0.2],
    [1505, 11, -39, 94, 102, 0.2],
    [1510, 11, -39, 93, 102, 0.2],
    [1513, 11, -39, 89, 98, 0.2],
  ])
  // A ribbed stand collar scooped below the chin. Continue its dark
  // lining down the inside and tuck the lower lip into the shell.
  const rim = (t, h, d = 0) => {
    const front = Math.max(0, Math.cos(t)) ** 2
    const fall = (h - 1412) / 101
    const p = collar.around(t, h, d + 2.4 * Math.sin(t * 5 + fall * 3))
    p[1] -= front * fall * 21
    p[2] -= front * fall * 14
    return p
  }
  g.grid(17, 40, collar.rows.length - 1, (u, v, i, j) => rim(turn * u, collar.rows[j][0]), true)
  g.grid(2, 40, 1, (u, v) => rim(turn * u, 1513 - 51 * v, -24 * v), true)
  for (const [tone, h, radius] of [
    [1, 1511, 4],
    [3, 1502, 1.9],
    [2, 1495, 1.5],
  ])
    g.cord(
      tone,
      radius,
      arc(40, (t) => rim(turn * t, h, 1)),
    )
  const zip = [
    [0, 1214, -168],
    [0, 1243, -177],
    [0, 1296, -192],
    [0, 1340, -187],
    [0, 1370, -179],
    [4, 1400, -167],
    [9, 1435, -154],
    [10, 1461, -150],
    [10, 1492, -155],
  ]
  for (const s of sides) {
    piping(
      g,
      2,
      4.4,
      zip.map(([a, b, c]) => [a + s * 3, b, c]),
      18,
    )
  }
  piping(
    g,
    8,
    2.6,
    zip.map(([a, b, c]) => [a, b, c - 3]),
    20,
  )
  g.stud(8, [9, 1487, -155], [0, 0, -1], 8, 6)
  g.cord(9, 2.4, [
    [13, 1484, -161],
    [13, 1459, -161],
    [3, 1459, -161],
    [4, 1484, -161],
  ])
  g.stud(8, [9, 1459, -159], [0, 0, -1], 5, 3)
  for (const side of ['Left', 'Right']) {
    kicks(part(side + 'Foot'), 'track', side)
    // Gathered nylon gusset covers the bend between the two racing tapes.
    const name = side + 'ForeArm'
    const sleeve = part(name)
    const map = frame(bones[name], side === 'Left' ? [-17, 1345, -573] : [199, 1312, -323])
    const sections = [
      [-0.22, 12],
      [-0.16, 38],
      [-0.07, 48],
      [0.03, 50],
      [0.1, 47],
      [0.19, 37],
      [0.22, 26],
    ]
    sleeve.grid(
      1,
      20,
      sections.length - 1,
      (u, v, i, j) => {
        const [t, width] = sections[j]
        const a = u * turn
        const w = width + Math.cos(a * 3 + v * 6) * 3
        return map(
          t + 0.03 * Math.sin(a + v * 3),
          w * Math.sin(a) + (side === 'Left' ? 22 : -19),
          w * Math.cos(a) - 6,
        )
      },
      true,
    )
  }
}
