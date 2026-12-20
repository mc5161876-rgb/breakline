import * as T from './three.js'

const silver = 0xb9d2e2,
  pearl = 0xeefcff,
  smoke = 0x3a4b6b,
  night = 0x112035
const cyan = 0x41efff,
  ice = 0x70bbd9,
  depth = 0x014f82
const leather = 0x5a281d,
  cord = 0x8c4b33,
  espresso = 0x2a1514
const pi = Math.PI

// An open triangular blade. The short, barbed upper arm and long cutting
// facet meet only at the point. Nothing fills the gap between the two.
export function undertow(h, material, piece) {
  h.ring(smoke, 0, 0, 0, 0.213, 0.057)
  for (const s of [-1, 1]) h.ring(silver, 0.044 * s, 0, 0, 0.221, 0.023)
  h.ring(silver, 0, 0, -0.263, 0.074, 0.024)
  h.cylinder(night, 0.777, 0.173, 1.19, 1.11, 8)
  for (const end of [0.247, 1.286]) {
    h.cylinder(silver, end, 0.2, 0.093, 1.13, 8)
    h.cylinder(smoke, end, 0.212, 0.048, 1.15, 8)
  }
  // Two leather bindings wrap a dark tang in opposite directions, with a
  // recessed diamond of the original grip visible between each crossing.
  h.cylinder(espresso, 0.767, 0.184, 0.977, 1.1, 8)
  for (let j = 0; j < 5; j++) {
    const z = 0.419 + 0.173 * j
    h.add(
      new T.TorusGeometry(0.188, 0.036, 5, 16).scale(1, 1.08, 1.6).rotateX(0.43),
      leather,
      0,
      0,
      z,
    )
    h.add(
      new T.TorusGeometry(0.193, 0.034, 5, 16).scale(1, 1.09, 1.52).rotateX(-0.44),
      cord,
      0,
      0,
      z + 0.023,
    )
  }
  h.ribbon(
    smoke,
    0,
    0.304,
    [
      [1.232, -0.217],
      [1.343, -0.319],
      [1.621, -0.214],
      [1.724, 0.097],
      [1.523, 0.271],
      [1.316, 0.257],
    ],
    0.018,
  )
  const edge = piece('Undertow edge', material)
  edge.ribbon(
    silver,
    0,
    0.147,
    [
      [1.259, -0.32],
      [1.525, -0.368],
      [1.675, -0.487],
      [3.988, 0.015],
      [1.555, 0.847],
      [1.876, 0.477],
      [3.47, 0.042],
      [1.993, -0.079],
      [1.79, 0.231],
      [1.521, 0.449],
      [1.523, 0.182],
      [1.425, -0.139],
    ],
    0.004,
  )
  for (const s of [-1, 1]) {
    edge.ribbon(
      pearl,
      0.081 * s,
      0.039,
      [
        [1.673, -0.487],
        [3.951, 0.015],
        [1.76, -0.283],
        [1.462, -0.258],
      ],
      0.005,
    )
    edge.ribbon(
      smoke,
      0.083 * s,
      0.037,
      [
        [1.766, -0.256],
        [3.88, 0.012],
        [1.974, -0.079],
      ],
      0.005,
    )
    edge.ribbon(
      0x7e9cb7,
      0.104 * s,
      0.016,
      [
        [1.769, -0.25],
        [3.842, 0.015],
        [2.039, -0.121],
      ],
      0.004,
    )
    edge.ribbon(
      pearl,
      0.082 * s,
      0.023,
      [
        [1.626, 0.799],
        [3.89, 0.03],
        [2.104, 0.561],
      ],
      0.005,
    )
    edge.ribbon(
      smoke,
      0.079 * s,
      0.021,
      [
        [1.713, 0.664],
        [1.89, 0.488],
        [3.42, 0.042],
        [2.247, 0.453],
      ],
      0.004,
    )
    edge.ribbon(
      ice,
      0.099 * s,
      0.013,
      [
        [1.561, -0.218],
        [1.68, -0.237],
        [1.543, 0.37],
        [1.49, 0.368],
      ],
      0.004,
    )
    edge.ribbon(
      smoke,
      0.113 * s,
      0.021,
      [
        [1.49, -0.26],
        [1.849, -0.182],
        [1.986, -0.044],
        [1.793, 0.188],
        [1.585, 0.242],
        [1.605, 0.009],
      ],
      0.007,
    )
    edge.ribbon(
      depth,
      0.131 * s,
      0.012,
      [
        [1.532, -0.229],
        [1.863, -0.123],
        [1.913, -0.054],
        [1.775, 0.142],
        [1.621, 0.151],
      ],
      0.004,
    )
    for (let i = 0; i < 4; i++) {
      edge.add(
        new T.OctahedronGeometry().scale(0.016, i % 2 ? 0.109 : 0.144, 0.023).rotateX((i * pi) / 4),
        cyan,
        0.147 * s,
        -0.041,
        1.727,
      )
    }
    edge.disk(pearl, 0.165 * s, -0.041, 1.727, 0.032, 0.013, 8)
    edge.ribbon(
      cyan,
      0.113 * s,
      0.008,
      [
        [1.867, -0.226],
        [3.417, -0.016],
        [1.922, -0.194],
      ],
      0.002,
    )
  }
  return edge.mesh()
}

