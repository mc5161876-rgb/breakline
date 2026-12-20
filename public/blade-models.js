import * as T from './three.js'
import { shearPair } from './blade-shear.js'
import { bladeSurface } from './blade-art.js'
import { undertow, crescent, butterfly, switchclaw, resetMechanism } from './blade-collection.js'

const pi = Math.PI
const ink = 0x14202b,
  rubber = 0x293036,
  steel = 0xa5b8ba,
  navy = 0x13274c,
  gold = 0xffc65e,
  brass = 0xaf6328,
  amber = 0xff9727,
  red = 0xce2124,
  pearl = 0xedf6e4,
  jade = 0x077978,
  mint = 0x87ffe0

// A single indexed mesh for every rigid assembly, shared between both views.
// In these local coordinates, X points through the rivets, Z along the grip.
function fittings(name, material) {
  const position = [],
    normal = [],
    color = [],
    index = []
  const tint = new T.Color()
  function add(g, hex, x = 0, y = 0, z = 0) {
    const first = position.length / 3
    const { position: p, normal: n } = g.attributes
    tint.setHex(hex)
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normal.push(n.getX(i), n.getY(i), n.getZ(i))
      color.push(tint.r, tint.g, tint.b)
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      index.push(first + (g.index ? g.index.getX(i) : i))
  }
  function cylinder(hex, z, r, length, scale = 1, facets = 24) {
    add(
      new T.CylinderGeometry(r, r, length, facets).rotateX(pi / 2).scale(1, scale, 1),
      hex,
      0,
      0,
      z,
    )
  }
  function disk(hex, x, y, z, radius, length, facets = 18) {
    add(new T.CylinderGeometry(radius, radius, length, facets).rotateZ(pi / 2), hex, x, y, z)
  }
  function ring(hex, x, y, z, radius, thickness, arc = 2 * pi, start = 0) {
    add(
      new T.TorusGeometry(radius, thickness, 7, Math.ceil((40 * arc) / (pi * 2)), arc)
        .rotateY(pi / 2)
        .rotateX(start),
      hex,
      x,
      y,
      z,
    )
  }
  function ribbon(hex, x, width, path, bevel = 0.008) {
    const shape = new T.Shape(path.map(([z, y]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: width - 2 * bevel,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    })
    add(g.translate(0, 0, bevel - width / 2).rotateY(pi / 2), hex, x)
  }
  function cord(hex, points, radius) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, points.length * 2, radius, 7), hex)
  }
  function bolt(x, y, z, radius, head) {
    for (const side of [-1, 1]) {
      disk(ink, side * x, y, z, radius, 0.022)
      disk(head, side * (x + 0.012), y, z, radius * 0.81, 0.021, 12)
      disk(ink, side * (x + 0.025), y, z, radius * 0.44, 0.008, 6)
    }
  }
  function mesh() {
    const geometry = new T.BufferGeometry()
    geometry.setIndex(index)
    for (const [key, data] of Object.entries({ position, normal, color }))
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3))
    const part = new T.Mesh(geometry, material)
    part.name = name
    return part
  }
  return { add, cylinder, disk, ring, ribbon, cord, bolt, mesh }
}

// Sweep two sides of an edged ribbon, with separate normals for the spine,
// central ridge and ground bevel. Each strip is smooth along the length.
function edge(name, contour, width, count = 48) {
  const positions = [],
    uv = [],
    indices = []
  const section = [
    [0, 0.46],
    [0.046, 0.82],
    [0.12, 0.94],
    [0.62, 1],
    [0.755, 0.88],
    [1, 0.048],
  ]
  for (const side of [1, -1]) {
    for (let j = 0; j < section.length; j++) {
      const a = section[j]
      const cap = j + 1 === section.length
      const b = cap ? [a[0], -a[1]] : section[j + 1]
      const start = positions.length / 3
      for (let i = 0; i <= count; i++) {
        const t = i / count
        const [z, y, endZ, endY] = contour(t)
        const half = width * (1 - 0.94 * t ** 8)
        for (const [v, scale] of [a, b]) {
          positions.push(side * half * scale, y + (endY - y) * v, z + (endZ - z) * v)
          uv.push(t, v)
        }
        if (i === count) break
        const k = start + i * 2
        if (side === 1) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
        else indices.push(k, k + 2, k + 1, k + 2, k + 3, k + 1)
      }
    }
  }
  // The blunt back is visible when the wrist rolls through edge-on.
  const right = 0,
    left = (count + 1) * 2 * section.length
  for (let i = 0; i < count; i++) {
    const a = right + i * 2,
      b = left + i * 2
    indices.push(a, a + 2, b, b, a + 2, b + 2)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, bladeSurface(name))
  mesh.name = name + ' edge'
  return mesh
}

