import * as T from './three.js'
import { coverHeight } from './structures.js'

const tau = Math.PI * 2
const brass = 0xe5b55b
const pine = 0x163e38
const pearl = 0xfce4bf
const lamp = new T.Color(3.6, 3.48, 1.7)
const bud = new T.IcosahedronGeometry(1, 0)
const disc = new T.CylinderGeometry(0.5, 0.38, 1, 9)

// Folded two-sided surfaces use the garden's shared foliage batch. The
// vertices carry both the darker throat and the pale edge of each flower.
function fold(rows, columns, sample) {
  const xyz = [],
    rgb = [],
    triangles = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const [x, y, z, tint] = sample(i / rows, j / columns)
      xyz.push(x, y, z)
      rgb.push(...tint.toArray())
      if (i && j) {
        const n = i * (columns + 1) + j,
          a = n - columns - 1
        triangles.push(a - 1, n - 1, n, n, a, a - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return geo
}

const petal = fold(5, 2, (t, u) => {
  const v = 2 * u - 1,
    width = Math.sin(Math.PI * t) ** 0.75
  const hue = new T.Color(0xffc7bb)
    .lerp(new T.Color(0xe03865), t * t)
    .multiplyScalar(1.2 + 0.34 * (1 - v * v))
  return [t, 0.18 * t + 0.96 * t * t + 0.12 * width * v * v, v * (0.018 + width * 0.315), hue]
})

const spear = fold(5, 2, (t, u) => {
  const v = 2 * u - 1,
    width = Math.sin(Math.PI * t) ** 0.74
  const hue = new T.Color(0x405829).lerp(new T.Color(0xc5e16b), t).multiplyScalar(1 - 0.44 * v * v)
  return [t, 1.98 * t - t * t * 1.71 - 0.19 * v * v * width, v * (0.012 + 0.21 * width), hue]
})

// A notched lily pad, with the outer edge turning up out of the water.
const pad = fold(2, 10, (t, u) => {
  const r = t * (2.69 - 1.69 * t)
  const a = 0.247 + (tau - 0.494) * u
  return [
    r * Math.cos(a),
    t ** 5 + u * 0.14,
    r * Math.sin(a),
    new T.Color(0x367c52).lerp(new T.Color(0x96be46), t ** 3),
  ]
})

function lotus({ add, pipe }, x, y, z, scale, turn = 0) {
  for (let layer = 0; layer < 3; layer++) {
    const n = 11 - layer * 2
    for (let i = 0; i < n; i++) {
      const a = turn + (i * tau) / n + layer * 0.63
      const l = scale * (1 - layer * 0.223)
      add(
        petal,
        x,
        y + 0.029 * layer,
        z,
        l,
        scale * (0.31 + layer * 0.18),
        l,
        layer === 0 ? 0xf7c1de : 0xfff9f5,
        'foliage',
        a,
      )
    }
  }
  add(disc, x, y + 0.27 * scale, z, 0.57 * scale, 0.43 * scale, 0.57 * scale, 0xffbf38)
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10
    add(
      bud,
      x + Math.cos(a) * scale * 0.29,
      y + 0.43 * scale,
      z + Math.sin(a) * scale * 0.29,
      scale * 0.094,
      scale * 0.24,
      scale * 0.094,
      0xffed7c,
    )
  }
  pipe([x, y - scale * 0.69, z], [x, y, z], 0.013, 0x587a39)
}

// A recurved throat and lid above a bulbous trap. Only three copies of
// this profile are needed in the warm house, each on a separate runner.
const lipProfile = [
  [0.028, 0, 0x719433],
  [0.156, 0.055, 0x7aa83f],
  [0.177, 0.22, 0xff6939],
  [0.113, 0.58, 0xd74420],
  [0.165, 0.81, 0xf27722],
  [0.197, 0.87, 0xffbc34],
  [0.174, 0.908, 0xffdf68],
  [0.144, 0.881, 0xa72912],
  [0.026, 0.63, 0x2f0908],
]
const vessel = fold(lipProfile.length - 1, 12, (t, u) => {
  const [r, y, color] = lipProfile[Math.round(t * (lipProfile.length - 1))],
    a = tau * u
  const hue = new T.Color(color).multiplyScalar(Math.cos(a * 6) * 0.19 + 1.1)
  return [r * Math.cos(a) + 0.105 * y * y, y - r * Math.cos(a) * 0.41 * y, r * Math.sin(a), hue]
})
function pitcher({ add, pipe, local }, x, y, z, h, turn) {
  local(x, y, z, turn, () => {
    add(vessel, 0, 0, 0, h, h, h, 0xffffff, 'foliage')
    add(
      spear,
      -h * 0.069,
      h * 0.925,
      0,
      h * 0.393,
      h * 0.14,
      h * 0.69,
      0xfdee93,
      'foliage',
      0,
      0,
      0.19,
    )
    pipe([0, 0.02, 0], [-h * 0.19, -0.08, 0], 0.014, 0xa0bb42)
    for (const s of [-1, 1])
      add(
        spear,
        0.061 * h,
        h * 0.12,
        0,
        0.29 * h,
        0.39 * h,
        0.28 * h,
        0xb2ce75,
        'foliage',
        s * 1.29,
        0,
        0.27,
      )
  })
}

// The bed is the end wall of the room. Every leaf stays on the planted
// side of the brass lip so even crouched players can read the aisle.
export function specimen(k, water, deck) {
  const { add, box, pipe } = k
  const top = deck + 0.94
  box(10.74, top + 0.028, 10.53, 1.08, 0.071, 1.56, brass, 'steel')
  box(
    10.74,
    top + 0.072,
    10.53,
    1.018,
    0.036,
    1.507,
    water ? 0x2e8f97 : 0x5c3c26,
    water ? 'sea' : 'oak',
  )
  for (const s of [-1, 1]) {
    box(10.74, top + 0.103, 10.53 + s * 0.731, 1.027, 0.063, 0.033, pine)
    box(10.74 + s * 0.49, top + 0.104, 10.53, 0.037, 0.062, 1.47, pine)
  }
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4
    add(
      spear,
      10.515 + 0.083 * Math.sin(a),
      top + 0.073,
      10.53 + 0.384 * Math.cos(a),
      0.283,
      0.49 + (j % 4) * 0.17,
      0.36,
      j % 3 ? 0x98d641 : 0xe1f771,
      'foliage',
      a,
    )
  }
  if (water) {
    for (const [x, z, r] of [
      [10.99, 10.07, 0.17],
      [10.65, 10.26, 0.225],
      [10.88, 10.85, 0.313],
      [10.48, 10.94, 0.174],
      [10.95, 10.41, 0.129],
    ])
      add(pad, x, top + 0.1, z, r, 0.033, r, 0xffffff, 'foliage', z * 9)
    lotus(k, 10.76, top + 0.366, 10.73, 0.416)
    lotus(k, 10.931, top + 0.228, 10.09, 0.217, 1.45)
    pipe([10.47, top + 0.09, 11], [10.52, top + 0.88, 10.99], 0.013, 0x7bab43)
    add(bud, 10.52, top + 0.92, 10.99, 0.075, 0.148, 0.074, 0xff8aa0)
  } else {
    pitcher(k, 10.671, top + 0.146, 10.78, 1.096, 0.74)
    pitcher(k, 10.757, top + 0.153, 10.09, 0.79, 0.35)
    pitcher(k, 10.98, top + 0.168, 10.438, 0.63, 1.16)
  }
  for (const z of [10.022, 11.054]) box(10.769, 9.012, z, 0.051, 0.178, 0.051, brass, 'steel')
  box(10.769, 8.888, 10.54, 0.326, 0.116, 1.46, pine, 'steel')
  box(10.769, 8.817, 10.54, 0.189, 0.037, 1.373, lamp, 'far')
  for (let j = 0; j < 3; j++) {
    box(11.279, deck + 0.474, 10.075 + j * 0.456, 0.049, 0.622, 0.397, 0x1f5a50, 'steel')
    box(11.314, deck + 0.665, 10.075 + j * 0.456, 0.028, 0.074, 0.216, brass, 'steel')
  }
  box(11.302, deck + 0.905, 10.515, 0.023, 0.119, 0.384, pearl)
  box(11.315, deck + 0.905, 10.515, 0.013, 0.025, 0.25, pine)
}

// A small propagation set on the bench, tucked up against the wall.
export function seedlings({ add, box }, deck) {
  const y = deck + coverHeight
  box(14.426, y + 0.024, 7.672, 0.431, 0.048, 0.714, 0x9e673b, 'oak')
  for (const x of [14.34, 14.51])
    for (let j = 0; j < 3; j++) {
      const z = 7.448 + 0.226 * j
      add(disc, x, y + 0.112, z, 0.147, 0.133, 0.147, j === 2 ? pearl : 0xbb5821)
      add(disc, x, y + 0.168, z, 0.158, 0.034, 0.158, j === 2 ? 0xded6af : 0xe4814c)
      add(disc, x, y + 0.188, z, 0.138, 0.012, 0.138, 0x4e2c21)
      for (let i = 0; i < 5; i++)
        add(
          spear,
          x,
          y + 0.185,
          z,
          0.102,
          0.15 + 0.029 * ((j + i) % 4),
          0.165,
          0xe2f77f,
          'foliage',
          i * 2.4 + j,
        )
    }
}
