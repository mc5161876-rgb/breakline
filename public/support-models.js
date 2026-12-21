import { leverCapacity } from './duel.js'
import * as T from './three.js'

const black = 0x10151a,
  iron = 0x39414a,
  edge = 0x88959c,
  blue = 0x304357
const bronze = 0xbb7933,
  brass = 0xf2ba61,
  copper = 0xcf6c39,
  ivory = 0xffebbf
const walnut = 0x914629,
  oak = 0xb96836,
  olive = 0x666344,
  sand = 0x999162

// A single indexed draw for each independent part. Match the kit's UV convention
// for burnished edges so the normal wear shader also works on the moving parts.
function part(root, suffix, material) {
  const xyz = [],
    normals = [],
    colors = [],
    uv = [],
    indices = []
  const color = new T.Color()
  function add(g, tint, x, y, z) {
    const { position: p, normal: n } = g.attributes
    const base = xyz.length / 3
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      indices.push(base + (g.index ? g.index.getX(i) : i))
    color.setHex(tint)
    for (let i = 0; i < p.count; i++) {
      const X = x + p.getX(i),
        Y = y + p.getY(i),
        Z = z + p.getZ(i)
      const a = n.getX(i),
        b = n.getY(i),
        c = n.getZ(i)
      xyz.push(X, Y, Z)
      normals.push(a, b, c)
      const bevel = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < 0.996
      const light = (1 + 0.17 * b) * (bevel ? 1.17 : 1)
      colors.push(color.r * light, color.g * light, color.b * light)
      uv.push(0.62 + Z * 0.08 + (bevel ? 1 : 0), Y * 0.42 + X * 0.53)
    }
  }
  function box(color, x, y, z, w, h, d, angle = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(angle), color, x, y, z)
  }
  function tube(color, x, y, z, r, length, axis = 'z', segments = 14, tip = r) {
    const g = new T.CylinderGeometry(tip, r, length, segments)
    if (axis === 'z') g.rotateX(-Math.PI / 2)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    add(g, color, x, y, z)
  }
  function plate(color, x, w, outline, bevel = 0.012, holes = []) {
    const shape = new T.Shape(outline.map(([z, y]) => new T.Vector2(-z, y)))
    for (const hole of holes)
      shape.holes.push(new T.Path(hole.map(([z, y]) => new T.Vector2(-z, y))))
    const g = new T.ExtrudeGeometry(shape, {
      depth: w - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    })
    add(g.translate(0, 0, bevel - w / 2).rotateY(Math.PI / 2), color, x, 0, 0)
  }
  function build() {
    const geometry = new T.BufferGeometry()
    geometry.setIndex(indices)
    for (const [key, data] of Object.entries({ position: xyz, normal: normals, color: colors, uv }))
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3))
    const mesh = new T.Mesh(geometry, material)
    mesh.name = root.name + '_' + suffix
    root.add(mesh)
    return mesh
  }
  return { tube, box, plate, build }
}

function cartridge(p, x, y, z) {
  p.tube(brass, x, y, z + 0.06, 0.073, 0.45)
  p.tube(bronze, x, y, z + 0.28, 0.076, 0.028)
  p.tube(black, x, y, z + 0.303, 0.068, 0.023)
  p.tube(brass, x, y, z + 0.325, 0.081, 0.028)
  p.tube(copper, x, y, z + 0.34, 0.035, 0.009)
  p.tube(copper, x, y, z - 0.246, 0.062, 0.18, 'z', 12, 0.015)
}