function sword(h) {
  // Cord binding, a fluted pommel and a swept knuckle bow.
  h.cylinder(navy, 0, 0.204, 1.79, 1.08)
  for (let i = -6; i <= 6; i++)
    h.add(
      new T.TorusGeometry(0.196, 0.023, 5, 16).rotateX(0.22).scale(1, 1.11, 1),
      i % 3 === 0 ? brass : 0x2c526e,
      0,
      0,
      i * 0.113,
    )
  for (const s of [-1, 1]) {
    h.cylinder(gold, s * 0.785, 0.214, 0.082, 1.11)
    h.cylinder(brass, s * 0.86, 0.222, 0.076, 1.12)
    h.cylinder(steel, s * 0.724, 0.216, 0.024, 1.1)
  }
  h.cylinder(brass, 0.949, 0.227, 0.121, 1.15, 12)
  h.cylinder(gold, 1.014, 0.19, 0.049, 1.17, 12)
  h.cylinder(navy, 1.046, 0.143, 0.044, 1.1, 8)
  h.cylinder(gold, 1.076, 0.086, 0.022, 1.11, 8)
  h.cylinder(brass, -1, 0.3, 0.23, 1.27, 16)
  h.cylinder(navy, -1.046, 0.297, 0.098, 1.34, 16)
  h.cylinder(gold, -1.118, 0.253, 0.122, 1.52, 16)
  h.cylinder(brass, -1.209, 0.158, 0.092, 1.91, 12)
  h.ribbon(
    brass,
    0,
    0.207,
    [
      [-1.32, 0.72],
      [-1.08, 0.58],
      [-0.97, 0.44],
      [-0.87, 0.35],
      [-0.84, -0.52],
      [-0.73, -0.71],
      [-0.43, -0.86],
      [-0.81, -0.79],
      [-1.11, -0.55],
      [-1.11, 0.36],
      [-1.27, 0.51],
    ],
    0.021,
  )
  h.cord(
    gold,
    [
      [0, -0.59, -0.915],
      [-0.18, -0.799, -0.689],
      [-0.33, -0.842, -0.249],
      [-0.357, -0.781, 0.251],
      [-0.229, -0.68, 0.695],
      [0, -0.174, 0.929],
    ],
    0.049,
  )
  for (const s of [-1, 1]) {
    h.disk(brass, s * 0.3, 0, -0.978, 0.213, 0.058, 16)
    h.disk(navy, s * 0.332, 0, -0.978, 0.175, 0.022, 16)
    h.ring(gold, s * 0.344, 0, -0.978, 0.177, 0.015)
    for (let i = 0; i < 4; i++) {
      h.add(
        new T.OctahedronGeometry(1).scale(0.036, 0.17, 0.035).rotateX((i * pi) / 4),
        i % 2 ? brass : gold,
        s * 0.351,
        0,
        -0.978,
      )
    }
    h.disk(mint, s * 0.378, 0, -0.978, 0.052, 0.02, 8)
    h.cord(
      gold,
      [
        [s * 0.1, 0.653, -1.266],
        [s * 0.122, 0.531, -1.13],
        [s * 0.126, 0.383, -1.012],
      ],
      0.023,
    )
  }
  return edge(
    'Sabre',
    (t) => {
      const rise = 0.71 * t * t,
        z = -1.219 - 6.53 * t
      return [
        z,
        0.258 + rise,
        z + 0.51 * t ** 8 * (1 - t),
        rise - 0.26 + 0.13 * t + 0.387 * t ** 13,
      ]
    },
    0.085,
    60,
  )
}