// Independent copy used by the wardrobe studio and by remote actors.
export function resetMechanism(item) {
  if (item.name === 'Switchclaw') deploy(item, 1)
  if (item.name === 'Butterfly') fold(item, 0, 0)
  if (item.name === 'Orbit') item.getObjectByName('Orbit dial').rotation.x = 0
  return item
}

const ink = 0x170f2e,
  violet = 0x4a2681,
  iris = 0x815cdb,
  pearlPurple = 0xc7bbff
const rose = 0xef397c,
  rind = 0x341528,
  magenta = 0xff8bd9,
  zinc = 0x606688
const coal = 0x282531,
  copper = 0xcf6033,
  gild = 0xffb35b,
  ochre = 0x653729

// A balisong has two separate, offset hinges. Keep the nearer pin on the
// hand, rotate the tang from it and carry the opposite pin on the tang.
const pin = 0.126,
  pivot = -0.879
export function butterfly(h, material, piece, edge) {
  const latch = piece('Butterfly latch', material)
  function handle(p, fixed) {
    const dz = fixed ? pivot : 0,
      y = fixed ? pin : 0,
      sign = fixed ? 1 : -1
    const bar = (color, x, width, outline, bevel = 0.006) =>
      p.ribbon(
        color,
        x,
        width,
        outline.map(([a, b]) => [a + dz, b * sign + y]),
        bevel,
      )
    // Slotted titanium scales sit on both sides of the stowed edge.
    for (const side of [-1, 1]) {
      const x = 0.137 * side
      bar(
        ink,
        x,
        0.078,
        [
          [-0.113, 0.054],
          [0.004, 0.129],
          [0.188, 0.077],
          [0.957, 0.094],
          [1.77, 0.134],
          [2.1, 0.089],
          [2.17, -0.011],
          [2.07, -0.098],
          [0.264, -0.084],
          [0.136, -0.055],
          [0.009, -0.108],
          [-0.084, -0.081],
        ],
        0.012,
      )
      bar(
        fixed ? violet : iris,
        0.176 * side,
        0.032,
        [
          [0.083, 0.081],
          [1.237, 0.078],
          [1.883, 0.111],
          [2.084, 0.068],
          [2.124, 0.006],
          [0.754, -0.062],
          [0.217, -0.05],
        ],
        0.007,
      )
      bar(
        pearlPurple,
        0.194 * side,
        0.011,
        [
          [0.168, 0.067],
          [1.877, 0.083],
          [2.037, 0.055],
          [1.546, 0.057],
          [0.274, 0.035],
        ],
        0.003,
      )
      for (let i = 0; i < 8; i++) {
        const z = 0.244 + 0.177 * i
        bar(
          ink,
          0.195 * side,
          0.018,
          [
            [z, -0.043],
            [z + 0.119, -0.032],
            [z + 0.155, 0.047],
            [z + 0.046, 0.041],
          ],
          0.005,
        )
        bar(
          i % 2 === 0 ? cyan : pearlPurple,
          0.204 * side,
          0.006,
          [
            [z + 0.017, -0.031],
            [z + 0.071, -0.024],
            [z + 0.101, 0.029],
            [z + 0.074, 0.029],
          ],
          0.002,
        )
      }
      // Miniature wing and antennae next to the latch.
      for (const a of [-1, 1]) {
        const z = 1.706,
          b = 0.006,
          color = a === 1 ? cyan : iris
        bar(
          color,
          0.204 * side,
          0.013,
          [
            [z, b],
            [z + 0.095 * a, b + 0.057],
            [z + 0.151 * a, b + 0.046],
            [z + 0.093 * a, b - 0.018],
            [z + 0.112 * a, b - 0.062],
            [z + 0.068 * a, b - 0.057],
          ],
          0.003,
        )
      }
      for (const z of [0, 1.986]) {
        const r = z ? 0.078 : 0.133
        p.disk(z ? ink : violet, 0.189 * side, y, z + dz, r, 0.043, 16)
        p.disk(z ? pearlPurple : cyan, 0.214 * side, y, z + dz, r * 0.79, 0.019, 12)
        p.disk(ink, 0.225 * side, y, z + dz, r * 0.53, 0.016, 12)
        p.disk(z ? cyan : iris, 0.234 * side, y, z + dz, r * 0.29, 0.012, 6)
      }
    }
    p.disk(zinc, 0, y, dz, 0.058, 0.326)
    p.disk(violet, 0, y, dz + 1.986, 0.074, 0.296, 12)
    if (!fixed)
      bar(
        pearlPurple,
        0,
        0.09,
        [
          [2.03, 0.046],
          [2.201, 0.033],
          [2.235, -0.072],
          [2.184, -0.129],
          [2.119, -0.084],
          [2.138, -0.025],
          [2.032, -0.019],
        ],
        0.007,
      )
  }
  handle(h, true)
  handle(latch, false)
  const wing = latch.mesh()
  wing.position.set(0, -pin, pivot)
  const blade = edge(
    'Butterfly',
    (t) => {
      const z = 0.083 - 2.245 * t
      const crest = 0.212 + 0.062 * Math.sin(pi * t) - 0.17 * t ** 7
      const fuller = 0.223 + 0.033 * Math.sin(pi * t) - 0.265 * t ** 4
      return [z, crest - pin, z + 0.167 * t * (1 - t), -fuller - pin]
    },
    0.079,
    52,
  )
  blade.position.set(0, pin, pivot)
  return [blade, wing]
}

