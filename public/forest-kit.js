import { turn, sides, arc, cut, frame, band, mix } from './street-tailor.js'
import { pieces, piping } from './costume.js'

// A single cross-body strap carries the quiver. The woven panels echo
// the small diamond inlays on the belt.
const bark = 0,
  rust = 1,
  reed = 2,
  pine = 3,
  clay = 4,
  shell = 5,
  soot = 6,
  twig = 7
const colors = ({ shirt, pants, trim }) => [
  0x402419,
  0x992f21,
  0xe6bd79,
  shirt,
  trim,
  0xfff1c4,
  0x211820,
  0x96633e,
  0xd0c3a2,
  pants,
]

function basket(g, a, b) {
  const along = frame(a, b)
  const alongSide = (angle, t, r) => along(t, r * Math.sin(angle), r * Math.cos(angle))
  band(g, along, bark, 0, 1, 49, 64)
  band(g, along, twig, 0.06, 0.92, 51, 65)
  // Interleaved cane with a strip of checked cloth and curled lip.
  for (let i = 0; i < 18; i++) {
    const h = 0.09 + i * 0.044
    const r = 51 + 16 * h
    band(g, along, i % 3 ? twig : reed, h, h + 0.022, r, r + 0.4)
  }
  for (let i = 0; i < 12; i++) {
    const cord = arc(12, (t) =>
      alongSide((turn * i) / 12 + t * 0.27, t, 51 + 16 * t + 2 * Math.sin(50 * t)),
    )
    g.cord(bark, 2.2, cord, 4)
  }
  for (const [h, r] of [
    [0, 51],
    [0.17, 56],
    [0.83, 65],
    [0.91, 67],
    [0.99, 67],
  ]) {
    band(g, along, rust, h, h + 0.04, r)
    g.cord(
      reed,
      3.8,
      arc(18, (t) => alongSide(turn * t, h, r)),
    )
  }
  band(g, along, soot, 0.96, 0.962, 66, 0)
  for (let i = 0; i < 5; i++) {
    const theta = (turn * i) / 5
    const start = alongSide(theta, 0.75, 21)
    const end = alongSide(theta, 1.31 + 0.15 * Math.cos(4 * i), 64)
    const shaft = frame(start, end)
    band(g, shaft, twig, 0, 1, 4)
    band(g, shaft, reed, 0.963, 0.99, 5)
    for (const s of sides) {
      const project = (t, x) => shaft(t, x * s, 0)
      g.polygon(
        i % 2 ? pine : clay,
        [
          [0.639, 2],
          [0.753, 16],
          [0.962, 13],
          [0.92, 2],
        ],
        project,
      )
      g.polygon(
        shell,
        [
          [0.82, 2],
          [0.862, 14],
          [0.89, 14],
          [0.845, 2],
        ],
        project,
      )
    }
  }
}

function earrings(g, female) {
  // Pierced side ornaments. Hang the braided drop behind the cheek.
  const extent = female ? 88 : 95
  for (const s of sides) {
    const x = 16 + extent * s
    const pos = [x, female ? 1596 : 1602, -82]
    for (let n = 0; n < 2; n++) {
      const r = 17 - 5 * n
      g.cord(
        n ? clay : reed,
        2.7,
        arc(14, (a) => [
          x + Math.sin(a * turn) * r * 0.73,
          pos[1] + Math.cos(a * turn) * r,
          -83 + s * Math.sin(a * turn) * r * 0.63,
        ]),
      )
    }
    g.ball(pine, pos, 7, 8, 8)
    if (female || s < 0) {
      g.cord(bark, 3, [
        [x, 1586, -83],
        [x + 4 * s, 1564, -73],
        [x + 7 * s, 1535, -71],
      ])
      for (let i = 0; i < 4; i++)
        g.ball(
          [shell, clay, pine, reed][i],
          [x + i * 2 * s, 1575 - 11 * i, -79 + 2 * i],
          6,
          7,
          6,
          7,
          4,
        )
    }
  }
}