function lever(root, metal) {
  const wood = part(
    root,
    'Stock',
    new T.MeshStandardMaterial({
      name: 'Walnut oil',
      map: metal.map,
      vertexColors: true,
      roughness: 0.48,
    }),
  )
  const p = part(root, 'Body', metal)
  // Raised comb leading into a narrow wrist, crescent brass buttplate.
  wood.plate(
    walnut,
    0,
    0.44,
    [
      [0.46, 0.11],
      [1.24, -0.21],
      [1.67, -0.25],
      [1.94, -0.08],
      [3.71, -0.15],
      [3.64, -0.69],
      [3.71, -1.27],
      [2.19, -1.03],
      [0.54, -0.42],
    ],
    0.069,
  )
  p.plate(
    bronze,
    0,
    0.51,
    [
      [3.6, -0.1],
      [3.8, -0.1],
      [3.74, -0.66],
      [3.81, -1.35],
      [3.61, -1.35],
      [3.55, -0.67],
    ],
    0.022,
  )
  p.plate(
    iron,
    0,
    0.47,
    [
      [0.51, 0.18],
      [1.02, -0.04],
      [1.14, -0.62],
      [0.46, -0.48],
    ],
    0.034,
  )
  wood.plate(
    oak,
    0,
    0.48,
    [
      [-3.99, -0.05],
      [-1.32, -0.04],
      [-1.32, -0.46],
      [-3.21, -0.45],
      [-3.94, -0.37],
    ],
    0.065,
  )
  for (const z of [-3.91, -1.41]) {
    p.box(bronze, 0, -0.225, z, 0.505, 0.495, 0.112)
    p.box(black, 0, -0.224, z - 0.068, 0.49, 0.478, 0.025)
  }
  // Octagonal blued barrel with a bright cut crown, magazine tube and sights.
  p.tube(blue, 0, 0.09, -3.84, 0.142, 5.31, 'z', 8, 0.109)
  p.tube(iron, 0, -0.177, -3.97, 0.115, 4.89)
  p.tube(bronze, 0, -0.177, -6.4, 0.124, 0.119)
  p.tube(black, 0, -0.177, -6.465, 0.069, 0.018)
  p.tube(edge, 0, 0.09, -6.491, 0.109, 0.026)
  p.tube(black, 0, 0.09, -6.505, 0.082, 0.024)
  for (const z of [-5.92, -3.89]) p.box(iron, 0, -0.032, z, 0.28, 0.529, 0.148)
  p.box(black, 0, 0.248, -5.92, 0.214, 0.076, 0.36)
  p.box(iron, 0, 0.32, -5.92, 0.049, 0.17, 0.111)
  p.tube(brass, 0, 0.405, -5.92, 0.038, 0.13)
  p.box(black, 0, 0.237, -1.901, 0.28, 0.07, 0.77, -0.041)
  for (const s of [-1, 1]) {
    p.box(blue, 0.101 * s, 0.316, -1.599, 0.121, 0.177, 0.092)
    p.tube(ivory, 0.095 * s, 0.359, -1.55, 0.023, 0.02)
    p.tube(edge, 0.158 * s, 0.27, -1.85, 0.055, 0.068, 'x')
  }
  // The side loading gate and inset dark tang contrast with the brass flats.
  p.plate(
    blue,
    0,
    0.45,
    [
      [-1.45, 0.16],
      [-1.24, 0.24],
      [0.35, 0.24],
      [0.74, 0.071],
      [0.64, -0.43],
      [0.11, -0.52],
      [-1.39, -0.43],
    ],
    0.039,
  )
  const frame = [
    [-1.3, 0.121],
    [-1.19, 0.19],
    [0.338, 0.19],
    [0.56, 0.03],
    [0.489, -0.31],
    [0.14, -0.387],
    [-1.21, -0.33],
    [-1.3, -0.24],
  ]
  const gate = [
    [-1.145, -0.118],
    [-1.073, -0.022],
    [-0.41, -0.022],
    [-0.328, -0.119],
    [-0.41, -0.218],
    [-1.07, -0.218],
  ]
  for (const s of [-1, 1]) {
    p.plate(bronze, s * 0.237, 0.041, frame, 0.009, s < 0 ? [gate] : [])
    for (const [z, y] of [
      [-1.213, 0.055],
      [0.344, 0.043],
      [-0.17, -0.238],
      [0.301, -0.241],
    ]) {
      p.tube(black, 0.267 * s, y, z, 0.051, 0.036, 'x')
      p.tube(edge, 0.281 * s, y, z, 0.034, 0.017, 'x', 8)
      p.box(black, 0.291 * s, y, z, 0.006, 0.011, 0.055, -0.36)
    }
    for (const z of [-3.66, -3.55, -3.44, -3.33, -3.22, -3.11]) {
      p.box(walnut, 0.242 * s, -0.23, z, 0.007, 0.151, 0.037, 0.43)
    }
    for (const angle of [-0.76, 0.76])
      p.box(brass, 0.262 * s, -0.058, 0.074, 0.011, 0.054, 0.276, angle)
    p.tube(brass, 0.217 * s, -0.537, 2.59, 0.164, 0.044, 'x', 8)
    p.tube(blue, 0.244 * s, -0.537, 2.59, 0.119, 0.023, 'x', 8)
    p.box(brass, 0.261 * s, -0.537, 2.59, 0.019, 0.112, 0.111, 0.79)
  }
  p.plate(black, -0.222, 0.023, gate, 0.003)
  p.box(brass, -0.248, 0.109, -0.791, 0.013, 0.021, 0.673)
  p.plate(brass, 0, 0.077, [
    [0.147, -0.462],
    [0.053, -0.699],
    [-0.072, -0.783],
    [0.067, -0.739],
    [0.243, -0.468],
  ])
  p.tube(iron, 0, -0.37, -0.262, 0.096, 0.566, 'x')
  p.tube(brass, 0, -0.37, -0.262, 0.052, 0.578, 'x')
  p.build()
  wood.build()
  const slide = part(root, 'Slide', metal)
  slide.tube(iron, 0, 0.191, -0.267, 0.134, 1.619)
  slide.box(edge, 0, 0.322, -0.267, 0.148, 0.023, 1.482)
  slide.plate(black, 0, 0.137, [
    [0.38, 0.16],
    [0.41, 0.344],
    [0.669, 0.412],
    [0.72, 0.349],
    [0.51, 0.266],
    [0.54, 0.123],
  ])
  for (let i = 0; i < 5; i++)
    slide.box(bronze, 0, 0.384 + i * 0.01, 0.484 + i * 0.037, 0.167, 0.036, 0.011)
  slide.build()
  // Pivot about the receiver pin. The open loop clears both trigger and wrist.
  const loop = part(root, 'Loop', metal)
  loop.plate(
    blue,
    0,
    0.164,
    [
      [-0.087, 0.012],
      [0.058, 0.029],
      [0.104, -0.422],
      [0.23, -0.51],
      [0.611, -0.51],
      [1.24, -0.698],
      [1.56, -0.704],
      [1.688, -0.591],
      [1.562, -0.258],
      [1.72, -0.284],
      [1.826, -0.637],
      [1.656, -0.819],
      [1.231, -0.825],
      [0.572, -0.61],
      [0.17, -0.61],
      [0.002, -0.481],
    ],
    0.021,
  )
  loop.box(iron, 0, -0.319, 0.636, 0.154, 0.468, 0.084, 0.177)
  loop.plate(blue, 0, 0.124, [
    [0.59, -0.056],
    [1.714, -0.238],
    [1.657, -0.335],
    [0.59, -0.143],
  ])
  loop.build().position.set(0, -0.37, -0.262)
  const round = part(root, 'Mag', metal)
  cartridge(round, 0, 0, 0)
  round.build().visible = false
}

