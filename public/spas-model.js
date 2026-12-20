import { spasCapacity } from './duel.js'
import * as T from './three.js'

// A weathered, blued finish under the shared scuff and brushed-metal shader.
// Keep UV.x in the second repeat only along exposed edges (see finish.js).
function patina() {
  const w = 512,
    h = 128
  const pixels = new Uint8Array(4 * w * h)
  let seed = 82973
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = Float32Array.from({ length: w * h }, rand)
  function grain(x, y, size) {
    const i = Math.floor(x / size),
      j = Math.floor(y / size)
    const a = x / size - i,
      b = y / size - j
    const row = (k) => T.MathUtils.lerp(noise[i + k * w], noise[i + 1 + k * w], a)
    return T.MathUtils.lerp(row(j), row(j + 1), b)
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const cloud = grain(x, y, 16) * 0.45 + grain(x, y, 8) * 0.32 + grain(x, y, 4) * 0.23
      const v = 63 + cloud * 166 + rand() * 41
      const tint = Math.max(0, cloud - 0.42)
      pixels.set(
        [v - tint * 96, Math.min(255, v + tint * 28), Math.min(255, v + tint * 11), 255],
        (x + y * w) * 4,
      )
    }
  const map = new T.DataTexture(pixels, w, h)
  map.wrapS = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const black = 0x10151b,
  rubber = 0x242d32,
  blued = 0x385359,
  gunmetal = 0x424b50,
  steel = 0x77868a,
  worn = 0x9ca3a0,
  teal = 0x37686c,
  brass = 0xd4984d

// Bake every rigid section into a single draw. The world actors share the
// geometry and material with the local rig, but animate independently.
function part(name, material) {
  const indices = [],
    positions = [],
    normals = [],
    colors = [],
    uv = []
  const color = new T.Color()
  function add(g, tint, x, y, z) {
    const { position: p, normal: n } = g.attributes
    const start = positions.length / 3
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      indices.push(start + (g.index ? g.index.getX(i) : i))
    color.setHex(tint)
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + x,
        Y = p.getY(i) + y,
        Z = p.getZ(i) + z
      const nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i)
      positions.push(X, Y, Z)
      normals.push(nx, ny, nz)
      const bevel = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) < 0.998
      const edge = bevel && tint !== black && tint !== rubber
      const brightness = (edge ? 1.42 : 1) * (1 + 0.17 * ny)
      colors.push(color.r * brightness, color.g * brightness, color.b * brightness)
      uv.push((Z + 6.8 + X * 0.5) / 11.4 + (edge ? 1 : 0), 0.68 + (Y + X * 0.71) * 0.28)
    }
  }
  const box = (tint, x, y, z, w, h, d, tilt = 0) =>
    add(new T.BoxGeometry(w, h, d).rotateX(tilt), tint, x, y, z)
  function pin(tint, x, y, z, r, d, side = false, segments = 16) {
    add(
      new T.CylinderGeometry(r, r, d, segments)
        .rotateX(Math.PI / 2)
        .rotateY(side ? Math.PI / 2 : 0),
      tint,
      x,
      y,
      z,
    )
  }
  function panel(tint, x, width, outline, bevel = 0.01, holes = []) {
    const shape = new T.Shape(outline.map(([z, y]) => new T.Vector2(-z, y)))
    for (const [z, y, r] of holes) {
      const hole = new T.Path()
      hole.absarc(-z, y, r, 0, 2 * Math.PI, true)
      shape.holes.push(hole)
    }
    const g = new T.ExtrudeGeometry(shape, {
      depth: width - 2 * bevel,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: 6,
    })
    add(g.translate(0, 0, bevel - width / 2).rotateY(Math.PI / 2), tint, x, 0, 0)
  }
  function section(tint, front, back, outline, bevel = 0.01) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: back - front - 2 * bevel,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    })
    add(g, tint, 0, 0, front + bevel)
  }
  function build() {
    const g = new T.BufferGeometry()
    g.setIndex(indices)
    for (const [key, values] of Object.entries({
      position: positions,
      normal: normals,
      color: colors,
      uv,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(values, key === 'uv' ? 2 : 3))
    const mesh = new T.Mesh(g, material)
    mesh.name = name
    return mesh
  }
  return { box, pin, panel, section, build }
}

function body(material) {
  const { box, pin, panel, section, build } = part('Spas_Body', material)
  // Extended tubes, knurled collar, raised front blade and sight ears.
  pin(gunmetal, 0, 0.04, -3.9, 0.137, 5.04, false, 28)
  pin(blued, 0, -0.265, -3.78, 0.151, 4.74, false, 24)
  pin(black, 0, 0.04, -6.43, 0.119, 0.024)
  pin(steel, 0, 0.04, -6.44, 0.105, 0.02)
  pin(black, 0, 0.04, -6.45, 0.092, 0.021)
  for (const z of [-6.34, -6.21, -5.74, -5.56]) pin(black, 0, 0.04, z, 0.148, 0.038)
  pin(blued, 0, 0.04, -6.27, 0.153, 0.121)
  pin(gunmetal, 0, -0.265, -6.145, 0.163, 0.16)
  pin(steel, 0, -0.265, -6.231, 0.13, 0.018)
  pin(black, 0, -0.265, -6.246, 0.061, 0.024)
  for (let i = 0; i < 6; i++) pin(black, 0, -0.265, -6.19 + i * 0.02, 0.167, 0.009)
  panel(
    gunmetal,
    0,
    0.32,
    [
      [-5.98, 0.16],
      [-5.82, 0.16],
      [-5.82, -0.39],
      [-5.98, -0.39],
    ],
    0.019,
  )
  box(steel, 0, 0.18, -5.9, 0.24, 0.047, 0.33)
  box(black, 0, 0.29, -5.9, 0.044, 0.205, 0.06)
  pin(0xff972d, 0, 0.368, -5.86, 0.023, 0.03)
  for (const s of [-1, 1]) {
    panel(
      blued,
      s * 0.112,
      0.035,
      [
        [-6, 0.19],
        [-5.96, 0.35],
        [-5.88, 0.38],
        [-5.82, 0.19],
      ],
      0.007,
    )
    pin(black, s * 0.171, -0.09, -5.9, 0.055, 0.058, true)
    pin(steel, s * 0.203, -0.09, -5.9, 0.03, 0.018, true, 6)
  }

  // Rolled heat shield with open ventilation slots above the sliding fore-end.
  box(black, 0, 0.119, -3.52, 0.38, 0.113, 3.84)
  section(gunmetal, -5.41, -1.59, [
    [-0.25, 0.12],
    [-0.19, 0.232],
    [0.19, 0.232],
    [0.25, 0.12],
  ])
  for (const s of [-1, 1]) {
    panel(
      blued,
      s * 0.225,
      0.054,
      [
        [-5.43, 0.168],
        [-1.56, 0.168],
        [-1.56, -0.13],
        [-5.31, -0.13],
        [-5.43, -0.028],
      ],
      0.008,
      Array.from({ length: 15 }, (_, i) => [-5.258 + i * 0.247, 0.041, 0.075]),
    )
    box(black, s * 0.17, 0.051, -3.48, 0.02, 0.18, 3.77)
    box(steel, s * 0.246, -0.087, -3.49, 0.022, 0.028, 3.67)
    box(steel, s * 0.146, 0.244, -3.5, 0.022, 0.012, 3.68)
  }
  for (let i = 0; i < 16; i++) box(black, 0, 0.244, -5.258 + i * 0.23, 0.19, 0.006, 0.115)
  pin(steel, 0, -0.265, -5.28, 0.175, 0.13)
  pin(black, 0, -0.265, -5.37, 0.166, 0.05)

  // Faceted receiver, inset shell gate, release and fasteners.
  section(
    blued,
    -1.58,
    0.98,
    [
      [-0.267, -0.404],
      [-0.267, 0.136],
      [-0.21, 0.262],
      [-0.154, 0.292],
      [0.154, 0.292],
      [0.21, 0.262],
      [0.267, 0.136],
      [0.267, -0.404],
      [0.21, -0.46],
      [-0.21, -0.46],
    ],
    0.027,
  )
  box(black, 0, 0.314, -0.35, 0.126, 0.015, 2.32)
  box(steel, 0, 0.328, -0.35, 0.047, 0.011, 2.29)
  box(black, 0, -0.488, -0.977, 0.31, 0.017, 0.96)
  box(steel, 0, -0.498, -1.03, 0.216, 0.022, 0.68)
  for (const s of [-1, 1]) {
    panel(
      teal,
      s * 0.284,
      0.04,
      [
        [-1.48, 0.096],
        [-0.23, 0.096],
        [0.06, -0.04],
        [0.85, -0.04],
        [0.85, -0.36],
        [-1.45, -0.36],
      ],
      0.014,
    )
    box(gunmetal, s * 0.3, -0.3, -0.92, 0.024, 0.035, 0.96)
    box(steel, s * 0.303, -0.32, -0.95, 0.018, 0.008, 0.91)
    for (const [z, y] of [
      [-0.356, -0.22],
      [0.64, -0.222],
      [-1.42, -0.254],
      [0.39, 0.136],
    ]) {
      pin(black, s * 0.305, y, z, 0.067, 0.041, true)
      pin(steel, s * 0.331, y, z, 0.046, 0.016, true)
      pin(black, s * 0.341, y, z, 0.022, 0.008, true, 6)
    }
    for (let j = 0; j < 5; j++)
      box(gunmetal, s * 0.308, -0.228, 0.03 + j * 0.052, 0.019, 0.11, 0.019, -0.12)
  }
  panel(
    black,
    0.304,
    0.022,
    [
      [-1.318, 0.125],
      [-0.34, 0.125],
      [-0.24, 0.04],
      [-0.24, -0.14],
      [-1.318, -0.14],
    ],
    0.005,
  )
  box(steel, 0.326, 0.014, -0.896, 0.021, 0.181, 0.756)
  box(black, 0.344, 0.022, -0.658, 0.028, 0.044, 0.194)
  pin(gunmetal, 0.42, 0.014, -0.746, 0.053, 0.153, true)
  pin(black, 0.52, 0.014, -0.746, 0.073, 0.093, true)
  pin(black, -0.332, -0.014, -0.423, 0.087, 0.08, true)
  pin(gunmetal, -0.38, -0.014, -0.423, 0.071, 0.04, true)
  pin(brass, -0.404, -0.014, -0.423, 0.037, 0.014, true)
  // Mark the left side with a recessed plate and a small worn '12'.
  panel(
    gunmetal,
    -0.312,
    0.027,
    [
      [-1.323, 0.02],
      [-0.696, 0.02],
      [-0.696, -0.181],
      [-1.323, -0.181],
    ],
    0.008,
  )
  box(black, -0.329, -0.075, -0.999, 0.011, 0.155, 0.566)
  for (const [index, row] of ['010111', '110001', '010111', '010100', '010111'].entries()) {
    for (let j = 0; j < row.length; j++)
      if (row[j] === '1')
        box(worn, -0.338, -0.025 - index * 0.025, -1.237 + j * 0.026, 0.008, 0.025, 0.026)
  }
  for (let i = 0; i < 11; i++)
    box(
      i % 4 === 0 ? steel : gunmetal,
      -0.337,
      -0.076,
      -1.015 + i * 0.022,
      0.007,
      0.097,
      0.008 + (i % 3) * 0.004,
    )
  // Rear peep and protective wings.
  box(black, 0, 0.343, 0.491, 0.389, 0.069, 0.604)
  box(gunmetal, 0, 0.398, 0.47, 0.262, 0.061, 0.221)
  for (const s of [-1, 1]) {
    panel(gunmetal, s * 0.17, 0.058, [
      [0.241, 0.372],
      [0.351, 0.536],
      [0.569, 0.536],
      [0.69, 0.372],
    ])
    pin(black, s * 0.201, 0.455, 0.452, 0.056, 0.078, true)
    pin(steel, s * 0.248, 0.455, 0.452, 0.033, 0.024, true, 6)
    box(worn, s * 0.17, 0.488, 0.604, 0.034, 0.031, 0.017)
  }

  // Guard, trigger, swept rubber pistol grip and hinged skeleton stock.
  panel(black, 0, 0.144, [
    [-0.546, -0.468],
    [-0.475, -0.815],
    [-0.325, -0.917],
    [0.39, -0.917],
    [0.43, -0.464],
    [0.324, -0.464],
    [0.29, -0.831],
    [-0.316, -0.831],
    [-0.398, -0.78],
    [-0.459, -0.48],
  ])
  panel(steel, 0, 0.093, [
    [0.08, -0.46],
    [-0.03, -0.61],
    [-0.036, -0.721],
    [-0.135, -0.76],
    [-0.049, -0.753],
    [0.039, -0.704],
    [0.166, -0.46],
  ])
  panel(
    rubber,
    0,
    0.42,
    [
      [0.276, -0.414],
      [0.894, -0.406],
      [0.863, -0.654],
      [1.127, -1.651],
      [1.062, -1.762],
      [0.578, -1.762],
      [0.588, -1.542],
      [0.344, -0.853],
    ],
    0.043,
  )
  for (let i = 0; i < 8; i++)
    box(black, 0, -0.864 - i * 0.106, 0.638 + i * 0.028, 0.473, 0.048, 0.445, -0.06)
  panel(
    gunmetal,
    0,
    0.45,
    [
      [0.88, 0.21],
      [1.176, 0.131],
      [2.421, -0.456],
      [2.407, -0.719],
      [2.158, -0.713],
      [0.848, -0.242],
    ],
    0.024,
  )
  panel(
    teal,
    0,
    0.17,
    [
      [2.274, -0.393],
      [2.66, -0.536],
      [3.764, -0.536],
      [3.764, -0.91],
      [2.699, -0.91],
      [2.288, -0.76],
    ],
    0.018,
    [
      [2.738, -0.723, 0.124],
      [3.072, -0.723, 0.124],
      [3.406, -0.723, 0.124],
    ],
  )
  panel(
    rubber,
    0,
    0.404,
    [
      [3.64, -0.548],
      [3.893, -0.522],
      [3.893, -1.695],
      [3.64, -1.695],
    ],
    0.024,
  )
  for (let i = 0; i < 10; i++) box(black, 0, -0.672 - i * 0.105, 3.917, 0.4, 0.05, 0.04)
  for (const s of [-1, 1]) {
    panel(
      blued,
      s * 0.228,
      0.043,
      [
        [1.11, 0.047],
        [2.279, -0.507],
        [2.277, -0.62],
        [1.103, -0.128],
      ],
      0.008,
    )
    pin(black, s * 0.249, -0.06, 1.008, 0.189, 0.136, true)
    pin(steel, s * 0.332, -0.06, 1.008, 0.139, 0.046, true)
    pin(gunmetal, s * 0.356, -0.06, 1.008, 0.101, 0.041, true, 8)
    pin(black, s * 0.377, -0.06, 1.008, 0.038, 0.019, true)
    pin(steel, s * 0.215, -0.71, 3.765, 0.068, 0.057, true)
  }
  return build()
}

function pump(material) {
  const { section, box, build } = part('Spas_Pump', material)
  const contour = [
    [-0.306, -0.103],
    [-0.32, -0.35],
    [-0.248, -0.536],
    [-0.166, -0.579],
    [0.166, -0.579],
    [0.248, -0.536],
    [0.32, -0.35],
    [0.306, -0.103],
  ]
  section(rubber, -4.94, -2.47, contour, 0.021)
  const raised = contour.map(([x, y]) => [x * 1.062, y * 1.07 + 0.057])
  for (let i = 0; i < 14; i++) {
    const z = -4.871 + i * 0.139
    section(i % 4 === 2 ? gunmetal : blued, z, z + 0.069, raised, 0.019)
  }
  section(gunmetal, -4.99, -4.92, raised, 0.013)
  section(black, -2.958, -2.913, raised, 0.014)
  for (const s of [-1, 1]) {
    box(teal, s * 0.326, -0.265, -2.691, 0.037, 0.253, 0.374)
    for (let i = 0; i < 3; i++)
      box(black, s * 0.348, -0.21 - i * 0.052, -2.692, 0.012, 0.023, 0.287)
  }
  return build()
}

function shell(material) {
  const { pin, build } = part('Spas_Shell', material)
  pin(0xbc2524, 0, 0, 0, 0.112, 0.546)
  pin(brass, 0, 0, 0.302, 0.116, 0.126)
  pin(worn, 0, 0, 0.37, 0.134, 0.023)
  pin(brass, 0, 0, 0.383, 0.066, 0.016)
  return build()
}

export function spasModel() {
  const material = new T.MeshStandardMaterial({
    name: 'Satin blued steel',
    vertexColors: true,
    metalness: 0.56,
    roughness: 0.47,
    map: patina(),
  })
  const root = new T.Group()
  root.name = 'Spas'
  const end = new T.Group()
  end.name = 'Spas_End'
  const cartridge = shell(material)
  cartridge.visible = false
  root.add(body(material), pump(material), cartridge, end)
  return root
}

// Timing is normalized to the server's 800 ms cycle and individual shell timer.
// The slide hits the two stops at 245 and 450 ms. A shell seats at 250 ms.
export function spasAction(
  root,
  cycle = 1,
  t = 1,
  kick = 0,
  ammo = spasCapacity - 1,
  world = false,
  startAmmo,
) {
  const step = T.MathUtils.smoothstep
  const pump = step(cycle, 0.11, 0.30625) - step(cycle, 0.363, 0.5625)
  const rack = step(cycle, 0.07, 0.264) - step(cycle, 0.38, 0.694)

  // Remain canted between shells, including on partial refills. Present
  // the loading gate only once, and return to the fore-end on the last.
  if (t >= 1) root.userData.startAmmo = undefined
  else root.userData.startAmmo ??= ammo
  const first = (startAmmo ?? root.userData.startAmmo) === ammo
  const last = t >= 1 || ammo >= spasCapacity - 1
  const lift = (first ? step(t, 0, 0.35) : 1) - (last ? step(t, 0.59, 1) : 0)
  root.getObjectByName('Spas_Pump').position.z = 0.824 * pump
  const cartridge = root.getObjectByName('Spas_Shell')
  if (!world) {
    // The shell seats halfway through this stroke. Only fetch another
    // when needed, finishing at the exact start pose for the next shell.
    const reach = (first ? step(t, 0, 0.217) : 1) - (last ? step(t, 0.585, 0.99) : 0)
    const reset = last ? 0 : step(t, 0.562, 0.982)
    const dip = (first ? step(t, 0, 0.156) : 1) - step(t, first ? 0.156 : 0.065, 0.376) + reset
    const align = step(t, 0.226, 0.401) - step(reset, 0.39, 1)
    const push = step(t, 0.329, 0.5) - reset
    const seat = step(t, 0.486, 0.552) - step(reset, 0, 0.095)
    cartridge.visible = t > 0.178 && t < 0.55
    cartridge.rotation.x = 0.203 * (1 - align)
    cartridge.position.set(
      -0.097 * (1 - align) - 0.42 * step(dip, 0.36, 1),
      -1.16 + 0.64 * push + 0.22 * seat - 1.17 * dip - 0.94 * dip * dip,
      -0.722 - 0.182 * align - 0.145 * push - 0.097 * seat + 0.39 * dip,
    )
    return { pump, rack, lift, reach, dip, kick, align, cartridge }
  }
  const reach = (first ? step(t, 0.01, 0.23) : 1) - (last ? step(t, 0.657, 0.979) : 0)
  const seat = step(t, 0.23, 0.532)
  const dip =
    (first ? step(t, 0.015, 0.155) : 1) -
    step(t, 0.156, 0.419) +
    step(t, 0.575, 0.84) -
    (last ? step(t, 0.77, 0.98) : 0)
  cartridge.visible = t > 0.198 && t < 0.55
  // The world rig keeps its hand closer to the receiver.
  cartridge.position.set(-0.1 * (1 - seat), -0.89 + 0.58 * seat - 1.22 * dip, -1.175)
  cartridge.rotation.x = 0.29 * (1 - seat)
  return { pump, rack, lift, reach, dip, kick }
}