function sandal(g, s) {
  const start = s === 1 ? -82 : -300
  // Facing +Z down the sole. The stance is staggered, with the arch
  // curving inwards behind the ball of the foot on both sides.
  const outline = [
    [0, 179, 10],
    [7, 183, 31],
    [25, 193, 46],
    [50, 197, 55],
    [88, 197, 55],
    [121, 195, 54],
    [165, 188, 48],
    [208, 184, 46],
    [242, 182, 44],
    [260, 182, 37],
    [274, 182, 19],
    [277, 182, 5],
  ]
  const along = (i, u, y) => {
    const [z, c, w] = outline[i]
    return [s * (c + w * u - (s === 1 ? 0 : 15)), y + 6 * ((z - 135) / 140) ** 2, start + z]
  }
  const n = outline.length - 1
  for (const side of sides) {
    g.grid(bark, n, 1, (u, v, i) => along(i, side, v * 18))
    g.grid(reed, n, 1, (u, v, i) => along(i, side * 1.013, 10 + 2.8 * v))
  }
  for (const y of [0, 18]) g.grid(twig, n, 1, (u, v, i) => along(i, 2 * v - 1, y))
  for (const t of [0, n]) g.grid(twig, 1, 1, (u, v) => along(t, 2 * u - 1, v * 18))
  for (const [a, b, tone] of [
    [70, 110, bark],
    [108, 73, pine],
    [121, 208, bark],
    [207, 122, clay],
  ]) {
    function strap(u, v) {
      const z = mix(a, b, u) + v * 17
      const h = Math.sin(Math.PI * u)
      const offset = a > 112 ? 10 : 0
      return [
        s * (195 - offset + 54 * Math.cos(u * Math.PI) - (s === 1 ? 0 : 15)),
        10 + h * (a > 112 ? 104 : 54),
        start + z,
      ]
    }
    g.grid(tone, 12, 1, strap)
    g.cord(
      reed,
      1.8,
      arc(12, (u) => strap(u, 0.08)),
    )
  }
}