function cutter(h) {
  h.ribbon(
    ink,
    0,
    0.36,
    [
      [-0.916, 0.25],
      [0.691, 0.224],
      [0.99, 0.326],
      [1.055, 0.11],
      [1.019, -0.262],
      [0.782, -0.272],
      [0.627, -0.228],
      [-0.621, -0.23],
      [-0.834, -0.378],
    ],
    0.036,
  )
  for (let i = 0; i < 9; i++) {
    const z = -0.736 + i * 0.158
    h.ribbon(
      rubber,
      0,
      0.406,
      [
        [z, 0.174],
        [z + 0.061, 0.174],
        [z + 0.209, -0.174],
        [z + 0.149, -0.174],
      ],
      0.019,
    )
  }
  h.ribbon(
    amber,
    0,
    0.401,
    [
      [0.736, 0.221],
      [0.921, 0.284],
      [0.946, 0.183],
      [0.928, -0.238],
      [0.726, -0.249],
    ],
    0.02,
  )
  h.bolt(0.206, 0, 0.838, 0.083, steel)
  h.ribbon(
    0x677b84,
    0,
    0.487,
    [
      [-0.927, 0.379],
      [-0.81, 0.325],
      [-0.761, -0.28],
      [-0.69, -0.41],
      [-0.82, -0.51],
      [-0.961, -0.399],
    ],
    0.027,
  )
  h.ribbon(
    amber,
    0,
    0.498,
    [
      [-0.908, 0.283],
      [-0.831, 0.253],
      [-0.806, -0.31],
      [-0.86, -0.38],
    ],
    0.009,
  )
  h.bolt(0.251, -0.092, -0.861, 0.061, ink)
  h.cylinder(ink, -0.98, 0.198, 0.176, 1.5, 8)
  // A clipped nose and a stepped series of actual notches along the spine.
  return edge(
    'Machete',
    (t) => {
      const z = -1.001 - t * 4.69
      const notch = t > 0.11 && t < 0.3 ? Math.max(0, 1 - Math.abs(((t * 32) % 1) - 0.5) * 3) : 0
      const back = 0.242 + 0.117 * t - 0.058 * notch - 0.243 * Math.max(0, (t - 0.8) * 5)
      const bite = Math.max(0, (t - 0.938) / 0.062)
      const belly = -0.225 - 0.155 * t - 0.168 * Math.sin(Math.PI * t * 0.71)
      return [z, back, z + 0.1 * Math.sin(Math.PI * t), belly + (0.115 - belly) * bite]
    },
    0.083,
    128,
  )
}

function handle(h, rotor) {
  const metal = rotor ? steel : gold,
    accent = rotor ? jade : red
  const base = rotor ? ink : 0x31131c
  h.ring(base, 0, 0, 0, 0.223, 0.068)
  h.ring(metal, 0, 0, 0, 0.183, 0.018)
  for (const s of [-1, 1]) {
    h.ring(metal, 0.062 * s, 0, 0, 0.224, 0.016)
    h.ring(accent, 0.067 * s, 0, 0, 0.243, 0.017, pi * 1.3, 0.47)
  }
  h.ribbon(
    base,
    0,
    0.29,
    [
      [0.172, 0.143],
      [0.369, 0.207],
      [0.808, 0.14],
      [1.213, 0.297],
      [1.35, 0.126],
      [1.26, -0.253],
      [0.891, -0.27],
      [0.474, -0.22],
      [0.188, -0.166],
    ],
    0.022,
  )
  for (let i = 0; i < 6; i++) {
    const z = 0.281 + i * 0.128
    h.ribbon(
      i % 2 ? rubber : base,
      0,
      0.357,
      [
        [z, 0.133],
        [z + 0.063, 0.152],
        [z + 0.178, -0.195],
        [z + 0.105, -0.206],
      ],
      0.021,
    )
  }
  h.ribbon(
    accent,
    0,
    0.382,
    [
      [1.067, 0.202],
      [1.265, 0.274],
      [1.36, 0.173],
      [1.32, -0.232],
      [1.172, -0.313],
      [1.085, -0.261],
    ],
    0.023,
  )
  h.bolt(0.196, -0.13, 1.188, 0.086, metal)
  if (!rotor) {
    h.ribbon(
      brass,
      0,
      0.242,
      [
        [1.244, -0.19],
        [1.475, -0.377],
        [1.758, -0.403],
        [1.59, -0.521],
        [1.255, -0.417],
        [1.085, -0.276],
      ],
      0.011,
    )
    for (const s of [-1, 1]) {
      h.ribbon(
        gold,
        0.18 * s,
        0.059,
        [
          [1.113, 0.105],
          [1.178, 0.26],
          [1.34, 0.171],
          [1.284, 0.14],
          [1.194, 0.004],
        ],
        0.008,
      )
      h.disk(ink, 0.224 * s, 0.123, 1.215, 0.057, 0.022)
      h.disk(amber, 0.238 * s, 0.123, 1.215, 0.034, 0.01)
    }
  }
}

