import * as T from './three.js'

// In glove-rig units, negative Z points along the shot. The barrel and
// sight rib stay fixed while the cutaway slide travels around the chamber.
export const muzzle = { y: 0.1, z: -2.14 }
const gold = 0xf2a62c,
  pale = 0xffdf82,
  edge = 0xba6816,
  bronze = 0x72390d
const black = 0x0d0f14,
  steel = 0x2b2c34,
  blue = 0x74ffe7

// Bake each rigid part into one draw. Replays and the other player's rig
// share these buffers, but keep their own pose while switching cameras.
function part(name, material, design) {
  const positions = [],
    colors = [],
    normals = []
  const color = new T.Color()
  function add(shape, tint, x, y, z) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const { position, normal } = g.attributes
    color.setHex(tint)
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      // Soft edge falloff and fine brushed variation on the broad flats.
      const v = position.getY(i) + y
      const tintScale = 0.85 + 0.13 * Math.cos((v - 0.15) * 10)
      colors.push(color.r * tintScale, color.g * tintScale, color.b * tintScale)
    }
  }
  const box = (tint, x, y, z, w, h, d, tilt = 0) =>
    add(new T.BoxGeometry(w, h, d).rotateX(tilt), tint, x, y, z)
  const pin = (tint, x, y, z, r, h, side = false) =>
    add(
      new T.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).rotateY(side ? Math.PI / 2 : 0),
      tint,
      x,
      y,
      z,
    )
  function profile(tint, x, width, points, bevel = 0.009) {
    const outline = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(outline, {
      depth: width - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      bevelEnabled: !!bevel,
    })
    g.translate(0, 0, bevel - width / 2).rotateY(Math.PI / 2)
    add(g, tint, x, 0, 0)
  }
  design(box, pin, profile)
  const g = new T.BufferGeometry()
  for (const [key, values] of [
    ['position', positions],
    ['color', colors],
    ['normal', normals],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  const mesh = new T.Mesh(g, material)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function goldPistol(environment) {
  const polished = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.72,
    roughness: 0.245,
    envMap: environment,
    envMapIntensity: 0.83,
  })
  const body = part('Deagle_Body', polished, (box, pin, profile) => {
    // Faceted heavy barrel, sight rib, narrow crown and recessed bore.
    profile(
      gold,
      0,
      0.46,
      [
        [-2.1, -0.08],
        [-2.1, 0.244],
        [-1.96, 0.31],
        [-0.58, 0.31],
        [-0.44, 0.24],
        [-0.44, -0.08],
      ],
      0.024,
    )
    profile(
      pale,
      0,
      0.298,
      [
        [-2.09, 0.22],
        [-2.04, 0.31],
        [-0.59, 0.31],
        [-0.52, 0.22],
      ],
      0.016,
    )
    box(edge, 0, 0.32, -1.31, 0.255, 0.032, 1.37)
    for (let i = 0; i < 9; i++) box(gold, 0, 0.359, -1.86 + i * 0.141, 0.263, 0.057, 0.099)
    pin(edge, 0, muzzle.y, -2.124, 0.154, 0.026)
    pin(pale, 0, muzzle.y, -2.133, 0.14, 0.012)
    pin(black, 0, muzzle.y, muzzle.z, 0.111, 0.007)
    box(black, 0, 0.405, -1.982, 0.069, 0.134, 0.155)
    box(blue, 0, 0.429, -1.9, 0.032, 0.041, 0.009)
    profile(
      gold,
      0,
      0.466,
      [
        [-2.075, -0.09],
        [1.08, -0.09],
        [1.16, -0.238],
        [1.02, -0.34],
        [0.86, -0.39],
        [0.91, -0.66],
        [1.11, -1.53],
        [0.45, -1.53],
        [0.204, -0.56],
        [0.105, -0.36],
        [-1.86, -0.36],
        [-2.075, -0.282],
      ],
      0.027,
    )
    profile(
      gold,
      0,
      0.28,
      [
        [-0.66, -0.34],
        [-0.51, -0.34],
        [-0.457, -0.617],
        [-0.34, -0.689],
        [0.09, -0.689],
        [0.24, -0.595],
        [0.3, -0.75],
        [0.11, -0.79],
        [-0.36, -0.79],
        [-0.559, -0.7],
      ],
      0.018,
    )
    profile(
      black,
      0,
      0.12,
      [
        [-0.2, -0.34],
        [-0.08, -0.34],
        [-0.15, -0.47],
        [-0.11, -0.61],
        [-0.19, -0.54],
      ],
      0.012,
    )
    // Dark inset grip with a gold boss, retaining pins and checkering.
    profile(
      black,
      0,
      0.525,
      [
        [0.26, -0.44],
        [0.833, -0.43],
        [0.924, -0.61],
        [1.145, -1.485],
        [0.467, -1.485],
      ],
      0.028,
    )
    for (let i = 0; i < 10; i++)
      box(steel, 0, -0.7 - i * 0.076, 0.952 + i * 0.019, 0.408, 0.029, 0.026, -0.25)
    for (const s of [-1, 1]) {
      // Diamond crest echoes the visor on the opponent's helmet.
      profile(
        bronze,
        0.231 * s,
        0.006,
        [
          [-1.24, 0.104],
          [-1.13, 0.213],
          [-1.02, 0.104],
          [-1.13, -0.005],
        ],
        0,
      )
      profile(
        pale,
        0.236 * s,
        0.006,
        [
          [-1.197, 0.104],
          [-1.13, 0.17],
          [-1.063, 0.104],
          [-1.13, 0.038],
        ],
        0,
      )
      for (const z of [-1.429, -0.819]) box(edge, s * 0.232, 0.104, z, 0.008, 0.019, 0.28)
    }
    for (const s of [-1, 1]) {
      box(bronze, s * 0.234, -0.099, -0.41, 0.012, 0.025, 3.19)
      box(pale, s * 0.234, -0.179, -1.34, 0.012, 0.031, 1.13)
      box(edge, s * 0.234, -0.232, -1.34, 0.012, 0.016, 1.13)
      for (let j = 0; j < 3; j++)
        box(black, s * 0.231, 0.14, -1.798 + j * 0.121, 0.014, 0.097, 0.058, 0.23)
      for (let j = 0; j < 14; j++)
        box(steel, s * 0.264, -0.612 - j * 0.056, 0.582 + j * 0.013, 0.007, 0.022, 0.4, 0.1)
      pin(gold, s * 0.268, -0.94, 0.665, 0.116, 0.014, true)
      pin(black, s * 0.278, -0.94, 0.665, 0.08, 0.01, true)
      pin(pale, s * 0.285, -0.94, 0.665, 0.04, 0.01, true)
      for (const z of [-0.41, 0.318, 0.871]) {
        pin(bronze, s * 0.236, -0.215, z, 0.053, 0.014, true)
        pin(pale, s * 0.246, -0.215, z, 0.035, 0.016, true)
      }
    }
  })
  const slide = part('Deagle_Slide', polished, (box, pin, profile) => {
    profile(
      gold,
      0,
      0.524,
      [
        [-0.429, -0.066],
        [1.068, -0.066],
        [1.068, 0.209],
        [0.923, 0.307],
        [-0.391, 0.307],
        [-0.429, 0.225],
      ],
      0.023,
    )
    box(bronze, 0, 0.313, -0.175, 0.328, 0.026, 0.49)
    box(pale, 0, 0.328, -0.175, 0.283, 0.016, 0.442)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const z = 0.25 + i * 0.064
        box(bronze, s * 0.262, 0.098, z, 0.009, 0.258, 0.028, 0.257)
        box(pale, s * 0.268, 0.098, z + 0.018, 0.009, 0.258, 0.009, 0.257)
      }
      pin(black, s * 0.263, 0.115, 0.936, 0.104, 0.038, true)
      pin(gold, s * 0.289, 0.115, 0.936, 0.063, 0.026, true)
      box(steel, s * 0.296, 0.137, 0.844, 0.035, 0.055, 0.257, -0.163)
      // Two rear irons leave an open channel to the front bead.
      box(black, s * 0.125, 0.37, 0.846, 0.137, 0.136, 0.206)
      box(blue, s * 0.113, 0.385, 0.953, 0.044, 0.045, 0.008)
      box(edge, s * 0.181, 0.085, 1.073, 0.052, 0.239, 0.032)
    }
    box(steel, 0, 0.334, 0.846, 0.37, 0.065, 0.19)
    box(black, 0, 0.079, 1.078, 0.252, 0.244, 0.033)
    profile(
      edge,
      0,
      0.144,
      [
        [1.074, -0.076],
        [1.085, 0.131],
        [1.18, 0.234],
        [1.298, 0.238],
        [1.288, 0.16],
        [1.183, 0.114],
        [1.144, -0.076],
      ],
      0.012,
    )
    for (let i = 0; i < 5; i++) box(black, 0, 0.247, 1.195 + 0.024 * i, 0.136, 0.009, 0.011)
  })
  const mag = part('Deagle_Mag', polished, (box) => {
    box(steel, 0, -1, 0.716, 0.37, 1, 0.408, -0.226)
    box(black, 0, -1.554, 0.785, 0.52, 0.139, 0.708)
    box(gold, 0, -1.59, 0.785, 0.54, 0.034, 0.721)
  })
  const root = new T.Group()
  root.name = 'Deagle'
  root.add(body, slide, mag)
  return root
}

export function pistolAction(root, kick, ammo, dip) {
  // The slide locks back on empty and returns when the magazine seats.
  const open = ammo === 0 ? 1 : T.MathUtils.smoothstep(kick, 0.34, 0.88)
  root.getObjectByName('Deagle_Slide').position.z = 0.35 * open
  root.getObjectByName('Deagle_Mag').position.set(0, -1.58 * dip, 0.37 * dip)
}
