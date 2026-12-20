import * as T from './three.js'

// A single bevel, a single set of lacquered scales. The two knives share
// their geometry, paint and pivot so the left glove can mirror the right.
const black = 0x131625,
  coal = 0x33313c,
  red = 0xe32228,
  wine = 0x661826
const gold = 0xe7bc72,
  bright = 0xffe6ae
const pi = Math.PI
export function shearPair(metal, piece, edge) {
  const pair = new T.Group()
  pair.name = 'Shear'
  pair.visible = false
  const label = 'Shear long'
  const group = new T.Group()
  group.name = label
  const h = piece(label + ' fittings', metal)
  h.ring(black, 0, 0, 0, 0.222, 0.069)
  h.ring(gold, 0, 0, 0, 0.178, 0.018)
  h.ribbon(
    black,
    0,
    0.308,
    [
      [0.154, 0.144],
      [0.32, 0.241],
      [0.716, 0.158],
      [1.138, 0.224],
      [1.374, 0.292],
      [1.476, -0.211],
      [1.265, -0.314],
      [0.89, -0.227],
      [0.443, -0.254],
      [0.143, -0.117],
    ],
    0.024,
  )
  // Separate lacquered scales with a raised cross stitch.
  for (let i = 0; i < 7; i++) {
    const z = 0.273 + i * 0.126
    h.ribbon(
      i % 2 ? coal : black,
      0,
      0.391,
      [
        [z, 0.156],
        [z + 0.049, 0.153],
        [z + 0.135, -0.186],
        [z + 0.081, -0.19],
      ],
      0.018,
    )
  }
  h.ribbon(
    red,
    0,
    0.364,
    [
      [1.078, -0.21],
      [1.274, -0.393],
      [1.382, -0.576],
      [1.221, -0.531],
      [1.043, -0.369],
      [0.882, -0.207],
    ],
    0.018,
  )
  h.ribbon(
    gold,
    0,
    0.259,
    [
      [1.257, 0.201],
      [1.302, 0.411],
      [1.182, 0.541],
      [1.36, 0.488],
      [1.55, 0.247],
    ],
    0.013,
  )
  for (const s of [-1, 1]) {
    h.ring(red, s * 0.061, 0, 0, 0.222, 0.024, pi * 1.46, 0.52)
    h.ring(gold, s * 0.072, 0, 0, 0.249, 0.012, pi * 1.48, 0.47)
    h.ribbon(
      wine,
      s * 0.195,
      0.021,
      [
        [0.28, 0.124],
        [1.072, 0.124],
        [1.14, 0.02],
        [0.371, -0.196],
      ],
      0.008,
    )
    for (let j = 0; j < 6; j++) {
      const z = 0.364 + j * 0.123
      h.ribbon(
        red,
        s * 0.213,
        0.018,
        [
          [z, 0.143],
          [z + 0.033, 0.135],
          [z + 0.13, -0.103],
          [z + 0.086, -0.114],
        ],
        0.005,
      )
      h.ribbon(
        gold,
        s * 0.217,
        0.01,
        [
          [z + 0.108, 0.127],
          [z + 0.133, 0.13],
          [z + 0.031, -0.107],
          [z + 0.01, -0.111],
        ],
        0.003,
      )
    }
    h.ribbon(
      gold,
      s * 0.182,
      0.023,
      [
        [1.02, -0.29],
        [1.216, -0.359],
        [1.331, -0.53],
        [1.26, -0.468],
        [1.159, -0.387],
      ],
      0.008,
    )
    // Twin knurled stops and a flush hex fastener.
    h.disk(black, s * 0.102, 0, 1.436, 0.334, 0.131, 16)
    h.disk(gold, s * 0.175, 0, 1.436, 0.301, 0.083, 24)
    h.disk(wine, s * 0.214, 0, 1.436, 0.248, 0.047, 24)
    h.disk(red, s * 0.237, 0, 1.436, 0.214, 0.024, 24)
    h.ring(black, s * 0.246, 0, 1.436, 0.166, 0.024)
    for (let j = 0; j < 10; j++) {
      const theta = (j * pi) / 5
      h.disk(
        bright,
        s * 0.245,
        0.239 * Math.cos(theta),
        1.436 + 0.239 * Math.sin(theta),
        0.017,
        0.022,
        6,
      )
    }
    h.disk(gold, s * 0.248, 0, 1.436, 0.147, 0.085, 14)
    h.disk(black, s * 0.296, 0, 1.436, 0.108, 0.029, 8)
    h.disk(bright, s * 0.319, 0, 1.436, 0.064, 0.018, 6)
  }
  const blade = edge(
    label,
    (t) => {
      const z = 1.451 + 3.479 * t
      const y = -0.263 - 0.19 * Math.sin(t * pi) + 0.763 * t ** 3
      const belly = 0.472 + 0.214 * Math.sin(pi * t)
      return [z, y, z - 0.316 * t * (1 - t), y + belly * (1 - t ** 7)]
    },
    0.089,
    61,
  )
  const wedge = piece(label + ' shoulder', metal)
  // The narrow gap below the fuller continues past the shoulder.
  wedge.ribbon(
    black,
    0,
    0.126,
    [
      [1.45, -0.126],
      [1.83, -0.483],
      [2.65, -0.616],
      [3.24, -0.495],
      [2.54, -0.532],
      [1.86, -0.407],
      [1.61, -0.11],
    ],
    0.012,
  )
  for (const s of [-1, 1])
    wedge.ribbon(
      gold,
      0.071 * s,
      0.014,
      [
        [1.644, -0.307],
        [1.882, -0.467],
        [2.636, -0.586],
        [1.86, -0.431],
      ],
      0.004,
    )
  group.add(h.mesh(), wedge.mesh(), blade)
  const twin = group.clone()
  twin.name = 'Shear hook'
  twin.visible = false
  pair.add(group, twin)
  return pair
}
