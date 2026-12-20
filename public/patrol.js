import { pieces, piping, tab } from './costume.js'
import { mix, sides } from './street-tailor.js'

// The goggles park on the helmet rail. The two patrol helmets differ at the
// brow, ears and nape, so both the gasket and strap follow their own shells.
function goggles(g, female) {
  const [cx, cy, cz] = female ? [19, 1737, -83] : [29, 1709, -100]
  for (const s of sides) {
    const strap = (t, h, depth = 0) => {
      const a = mix(0.86, Math.PI, t)
      const r = (female ? 125 : 120) - 0.43 * h + (female ? 4 : 7) * t + depth
      return [
        cx + s * r * Math.sin(a),
        cy + h + (female ? -10 : 3) * t - 4 * Math.sin(Math.PI * t),
        cz - r * Math.cos(a),
      ]
    }
    g.grid(0, 20, 1, (u, v) => strap(u, 32 * v - 16))
    for (const edge of sides) {
      g.grid(0, 20, 1, (u, v) => strap(u, edge * 16, -29 * v))
      g.grid(1, 20, 1, (u, v) => strap(u, edge * (11 + 3 * v), 1))
    }
    for (const x of [0.21, 0.25, 0.29])
      g.grid(3, 1, 1, (u, v) => strap(x + u * 0.021 + v * 0.013, 16 * v - 8, 1.2))
    const buckle = (x, y, d) => strap(0.13 + x / 285, y, d)
    tab(g, 2, buckle, 0, 0, 33, 43, -1)
    tab(g, 0, buckle, 0, 0, 18, 30, 1)
    tab(g, 8, buckle, 0, 0, 4, 32, 3)
    // A stitched keeper secures the free end against the back of the shell.
    for (const h of [-10, 10]) {
      for (let i = 0; i < 8; i++)
        g.grid(1, 1, 1, (u, v) => strap(0.4 + 0.05 * i + u * 0.029, h + v * 1.8, 1.5))
    }
    g.grid(2, 2, 1, (u, v) => strap(0.81 + 0.09 * u, 34 * v - 17, 2))
    g.grid(3, 1, 1, (u, v) => strap(0.84 + 0.03 * u, 16 * v - 8, 3))
  }

  // One cylindrical lens with a cutout for the bridge of the nose. Keep
  // all layers on this same curve so the mirrored band flows around it.
  const point = (x, y, depth = 0) => {
    const a = x * 0.98
    const r = 146 - 17 * x * x - y * 0.17 + depth
    return [cx + r * Math.sin(a), cy + y, cz - r * Math.cos(a)]
  }
  function frame(x, v, inset = 0, d = 0) {
    const t = Math.abs(x)
    const crown = 34 - 4 * t * t - 15 * t ** 8
    const chin = -30 - 7 * Math.sin(t * Math.PI) + 13 * Math.exp(-22 * t * t) + 17 * t ** 8
    return point(x * (1 - inset * 0.009), mix(chin + inset, crown - inset, v), d)
  }
  for (const [tone, width, a, b] of [
    [0, 0, -42, -4],
    [2, 0, -5, 0],
    [1, 3, -1, 2],
    [0, 7, 1, 4],
  ]) {
    for (const end of [0, 1]) {
      g.grid(tone, 32, 1, (u, v) => frame(2 * u - 1, end, width, mix(a, b, v)))
      g.grid(tone, 32, 1, (u, v) => frame(2 * u - 1, end, width + v * 4, b))
      g.grid(tone, 1, 4, (u, v) => frame(2 * end - 1, v, width, mix(a, b, u)))
      g.grid(tone, 1, 4, (u, v) => frame(2 * end - 1, v, width + u * 4, b))
    }
  }
  g.grid(10, 32, 8, (u, v) => frame(2 * u - 1, v, 10, 3.3 + 14 * v * (1 - v)))
  for (const s of sides) {
    for (let i = 1; i < 6; i++) {
      const x = s * (0.23 + i * 0.111)
      g.grid(0, 1, 1, (u, v) => frame(x + s * 0.065 * u, 1, 3.7 + v * 2.5, 2.5))
    }
    const hinge = (x, y, d) => point(s * (1 + x / 120), y, d)
    tab(g, 0, hinge, 0, 0, 20, 40, -3)
    tab(g, 1, hinge, 0, 0, 13, 28, -1)
    g.stud(9, hinge(0, 0, 2), [s, 0.22, -0.55], 4, 2, 8)
  }
}