export function fold(item, tang, handle) {
  item.getObjectByName('Butterfly edge').rotation.x = tang
  const wing = item.getObjectByName('Butterfly latch')
  wing.position.set(0, pin - 2 * pin * Math.cos(tang), pivot - 2 * pin * Math.sin(tang))
  wing.rotation.x = handle
}

// A mechanical iris drives a pair of smaller plated hooks either side of
// the longer black centre claw. Their roots are concealed under the dial.
export function switchclaw(h, material, piece, edge) {
  h.ring(rind, 0, 0, 0, 0.214, 0.071)
  h.ring(silver, 0, 0, 0, 0.164, 0.018)
  h.ribbon(
    night,
    0,
    0.306,
    [
      [0.161, 0.172],
      [0.373, 0.253],
      [0.699, 0.139],
      [0.883, 0.136],
      [1.193, 0.301],
      [1.443, 0.129],
      [1.317, -0.318],
      [0.776, -0.244],
      [0.338, -0.273],
      [0.17, -0.17],
    ],
    0.024,
  )
  for (let i = 0; i < 5; i++) {
    const z = 0.298 + i * 0.143
    h.ribbon(
      i % 2 ? rind : smoke,
      0,
      0.37,
      [
        [z, 0.111],
        [z + 0.065, 0.128],
        [z + 0.15, -0.235],
        [z + 0.104, -0.241],
      ],
      0.023,
    )
  }
  h.disk(ink, 0, 0, 1.349, 0.335, 0.36, 16)
  const iris = piece('Switchclaw iris', material)
  const out = []
  for (const side of [-1, 1]) {
    h.ring(rose, side * 0.063, 0, 0, 0.227, 0.021, pi * 1.37, 0.26)
    h.ring(silver, side * 0.068, 0, 0, 0.205, 0.012)
    h.ribbon(
      rose,
      side * 0.181,
      0.037,
      [
        [0.223, 0.163],
        [0.349, 0.209],
        [0.841, 0.108],
        [1.143, 0.277],
        [1.196, 0.188],
        [0.842, 0.033],
        [0.445, 0.076],
      ],
      0.008,
    )
    h.ribbon(
      ink,
      side * 0.182,
      0.046,
      [
        [0.66, -0.162],
        [0.96, -0.102],
        [1.032, -0.137],
        [1.233, -0.234],
        [1.038, -0.297],
        [0.738, -0.273],
      ],
      0.012,
    )
    for (let i = 0; i < 3; i++)
      h.disk(magenta, side * 0.214, -0.212, 0.78 + i * 0.091, 0.023, 0.015, 6)
    h.disk(silver, side * 0.19, 0, 1.349, 0.336, 0.073, 12)
    h.disk(night, side * 0.228, 0, 1.349, 0.306, 0.046, 20)
    h.disk(rind, side * 0.251, 0, 1.349, 0.186, 0.028, 14)
    h.ring(rose, side * 0.257, 0, 1.349, 0.278, 0.02)
    h.disk(rose, side * 0.279, 0, 1.349, 0.134, 0.044, 6)
    h.disk(magenta, side * 0.301, 0, 1.349, 0.077, 0.024, 6)
    for (let i = 0; i < 6; i++) {
      const a = (pi * i) / 3
      iris.ring(i % 2 ? magenta : silver, side * 0.271, 0, 0, 0.215, 0.027, 0.793, a)
      iris.ring(ink, side * 0.311, 0, 0, 0.113, 0.021, 0.793, a + 0.19)
    }
    const tine = piece(side < 0 ? 'Switchclaw port' : 'Switchclaw starboard', material)
    const plate = [
      [0.023, -0.144],
      [0.349, -0.207],
      [1.047, -0.16],
      [1.372, 0.094],
      [1.551, 0.482],
      [1.572, 0.848],
      [1.383, 0.569],
      [1.364, 0.46],
      [1.002, 0.158],
      [0.787, 0.173],
      [0.879, 0.102],
      [0.134, 0.141],
    ]
    tine.ribbon(zinc, 0, 0.067, plate, 0.011)
    for (const s of [-1, 1]) {
      tine.ribbon(
        pearl,
        0.033 * s,
        0.016,
        [
          [0.317, -0.191],
          [1.044, -0.148],
          [1.362, 0.101],
          [1.539, 0.461],
          [1.57, 0.838],
          [1.491, 0.477],
          [1.316, 0.159],
          [1.023, -0.071],
        ],
        0.005,
      )
      tine.ribbon(
        rose,
        0.042 * s,
        0.013,
        [
          [0.282, -0.069],
          [1.051, -0.023],
          [1.331, 0.198],
          [1.507, 0.566],
          [1.261, 0.269],
          [1.001, 0.083],
          [0.428, 0.021],
        ],
        0.004,
      )
      tine.ribbon(
        rind,
        0.048 * s,
        0.009,
        [
          [0.339, -0.038],
          [1.013, 0.009],
          [1.226, 0.139],
          [0.985, 0.038],
          [0.508, -0.016],
        ],
        0.002,
      )
      for (let i = 0; i < 4; i++)
        tine.disk(magenta, 0.054 * s, -0.021 + i * 0.007, 0.489 + i * 0.107, 0.019, 0.013, 8)
    }
    const part = tine.mesh()
    part.position.set(0.126 * side, 0, 1.349)
    out.push(part)
  }
  const shell = iris.mesh()
  shell.position.z = 1.349
  const fang = edge(
    'Switchclaw',
    (t) => {
      const z = 1.243 + t * (2.85 - 1.067 * t - 0.161 * t * t)
      const y = -0.226 - 0.621 * t + 2.082 * t * t
      return [z, y, z - 1.46 * t * (1 - t), y + (1 - t) * (0.461 + 0.593 * t)]
    },
    0.081,
  )
  out.push(shell, fang)
  return out
}