function wrap(part, bones, female) {
  const g = part('Pelvis')
  const size = female ? -14 : 0
  const sash = cut([
    [815, 0, 0, 241 + size, 179 + size, 0.03],
    [916, 0, 0, 222 + size, 164 + size, 0.04],
    [980, 0, -9, 204 + size, 157 + size, 0.05],
    [1032, 0, -14, 182 + size, 142 + size, 0.05],
  ])
  function stripe(dye, a, b, radius = 0) {
    g.grid(
      dye,
      36,
      1,
      (u, v) => sash.around(u * turn, mix(a, b, v) + 9 * Math.sin(u * turn + 0.22), radius),
      true,
    )
  }
  stripe(bark, 899, 1014)
  stripe(pine, 940, 983, 2)
  for (const h of [905, 934, 984, 1007]) stripe(h % 2 ? clay : reed, h, h + 5, 4)
  for (let i = 0; i < 28; i++) {
    const t = (turn * i) / 28
    const xy = (u, h) => sash.around(t + u * 0.0048, h + 9 * Math.sin(t + 0.22), 6)
    g.polygon(
      i % 2 ? reed : shell,
      [
        [0, 945],
        [13, 961],
        [0, 979],
        [-13, 961],
      ],
      xy,
    )
  }
  for (const s of sides) {
    const anchor = s === 1 ? 0.17 : 3.33
    const panel = (u, v, d = 0) => {
      const l = (u - 0.5) * 2,
        a = anchor + l * (0.39 - 0.11 * v)
      const off = 4 * Math.sin(turn * 2 * u)
      return [
        Math.sin(a) * (238 + 42 * v),
        919 - 268 * v + 47 * Math.abs(l) * v,
        -s * (165 + size + d + off + 31 * v - 27 * l * l),
      ]
    }
    g.grid(pine, 16, 6, (u, v) => panel(u, v))
    // Stitch the motif into the drape so it follows the folds.
    for (const [scale, tone, lift] of [
      [1, reed, 2],
      [0.76, bark, 3],
      [0.44, clay, 4],
      [0.21, shell, 5],
    ]) {
      g.grid(tone, 12, 2, (u, v) =>
        panel(
          0.5 + (u - 0.5) * 0.62 * scale,
          0.41 + (v - 0.5) * 0.51 * scale * (1 - Math.abs(2 * u - 1)),
          lift,
        ),
      )
    }
    for (const [t, dye] of [
      [0.71, clay],
      [0.775, shell],
      [0.946, reed],
    ]) {
      g.grid(dye, 16, 1, (u, v) => panel(u, t + 0.023 * v, 3))
    }
    for (let i = 0; i < 14; i++) {
      const p = panel((i + 0.5) / 14, 1, 1)
      g.cord(i % 2 ? twig : reed, 2.8, [p, [p[0] - 3, p[1] - 29 - (i % 3) * 7, p[2] - s * 6]])
    }
  }
  for (const s of sides) {
    const side = s === 1 ? 'Right' : 'Left'
    const joint = side + 'Arm'
    const arm = part(joint)
    // An oval section follows the biceps. The centre drifts toward the
    // elbow as the muscle narrows, especially on the off-hand side.
    const axis = frame(bones[joint], bones[side + 'ForeArm'])
    const offset = female ? (s > 0 ? -12 : -2) : s > 0 ? -3 : -6
    const bend = (t, u, v) => axis(t, offset + u * 0.89, v + mix(-17, -2, (t - 0.42) / 0.23))
    const r = female ? 64 : 82
    band(arm, bend, bark, 0.42, 0.65, r, r - 6, 24)
    band(arm, bend, pine, 0.47, 0.59, r, r - 3, 24)
    for (const t of [0.44, 0.6]) {
      const radius = r + 2 - (t - 0.42) * 26
      band(arm, bend, reed, t, t + 0.019, radius, radius, 24)
    }
    // A folded edge closes the air gap where the fabric meets the skin.
    for (const t of [0.42, 0.65]) {
      const radius = t === 0.42 ? r : r - 6
      band(arm, bend, bark, t, t, radius, radius - 19, 24)
    }
    if (female) sandal(part(side + 'Foot'), s)
    const leg = part(side + 'Leg')
    const shin = frame(bones[side + 'Leg'], bones[side + 'Foot'])
    const ankle = female ? 52 : 65
    band(leg, shin, bark, 0.535, 1.026, 79, ankle)
    for (const [t, end, shade] of [
      [0.56, 0.58, reed],
      [0.59, 0.72, pine],
      [0.73, 0.75, clay],
      [0.95, 0.97, reed],
    ]) {
      const radius = (u) => mix(79, ankle, (u - 0.535) / 0.491) + 1.5
      band(leg, shin, shade, t, end, radius(t), radius(end))
    }
  }
}

function equip(part, bones, female) {
  const g = part()
  basket(g, [-100, 1013, 185], [165, 1480, 169])
  earrings(g, female)
  wrap(part, bones, female)
  const flat = female ? 0 : 8
  for (const edge of [-1, 0, 1]) {
    const r = 12 * edge
    piping(
      g,
      edge === 0 ? bark : reed,
      edge === 0 ? 13 : 2.3,
      [
        [-83 + r, 1050, 165],
        [-152 + r, 1015, 95],
        [-178 + r, 1007, 6],
        [-160 + r, 1020, -84],
        [-102 + r, 1110, -113 - flat],
        [-62 + r, 1195, -158 - flat],
        [4 + r, 1270, female ? -202 : -183],
        [92 + r, 1365, female ? -141 : -159],
        [132 + r, 1449, female ? -86 : -111],
        [125 + r, female ? 1485 : 1504, -29],
        [121 + r, 1460, female ? 77 : 99],
        [85 + r, 1373, 171],
      ],
      32,
    )
  }
}
export function forestGear(body, kit) {
  return pieces(body, kit, equip, colors)
}