function belt(root, metal) {
  const p = part(root, 'Body', metal)
  // Heavy square trunnion and folded steel feed cover.
  p.plate(
    iron,
    0,
    0.705,
    [
      [-2.28, 0.15],
      [-2.004, 0.302],
      [0.925, 0.302],
      [1.05, 0.201],
      [0.92, -0.302],
      [0.44, -0.486],
      [-1.82, -0.503],
      [-2.28, -0.365],
    ],
    0.061,
  )
  const lid = part(root, 'Cover', metal)
  lid.plate(
    olive,
    0,
    0.78,
    [
      [-1.931, 0.176],
      [-1.717, 0.437],
      [0.568, 0.437],
      [0.918, 0.25],
      [0.91, 0.143],
      [-1.88, 0.13],
    ],
    0.042,
  )
  lid.box(black, 0, 0.465, -0.609, 0.468, 0.073, 2.185)
  for (let i = 0; i < 14; i++) lid.box(iron, 0, 0.529, -1.609 + i * 0.148, 0.509, 0.068, 0.089)
  lid.box(black, 0, 0.368, 0.53, 0.59, 0.2, 0.387)
  lid.box(edge, 0, 0.45, 0.535, 0.429, 0.085, 0.239)
  for (const s of [-1, 1]) {
    lid.box(iron, 0.212 * s, 0.579, 0.564, 0.117, 0.247, 0.29)
    lid.tube(black, 0.287 * s, 0.562, 0.566, 0.099, 0.078, 'x', 12)
    lid.tube(sand, 0.331 * s, 0.562, 0.566, 0.048, 0.016, 'x', 8)
    lid.box(ivory, 0.202 * s, 0.634, 0.716, 0.058, 0.038, 0.019)
    p.plate(olive, 0.356 * s, 0.067, [
      [-1.912, -0.279],
      [-1.681, -0.375],
      [0.36, -0.375],
      [0.592, -0.227],
      [0.637, 0.094],
      [-1.921, 0.094],
    ])
    p.box(black, 0.412 * s, -0.083, -0.31, 0.074, 0.189, 1.227)
    p.box(black, 0.411 * s, 0.145, -1.321, 0.06, 0.06, 0.694)
    for (const z of [-1.79, -0.711, 0.415, 0.765]) {
      p.tube(iron, 0.396 * s, -0.243, z, 0.059, 0.063, 'x')
      p.tube(edge, 0.424 * s, -0.243, z, 0.037, 0.022, 'x', 6)
    }
    p.box(black, s * 0.401, 0.088, -1.097, 0.065, 0.222, 1.123)
    p.tube(iron, s * 0.392, 0.232, -1.804, 0.129, 0.131, 'x')
    p.tube(edge, s * 0.464, 0.232, -1.804, 0.071, 0.015, 'x', 8)
    for (let i = 0; i < 4; i++)
      p.box(sand, 0.402 * s, 0.279, -0.238 + 0.095 * i, 0.023, 0.138, 0.043, -0.42)
  }
  // The rail and rear sight hinge with the lid. Keep the feed tray stationary.
  const cover = lid.build()
  cover.geometry.translate(0, -0.232, 1.804)
  cover.position.set(0, 0.232, -1.804)
  p.box(black, 0, 0.305, -1.105, 0.697, 0.047, 0.973)
  p.tube(edge, 0, 0.342, -1.493, 0.044, 0.577, 'x')
  p.tube(iron, 0, 0.34, -0.79, 0.053, 0.589, 'x')
  p.box(black, 0, -0.38, -1.007, 0.95, 0.285, 1.342)
  // Stepped muzzle and gas tube behind a perforated handguard.
  p.tube(iron, 0, 0.066, -4.269, 0.164, 4.665)
  p.tube(black, 0, -0.232, -3.806, 0.115, 3.444)
  for (let i = 0; i < 9; i++) p.tube(black, 0, 0.066, -4.46 - 0.076 * i, 0.203, 0.041)
  p.tube(black, 0, 0.066, -6.318, 0.203, 0.665)
  p.tube(edge, 0, 0.066, -6.643, 0.194, 0.037)
  p.tube(black, 0, 0.066, -6.662, 0.134, 0.039)
  for (let i = 0; i < 4; i++) p.tube(iron, 0, 0.066, -6.091 - 0.141 * i, 0.216, 0.094)
  p.box(iron, 0, 0.014, -5.48, 0.423, 0.762, 0.291)
  p.box(black, 0, 0.429, -5.48, 0.409, 0.101, 0.356)
  p.box(sand, 0, 0.554, -5.48, 0.065, 0.244, 0.078)
  p.box(black, 0, -0.216, -3.234, 0.464, 0.432, 2.237)
  for (const s of [-1, 1]) {
    p.box(iron, 0.186 * s, 0.521, -5.48, 0.059, 0.35, 0.207)
    const vents = []
    for (let i = 0; i < 7; i++) {
      const z = -4.19 + i * 0.279
      vents.push([
        [z, -0.001],
        [z + 0.065, 0.158],
        [z + 0.231, 0.158],
        [z + 0.17, -0.001],
      ])
      p.box(iron, 0.256 * s, -0.22, z + 0.11, 0.1, 0.274, 0.084, -0.21)
    }
    p.plate(
      olive,
      0.243 * s,
      0.108,
      [
        [-4.393, 0.117],
        [-4.213, 0.299],
        [-2.14, 0.299],
        [-2.112, -0.153],
        [-4.209, -0.153],
      ],
      0.016,
      vents,
    )
    // Bipod folded rearward, with serrated foot pads.
    p.tube(black, 0.258 * s, -0.262, -5.433, 0.166, 0.242, 'x')
    p.tube(edge, 0.383 * s, -0.262, -5.433, 0.095, 0.022, 'x', 8)
    p.box(olive, 0.348 * s, -0.361, -4.408, 0.157, 0.151, 2.151, 0.088)
    p.box(black, 0.348 * s, -0.46, -3.507, 0.194, 0.239, 0.32, 0.1)
    for (let i = 0; i < 4; i++)
      p.box(iron, 0.351 * s, -0.588, -3.399 - 0.074 * i, 0.207, 0.041, 0.036)
  }
  p.plate(black, 0, 0.117, [
    [-0.392, -0.355],
    [-0.339, -0.754],
    [0.277, -0.753],
    [0.333, -0.4],
    [0.422, -0.4],
    [0.389, -0.861],
    [-0.408, -0.861],
    [-0.487, -0.355],
  ])
  p.box(edge, 0, -0.635, 0.07, 0.126, 0.312, 0.071, 0.39)
  p.plate(
    black,
    0,
    0.431,
    [
      [0.267, -0.378],
      [0.868, -0.411],
      [1.21, -1.782],
      [0.575, -1.779],
    ],
    0.067,
  )
  for (let i = 0; i < 8; i++)
    p.box(iron, 0, -0.781 - 0.117 * i, 0.695 + 0.026 * i, 0.455, 0.032, 0.52)
  p.plate(
    olive,
    0,
    0.534,
    [
      [0.785, 0.217],
      [2.311, 0.098],
      [2.73, -0.029],
      [3.676, -0.036],
      [3.759, -1.442],
      [3.056, -1.349],
      [2.409, -0.586],
      [1.013, -0.281],
    ],
    0.055,
  )
  p.box(black, 0, -0.765, 3.745, 0.611, 1.517, 0.161, 0.058)
  for (const s of [-1, 1]) {
    p.box(iron, 0.258 * s, -0.116, 2.281, 0.076, 0.17, 1.857, 0.037)
    p.tube(black, 0.285 * s, -0.531, 3.274, 0.192, 0.071, 'x')
    p.tube(olive, 0.325 * s, -0.531, 3.274, 0.114, 0.027, 'x', 8)
  }
  p.build()
  const slide = part(root, 'Slide', metal)
  slide.box(edge, -0.472, -0.091, -0.392, 0.071, 0.094, 0.721)
  slide.tube(iron, -0.631, -0.091, -0.636, 0.084, 0.411, 'x')
  slide.tube(black, -0.857, -0.091, -0.636, 0.113, 0.155, 'x', 8)
  slide.build()
  const box = part(root, 'Mag', metal)
  box.plate(
    olive,
    0,
    1.172,
    [
      [-1.626, -0.456],
      [-0.306, -0.456],
      [-0.302, -1.618],
      [-0.443, -1.723],
      [-1.494, -1.723],
      [-1.626, -1.6],
    ],
    0.064,
  )
  box.box(black, 0, -0.533, -0.961, 1.258, 0.158, 1.392)
  for (const s of [-1, 1]) {
    for (const z of [-1.489, -0.448]) box.box(iron, 0.606 * s, -1.104, z, 0.081, 1.044, 0.128)
    box.box(black, 0.589 * s, -1.032, -0.972, 0.029, 0.435, 0.661)
    for (let i = 0; i < 3; i++)
      box.box(sand, 0.614 * s, -1.032, -1.117 + i * 0.153, 0.023, 0.266, 0.079, -0.4)
  }
  const feed = part(root, 'Feed', metal)
  for (const [x, y] of [
    [-0.458, 0.099],
    [-0.632, 0.133],
    [-0.802, 0.087],
    [-0.934, -0.024],
    [-0.942, -0.203],
    [-0.845, -0.352],
    [-0.678, -0.436],
  ]) {
    cartridge(feed, x, y, -1.117)
    feed.tube(iron, x, y, -1.115, 0.092, 0.146)
    feed.tube(black, x, y, -0.956, 0.091, 0.066)
  }
  const rounds = feed.build()
  box.build().add(rounds)
}