function hook(h) {
  handle(h, false)
  return edge(
    'Talon',
    (t) => {
      const q = 1 - t
      const z = 1.28 + t * (3.18 - 1.15 * t - 0.51 * t * t)
      const y = -0.247 - 0.72 * t + 2.71 * t * t
      return [z, y, z - 1.79 * t * q, y + q * (0.421 + 0.58 * t)]
    },
    0.088,
  )
}

function orbital(h, metal) {
  handle(h, true)
  // The outer spar leaves a sliver of open air between the spine and hook.
  h.ribbon(
    jade,
    0,
    0.119,
    [
      [1.219, -0.253],
      [1.554, -0.531],
      [1.928, -0.622],
      [2.35, -0.59],
      [2.881, -0.29],
      [2.327, -0.481],
      [1.891, -0.51],
      [1.617, -0.404],
      [1.302, -0.179],
    ],
    0.016,
  )
  for (const s of [-1, 1]) {
    h.ribbon(
      mint,
      0.063 * s,
      0.018,
      [
        [1.603, -0.482],
        [1.956, -0.593],
        [2.325, -0.566],
        [2.526, -0.466],
        [2.283, -0.52],
        [1.921, -0.546],
      ],
      0.002,
    )
    h.disk(ink, 0.088 * s, 0, 1.564, 0.292, 0.083, 28)
    h.ring(steel, 0.126 * s, 0, 1.564, 0.252, 0.019)
    h.disk(jade, 0.144 * s, 0, 1.564, 0.189, 0.028, 20)
    h.disk(ink, 0.161 * s, 0, 1.564, 0.131, 0.024, 12)
    h.disk(mint, 0.176 * s, 0, 1.564, 0.074, 0.024, 8)
  }
  const dial = fittings('Orbit dial', metal)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * pi) / 3
      dial.ring(mint, s * 0.152, 0, 0, 0.207, 0.02, 1.281, angle)
      dial.ring(pearl, s * 0.173, 0, 0, 0.122, 0.018, 1.09, angle + 0.53)
    }
  const needle = dial.mesh()
  needle.position.z = 1.564
  const blade = edge(
    'Orbit',
    (t) => {
      const z = 1.277 + t * (2.16 - 0.195 * t - 0.161 * t * t)
      const y = -0.15 - 0.932 * t + 2.276 * t * t
      return [z, y, z - 1.65 * (1 - t) * t, y + (1 - t) * (0.328 + 0.662 * t)]
    },
    0.073,
  )
  return [blade, needle]
}

export function addBlades(props) {
  const metal = new T.MeshStandardMaterial({ vertexColors: true })
  metal.name = 'Blade hardware'
  metal.userData.fittings = true
  props.add(shearPair(metal, fittings, edge))
  for (const [name, make] of [
    ['Sabre', sword],
    ['Machete', cutter],
    ['Talon', hook],
    ['Orbit', orbital],
    ['Undertow', undertow],
    ['Crescent', crescent],
    ['Butterfly', butterfly],
    ['Switchclaw', switchclaw],
  ]) {
    const root = new T.Group()
    root.name = name
    root.visible = false
    const base = fittings(name + ' hilt', metal)
    const pieces = make(base, metal, fittings, edge)
    root.add(base.mesh(), ...[pieces].flat())
    props.add(resetMechanism(root))
  }
}