// The radio clips onto the support-side shoulder. Its lead ends in the
// existing magazine pocket, away from the rifle and moving upper arm.
function radio(g, female) {
  const mic = (x, y, d = 0) => [
    x - 65 + 0.16 * y,
    1400 + y - x * 0.13,
    (female ? -193 : -189) + y * 0.14 - x * 0.12 - d,
  ]
  const edge = [
    [-24, -43],
    [24, -43],
    [31, -36],
    [31, 36],
    [24, 43],
    [-24, 43],
    [-31, 36],
    [-31, -36],
  ]
  g.grid(
    0,
    8,
    4,
    (u, v, i, j) => {
      const scale = [0, 0.92, 1, 1, 0.97][j]
      return mic(edge[i][0] * scale, edge[i][1] * scale, [-34, -34, -28, -5, 1][j])
    },
    true,
  )
  tab(g, 2, mic, 0, 0, 65, 91, 0, 6)
  tab(g, 0, mic, 0, 0, 59, 85, 2, 7)
  for (let i = 0; i < 5; i++) tab(g, 5, mic, 0, i * 7, 41 - Math.abs(i - 2) * 4, 4, 5)
  tab(g, 5, mic, 0, -20, 40, 19, 5)
  tab(g, 3, mic, 0, -20, 23, 6, 7)
  for (const s of sides) g.stud(8, mic(s * 23, -34, 5), [-0.15, 0.25, -1], 2.8, 1, 6)
  const cable = [-43, female ? 1231 : 1243, -235]
  piping(g, 0, 4.6, [
    mic(0, 37, -10),
    [-55, 1456, -170],
    [-72, 1484, -146],
    [-96, 1493, -105],
    [-103, 1474, -12],
  ])
  piping(g, 0, 4.4, [
    mic(-5, -39, -6),
    [-77, 1313, -212],
    [-91, 1279, -220],
    [-75, female ? 1253 : 1264, -232],
    cable,
    [-28, 1208, -184],
  ])
  for (let i = 0; i < 4; i++)
    g.stud(5, mic(-5, -42 - i * 4, -6 + i * 3), [-0.12, -1, -0.62], 6, 3, 8)
  // The lead is laced through a webbing loop above the shoulder.
  const keeper = (u, v, d = 0) => [
    -83 + 32 * u,
    1457 + 17 * v + 5 * u,
    -184 + 9 * v + 10 * u + (2 * u - 1) ** 2 * 13 - d,
  ]
  g.grid(2, 8, 2, (u, v) => keeper(u, v))
  for (const edge of [0, 1]) {
    g.grid(2, 1, 2, (u, v) => keeper(edge, v, -44 * u))
    g.grid(1, 8, 1, (u, v) => keeper(u, edge * 0.82 + 0.15 * v, 1.2))
  }
  // The lower coupling is set into the top of the pouch. Its recessed
  // neck keeps the cable seated through the waist blend in crouch.
  const out = [-0.47, 0.76, -0.44]
  for (const [slot, delta, radius, length] of [
    [0, -25, 13, 24],
    [8, -3, 10, 3],
    [5, -1, 8, 6],
  ])
    g.stud(
      slot,
      cable.map((v, i) => v + out[i] * delta),
      out,
      radius,
      length,
      10,
    )
}

// Embroidered twin peaks and a rising sun. A larger unit patch covers
// the back pocket, repeating the motif when the wearer turns away.
function patch(g, rear, female) {
  const k = rear ? 1 : 0.84
  const z = rear ? (female ? 111 : 210) : female ? -211 : -196
  const face = (x, y, d = 0) => [
    (rear ? 4 : 40) + x * k,
    (rear ? 1324 : 1322) + y * k,
    z + (rear ? d + 0.29 * x - 0.1 * y : -d + 0.19 * x + 0.09 * y),
  ]
  for (const end of [0, 1]) {
    g.grid(2, 1, 1, (u, v) => face(u * 100 - 50, end * 60 - 30, -14 * v))
    g.grid(2, 1, 1, (u, v) => face(end * 100 - 50, 60 * v - 30, -14 * u))
  }
  tab(g, 2, face, 0, 0, 103, 62, 0)
  tab(g, 1, face, 0, 0, 98, 57, 2)
  tab(g, 6, face, 0, 0, 93, 52, 4)
  for (const edge of sides) {
    for (let i = 0; i < 12; i++)
      g.grid(1, 1, 1, (u, v) => face(-42 + i * 7 + 4 * u, edge * (21 + v * 1.3), 8.4))
  }
  g.stud(3, face(22, 10, 7), rear ? [-0.28, 0.1, 1] : [0.2, 0.1, -1], 8 * k, 2, 12)
  const ridge = (x, y) => face(x, y, 9)
  g.polygon(
    4,
    [
      [-39, -16],
      [-11, 17],
      [7, -3],
      [16, 4],
      [39, -16],
      [28, -16],
      [16, -6],
      [6, -14],
      [-11, 6],
      [-29, -16],
    ],
    ridge,
  )
  g.polygon(
    1,
    [
      [-21, -16],
      [-11, -3],
      [0, -16],
    ],
    ridge,
  )
}

function pattern(part, _pose, female) {
  const g = part()
  goggles(g, female)
  radio(g, female)
  patch(g, false, female)
  patch(g, true, female)
}

export function patrolGear(body, kit) {
  return pieces(body, kit, pattern, ({ shirt, pants, trim }) => {
    const field = kit.suit === 'Standard'
    return [
      0x141d20,
      field ? 0x948b65 : shirt,
      field ? 0x53533d : pants,
      field ? 0xe5a047 : trim,
      0xccbd93,
      0x3e4746,
      0x2c332a,
      null,
      0xc2c2b3,
      0xdda958,
      0xb17a33,
    ]
  })
}