export function supportModel(id) {
  const root = new T.Group()
  root.name = id
  const map = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  map.needsUpdate = true
  const metal = new T.MeshStandardMaterial({
    name: 'Satin steel',
    vertexColors: true,
    metalness: 0.52,
    roughness: 0.44,
    map,
  })
  const end = part(root, 'End', metal)
  const muzzle = id === 'Lever' ? -6.5 : -6.66
  end.tube(black, 0, 0.077, muzzle - 0.685, 0.204, 1.42)
  end.tube(iron, 0, 0.077, muzzle - 0.74, 0.214, 1.181)
  end.build().visible = false
  if (id === 'Lever') lever(root, metal)
  else belt(root, metal)
  return root
}

// Sample the same feed mechanism and palm target in first person, on other
// players and when seeking a replay. All coordinates are in receiver space.
export function animatePrimaryAction(root, shotAgeTicks = Infinity, progress, player) {
  const step = T.MathUtils.smoothstep
  const t = progress ?? 1
  const mag = root.getObjectByName(root.name + '_Mag')
  const slide = root.getObjectByName(root.name + '_Slide')
  if (root.name === 'Lever') {
    const rack = step(shotAgeTicks, 4, 14) - step(shotAgeTicks, 17, 28)
    root.getObjectByName('Lever_Loop').rotation.x = 1.17 * rack
    slide.position.z = 0.655 * rack
    const first = player?.reloadStartAmmo == null || player.ammo === player.reloadStartAmmo
    const last = t >= 1 || player?.ammo == null || player.ammo === leverCapacity - 1
    const raise = step(t, 0.15, 0.525)
    const press = step(t, 0.54, 0.75)
    const withdraw = step(t, 0.73, 0.99)
    // Place the case nose in the gate first, then press the rim through.
    mag.visible = t > 0.14 && t < 0.755
    mag.position.set(
      -0.342 - 0.52 * (1 - raise) + 0.204 * press,
      -0.119 - 1.86 * (1 - raise),
      -0.73 + 0.59 * (1 - raise) - 0.19 * press,
    )
    mag.rotation.set(0.49 * (1 - raise), -0.2 * (1 - press), 0)
    const hold = (first ? step(t, 0, 0.27) : 1) * (last ? 1 - withdraw : 1)
    const reach = (first ? step(t, 0, 0.145) : 1) * (last ? 1 - withdraw : 1)
    const palm = new T.Vector3(
      -0.155 - 0.06 * raise - 0.175 * press,
      -0.147 - 0.345 * raise,
      0.315 + 0.08 * raise,
    )
      .applyQuaternion(mag.quaternion)
      .add(mag.position)
    // During a string of inserts only the wrist drops for the next round.
    if (!last && withdraw) palm.lerp(new T.Vector3(-1.076491, -2.239503, 0.036042), withdraw)
    return { root, palm, reach, roll: hold, press: press - withdraw, rack }
  }

  const cycle = step(shotAgeTicks, 0, 1.7) - step(shotAgeTicks, 1.7, 4.95)
  slide.position.z = 0.313 * cycle
  const cover = root.getObjectByName('Belt_Cover')
  const feed = mag.getObjectByName('Belt_Feed')
  const open = step(t, 0.084, 0.185) - step(t, 0.803, 0.881)
  const latch = step(t, 0.872, 0.89) - step(t, 0.89, 0.921)
  cover.rotation.x = -1.23 * open - 0.033 * latch
  // Remove the old box, lower it below frame, then bring the full one up
  // along a separate arc. The brass links follow the box until laid flat.
  const drop = step(t, 0.289, 0.412) - step(t, 0.492, 0.682)
  const replace = step(t, 0.41, 0.49)
  mag.position.set((-1.32 + 0.68 * replace) * drop, -4.78 * drop, 0.41 * drop)
  mag.rotation.set(0.095 * drop, (-0.21 + 0.45 * replace) * drop, -0.132 * drop)
  const loose = step(t, 0.172, 0.247) - step(t, 0.7, 0.786)
  feed.position.set(0.083 * cycle - 0.15 * loose, 0.029 * cycle - 0.21 * loose, 0)
  feed.visible = player?.ammo !== 0 || (t >= 0.45 && (player?.reloadProgress ?? t) < 1)
  const grab = step(t, 0, 0.084) - step(t, 0.882, 1)
  const onLid = 1 - step(t, 0.178, 0.282) + step(t, 0.777, 0.81)
  const guide = step(t, 0.683, 0.747) - step(t, 0.777, 0.81)
  const palm = new T.Vector3(-0.65, -1.45, -0.89).applyQuaternion(mag.quaternion).add(mag.position)
  palm.lerp(new T.Vector3(-0.99, 0.046, -1.07), guide)
  palm.lerp(
    new T.Vector3(-0.49, 0.14, 2.176).applyQuaternion(cover.quaternion).add(cover.position),
    onLid,
  )
  return { root, palm, reach: grab, open, guide, onLid, latch, drop }
}