export function deploy(item, spread, turn = 0) {
  item.getObjectByName('Switchclaw port').rotation.x = 0.311 * spread
  item.getObjectByName('Switchclaw starboard').rotation.x = -0.432 * spread
  item.getObjectByName('Switchclaw iris').rotation.x = turn + 1.012 * spread
}

// A hollow bearded axe. Two load-bearing struts continue out of the haft,
// leaving the space behind the copper crescent open on both sides.
export function crescent(h, material, piece, edge) {
  h.cylinder(ochre, -1.407, 0.194, 5.018, 1.07, 12)
  h.cylinder(coal, -2.775, 0.212, 2.162, 1.105, 12)
  for (let i = 0; i < 16; i++) {
    const z = -1.606 + i * 0.165
    h.add(
      new T.TorusGeometry(0.201, 0.033, 5, 12).rotateX(0.299).scale(1, 1.111, 1.6),
      i % 4 === 0 ? copper : i % 2 ? leather : espresso,
      0,
      0,
      z,
    )
  }
  for (const z of [1.03, -0.915, -1.704, -2.883, -3.333, -4.394]) {
    h.cylinder(copper, z, 0.246, 0.125, 1.13, 12)
    h.cylinder(gild, z - 0.057, 0.254, 0.028, 1.11, 12)
  }
  h.cylinder(coal, 1.16, 0.257, 0.141, 1.05, 8)
  h.cylinder(gild, 1.228, 0.209, 0.06, 1.07, 8)
  h.cylinder(copper, 1.291, 0.118, 0.079, 1.09, 8)
  h.cylinder(coal, -3.823, 0.302, 1.164, 1.21, 10)
  h.cylinder(gild, -4.473, 0.193, 0.126, 1.08, 8)
  h.cylinder(copper, -4.574, 0.102, 0.117, 1, 8)
  h.ribbon(
    coal,
    0,
    0.307,
    [
      [-4.366, 0.103],
      [-4.13, 0.397],
      [-4.302, 0.979],
      [-3.61, 0.87],
      [-3.773, 0.402],
      [-3.413, 0.167],
      [-3.587, -0.323],
      [-4.22, -0.319],
    ],
    0.018,
  )
  h.ribbon(
    copper,
    0,
    0.337,
    [
      [-4.338, 0.923],
      [-4.292, 1.063],
      [-3.569, 0.935],
      [-3.591, 0.785],
    ],
    0.014,
  )
  h.ribbon(
    coal,
    0,
    0.223,
    [
      [-3.539, 0.12],
      [-3.431, -0.298],
      [-2.957, -0.588],
      [-2.344, -0.235],
      [-2.857, -0.754],
      [-3.751, -0.969],
      [-3.464, -0.698],
      [-3.316, -0.611],
      [-3.814, -0.347],
    ],
    0.021,
  )
  h.ribbon(
    coal,
    0,
    0.247,
    [
      [-4.287, 0.141],
      [-5.459, -0.193],
      [-5.642, -0.236],
      [-5.221, -0.569],
      [-4.442, -0.853],
      [-4.679, -0.573],
      [-4.845, -0.43],
      [-4.169, -0.272],
    ],
    0.017,
  )
  h.ribbon(
    copper,
    0,
    0.245,
    [
      [-4.067, -0.215],
      [-3.744, -0.207],
      [-3.823, -0.774],
      [-3.965, -0.986],
      [-4.121, -0.834],
    ],
    0.022,
  )
  for (const s of [-1, 1]) {
    h.ribbon(
      gild,
      0.132 * s,
      0.047,
      [
        [-4.23, 0.095],
        [-5.493, -0.252],
        [-5.036, -0.247],
        [-4.341, -0.109],
      ],
      0.009,
    )
    h.ribbon(
      copper,
      0.121 * s,
      0.042,
      [
        [-3.529, -0.25],
        [-2.963, -0.611],
        [-2.492, -0.367],
        [-2.909, -0.673],
        [-3.464, -0.418],
      ],
      0.009,
    )
    for (let j = 0; j < 3; j++)
      h.ribbon(
        gild,
        0.217 * s,
        0.037,
        [
          [-2.585 + j * 0.222, -0.016],
          [-2.494 + j * 0.222, 0.104],
          [-2.403 + j * 0.222, -0.016],
          [-2.494 + j * 0.222, -0.132],
        ],
        0.009,
      )
    h.disk(ochre, 0.27 * s, 0, -3.938, 0.422, 0.119, 12)
    h.disk(copper, 0.331 * s, 0, -3.938, 0.367, 0.054, 16)
    h.disk(coal, 0.359 * s, 0, -3.938, 0.327, 0.029, 24)
    h.ring(gild, 0.375 * s, 0, -3.938, 0.301, 0.014)
    for (let i = 0; i < 12; i++) {
      const angle = (i * pi) / 6
      h.add(
        new T.OctahedronGeometry().scale(0.019, 0.044, 0.022).rotateX(angle),
        i % 3 ? copper : gild,
        0.383 * s,
        0.263 * Math.cos(angle),
        -3.938 + 0.263 * Math.sin(angle),
      )
    }
    h.disk(gild, 0.388 * s, 0, -3.938, 0.177, 0.038, 28)
    h.disk(coal, 0.411 * s, 0.041, -3.875, 0.159, 0.019, 28)
    h.disk(pearl, 0.429 * s, 0.025, -3.842, 0.039, 0.015, 6)
    h.disk(copper, 0.423 * s, 0.112, -3.896, 0.024, 0.016, 6)
    h.ribbon(
      gild,
      0.173 * s,
      0.022,
      [
        [-4.146, 0.583],
        [-4.205, 0.879],
        [-3.764, 0.821],
        [-3.822, 0.599],
      ],
      0.01,
    )
    h.ribbon(
      coal,
      0.185 * s,
      0.016,
      [
        [-4.051, 0.613],
        [-4.115, 0.866],
        [-3.854, 0.809],
        [-3.921, 0.632],
      ],
      0.005,
    )
  }
  return edge(
    'Crescent',
    (t) => {
      const u = 2 * t - 1,
        z = -2.34 - 3.3 * t
      return [z, -0.834 + 0.596 * u * u, z, -1.978 + 1.741 * u * u]
    },
    0.121,
    76,
  )
}
