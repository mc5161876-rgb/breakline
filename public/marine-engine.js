import * as T from './three.js'

const pi = Math.PI,
  half = pi / 2,
  sides = [-1, 1]
const rubber = 0x0b1721,
  shadow = 0x112935,
  block = 0x12535d,
  enamel = 0x247784,
  alloy = 0xd5deda,
  edge = 0x879ea6,
  pearl = 0xfff9ec,
  brass = 0xe0b26d,
  copper = 0xd87a43,
  water = 0x39c5cb,
  red = 0xe34430

function outline(points) {
  return new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
}

function cast(shape) {
  return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
}

// The same clipped corners repeat on the head covers, doors and brass badges.
function chamfer(x, y, r) {
  return outline([
    [-x + r, -y],
    [x - r, -y],
    [x, -y + r],
    [x, y - r],
    [x - r, y],
    [-x + r, y],
    [-x, y - r],
    [-x, -y + r],
  ])
}

const cover = cast(chamfer(0.5, 0.5, 0.132))
const rim = new T.TorusGeometry(0.605, 0.042, 6, 28)
const fan = cast(
  outline([
    [0.134, -0.035],
    [0.278, -0.057],
    [0.485, 0.002],
    [0.54, 0.067],
    [0.52, 0.14],
    [0.444, 0.196],
    [0.314, 0.107],
    [0.139, 0.052],
  ]),
)
const guard = new T.TorusGeometry(0.405, 0.012, 4, 26)
const wheel = new T.TorusGeometry(0.098, 0.017, 5, 14)
const bolt = new T.CircleGeometry(1, 6)
const disks = new Map([6, 8, 16, 28].map((n) => [n, new T.CylinderGeometry(1, 1, 1, n)]))
const duct = new T.CylinderGeometry(1, 1, 1, 10, 1, true)
const lettering = new T.Color(1.61, 1.38, 1.04)

// Cast numerals keep their depth in raking light and need no atlas slots.
const zero = chamfer(0.087, 0.121, 0.041)
zero.holes.push(chamfer(0.044, 0.079, 0.022))
const digits = [
  cast(zero),
  cast(
    outline([
      [-0.053, 0.077],
      [0.001, 0.121],
      [0.043, 0.121],
      [0.043, -0.08],
      [0.08, -0.08],
      [0.08, -0.121],
      [-0.045, -0.121],
      [-0.045, -0.08],
      [0, -0.08],
      [0, 0.067],
      [-0.053, 0.028],
    ]),
  ),
  cast(
    outline([
      [-0.084, 0.08],
      [-0.043, 0.121],
      [0.046, 0.121],
      [0.085, 0.081],
      [0.085, 0.021],
      [-0.042, -0.059],
      [-0.042, -0.079],
      [0.085, -0.079],
      [0.085, -0.121],
      [-0.085, -0.121],
      [-0.085, -0.039],
      [0.042, 0.042],
      [0.042, 0.067],
      [0.03, 0.079],
      [-0.029, 0.079],
      [-0.042, 0.066],
      [-0.042, 0.043],
      [-0.084, 0.043],
    ]),
  ),
]

function bend(points, r, n) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    n,
    r,
    7,
    false,
  )
}
const manifold = bend(
  [
    [-0.137, 0.43, -0.116],
    [-0.137, 0.38, -0.022],
    [-0.118, 0.238, 0],
    [0.075, 0.137, 0.005],
    [0.112, 0.019, -0.016],
  ],
  0.078,
  8,
)
const elbow = bend(
  [
    [0, 0.645, -0.107],
    [0, 0.608, -0.026],
    [0, 0.549, 0],
    [0, 0.03, 0],
    [0, -0.508, 0],
    [0, -0.564, -0.028],
    [0, -0.606, -0.106],
  ],
  0.067,
  15,
)

// Two close-fitting V12s use a single steel batch with the ship's existing
// metalwork. Local +Z is the fan end, reversed on the second installation.
export function marineEngine(k, b, number) {
  const { add, local } = k
  const slab = (x, y, z, w, h, d, t, roll = 0, pitch = 0) =>
    k.box(x, y, z, w, h, d, t, 'steel', 0, pitch, roll)
  const plate = (x, y, z, w, h, d, t) => add(cover, x, y, z, w, h, d, t, 'steel')
  const cap = (x, y, z, r, depth, t, n = 8) =>
    add(disks.get(n), x, y, z, r, depth, r, t, 'steel', 0, half)
  const post = (x, y, z, r, h, t) => add(disks.get(8), x, y, z, r, h, r, t, 'steel')
  const rail = (x, y, z, r, w, t) => add(duct, x, y, z, r, w, r, t, 'steel', 0, 0, half)
  const stud = (x, y, z, r = 0.018, t = rubber) => add(bolt, x, y, z, r, r, 1, t, 'steel')

  function valve(x, y, z) {
    cap(x, y, z - 0.026, 0.071, 0.062, brass)
    add(wheel, x, y, z, 1, 1, 1, red, 'steel')
    for (const a of [-0.48, half - 0.48]) slab(x, y, z, 0.198, 0.017, 0.019, red, a)
    cap(x, y, z + 0.007, 0.031, 0.025, alloy, 6)
  }

  function badge(y, z) {
    plate(0, y, z, 0.895, 0.437, 0.048, brass)
    plate(0, y, z + 0.023, 0.863, 0.4, 0.026, shadow)
    for (const s of sides) {
      add(digits[s < 0 ? 0 : number], s * 0.109, y, z + 0.041, 1, 1, 0.014, lettering, 'steel')
      for (let i = 0; i < 3; i++)
        slab(s * (0.285 + i * 0.045), y, z + 0.04, 0.02, 0.099, 0.012, brass, -0.36)
    }
  }
  function bank() {
    slab(0, 0.45, 0.956, 4.543, 0.43, 0.103, shadow)
    slab(0, 1.16, 0.891, 4.48, 1.26, 0.112, block)
    slab(0, 1.906, 0.926, 4.49, 0.526, 0.154, rubber)
    slab(0, 0.606, 0.996, 4.44, 0.052, 0.121, edge)
    slab(0, 2.173, 1.022, 4.296, 0.063, 0.146, edge)
    // Six exhaust runners above the longitudinal collector.
    rail(0, 1.344, 0.992, 0.086, 4.308, edge)
    rail(0, 0.471, 1.023, 0.045, 4.352, water)
    rail(0, 1.132, 1.008, 0.041, 4.348, copper)
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.68
      plate(x, 1.945, 0.778, 0.654, 0.51, 0.554, alloy)
      for (let j = -1; j <= 1; j++) {
        slab(x, 1.949 + j * 0.086, 1.057, 0.45, 0.041, 0.063, edge)
        slab(x + j * 0.132, 2.199, 0.755, 0.052, 0.042, 0.393, edge)
      }
      for (const s of sides)
        for (const a of sides) stud(x + s * 0.259, 1.947 + a * 0.135, 1.057, 0.021)
      add(manifold, x, 1.34, 1, 1, 1, 1, alloy, 'steel')
      add(disks.get(8), x - 0.241, 1.344, 0.992, 0.106, 0.073, 0.106, brass, 'steel', 0, 0, half)
      slab(x - 0.226, 1.132, 1.014, 0.075, 0.123, 0.139, edge)
      stud(x - 0.226, 1.132, 1.085, 0.021)
      slab(x, 0.469, 1.026, 0.08, 0.157, 0.122, edge)
      if (i === 2 || i === 3) continue
      plate(x, 0.851, 0.978, 0.602, 0.374, 0.086, enamel)
      plate(x, 0.851, 1.02, 0.485, 0.287, 0.032, block)
      if (i === 1 || i === 4) valve(x, 0.852, 1.073)
      else {
        for (let j = -1; j <= 1; j++)
          slab(x + j * 0.088, 0.85, 1.044, 0.04, 0.188, 0.035, edge, -0.4)
      }
      for (const a of sides) cap(x + a * 0.258, 0.851, 1.024, 0.023, 0.019, brass, 6)
    }
    plate(0, 0.85, 0.986, 1.248, 0.42, 0.082, enamel)
    badge(0.848, 1.027)
    for (const s of sides) {
      const u = s * 2.155
      slab(s * 2.152, 1.199, 0.908, 0.215, 1.87, 0.124, block)
      post(u, 1.158, 1.012, 0.059, 1.496, water)
      for (const y of [0.472, 1.132, 1.344, 1.836])
        post(u, y, 1.012, 0.081, 0.091, y === 1.132 ? brass : edge)
      for (const x of [1.67, 0.851]) {
        slab(s * x, 0.223, 1.017, 0.285, 0.217, 0.154, enamel)
        slab(s * x, 0.231, 1.086, 0.169, 0.064, 0.024, rubber)
      }
    }
  }

  function end() {
    plate(0, 1.2, 2.268, 2.123, 1.958, 0.092, shadow)
    plate(0, 1.198, 2.312, 2.059, 1.902, 0.035, block)
    slab(0, 1.925, 2.286, 2.08, 0.468, 0.16, enamel)
    slab(0, 2.177, 2.244, 2.171, 0.057, 0.293, block)
    badge(1.925, 2.349)
    for (const s of sides) {
      const x = s * 0.752
      slab(s * 1.014, 1.168, 2.309, 0.155, 1.974, 0.134, shadow)
      slab(s * 1.017, 1.167, 2.369, 0.126, 1.952, 0.033, block)
      for (const y of [0.417, 1.53]) stud(s * 1.019, y, 2.387, 0.026, edge)
      cap(x, 1.926, 2.355, 0.177, 0.05, shadow, 16)
      cap(x, 1.926, 2.367, 0.148, 0.037, brass, 16)
      cap(x, 1.926, 2.381, 0.118, 0.02, pearl, 16)
      for (let j = -2; j <= 2; j++)
        slab(
          x + 0.09 * Math.sin(0.79 * j),
          1.926 + 0.09 * Math.cos(0.79 * j),
          2.392,
          0.014,
          0.03,
          0.009,
          shadow,
          -0.79 * j,
        )
      const needle = s * (number === 1 ? 0.71 : 0.21)
      slab(
        x + 0.038 * Math.sin(needle),
        1.926 + 0.038 * Math.cos(needle),
        2.393,
        0.018,
        0.099,
        0.01,
        red,
        -needle,
      )
      cap(x, 1.926, 2.394, 0.02, 0.011, shadow, 6)
      for (const y of [0.335, 1.613]) cap(s * 0.673, y, 2.332, 0.034, 0.026, brass, 6)
    }
  }

  function drive() {
    end()
    const y = 0.968
    cap(0, y, 2.303, 0.684, 0.091, shadow, 28)
    cap(0, y, 2.329, 0.594, 0.047, rubber, 28)
    add(rim, 0, y, 2.356, 1, 1, 1, alloy, 'steel')
    for (let i = 0; i < 9; i++)
      add(fan, 0, y, 2.362, 1, 1, 0.018, edge, 'steel', 0, 0, (2 * pi * i) / 9)
    add(guard, 0, y, 2.385, 1, 1, 1, alloy, 'steel')
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      slab(0.363 * Math.cos(a), y + 0.363 * Math.sin(a), 2.382, 0.449, 0.026, 0.02, alloy, a)
      stud(0.601 * Math.cos(a), y + 0.601 * Math.sin(a), 2.399, 0.026)
    }
    cap(0, y, 2.368, 0.21, 0.038, block, 16)
    cap(0, y, 2.382, 0.133, 0.03, brass, 16)
    cap(0, y, 2.391, 0.058, 0.018, shadow, 6)
    for (const s of sides) {
      add(elbow, s * 0.818, 0.955, 2.308, 1, 1, 1, copper, 'steel')
      for (const v of [0.355, 1.576]) cap(s * 0.818, v, 2.321, 0.093, 0.062, shadow)
      for (const v of [0.466, 1.471]) post(s * 0.818, v, 2.308, 0.089, 0.092, brass)
      post(s * 0.818, 0.964, 2.308, 0.078, 0.121, shadow)
    }
  }

  function exchanger() {
    end()
    plate(0, 1.159, 2.316, 1.862, 0.858, 0.1, rubber)
    for (let i = -5; i <= 5; i++)
      slab(0, 1.151 + i * 0.07, 2.365, 1.685, 0.024, 0.064, edge, 0, -0.31)
    rail(0, 0.503, 2.31, 0.067, 1.528, copper)
    valve(0, 0.508, 2.374)
    for (const s of sides) {
      slab(0.469 * s, 1.146, 2.378, 0.051, 0.834, 0.041, alloy)
      for (let i = 0; i < 2; i++) {
        const x = s * (0.357 + i * 0.407)
        post(x, 0.523, 2.304, 0.092, 0.364, i ? alloy : enamel)
        post(x, 0.645, 2.304, 0.096, 0.047, shadow)
      }
    }
  }

  local(b.x, b.y, b.z, number === 2 ? pi : 0, () => {
    slab(0, 0.067, 0, b.w, 0.134, b.d, rubber)
    slab(0, 0.155, 0, b.w - 0.013, 0.043, b.d - 0.01, edge)
    slab(0, 0.241, 0, b.w - 0.092, 0.148, b.d - 0.059, block)
    slab(0, 1.191, 0, 1.873, 1.84, 4.539, shadow)
    slab(0, 2.068, 0, 0.984, 0.13, 4.453, enamel)
    slab(0, 2.149, 0, 0.532, 0.08, 4.174, rubber)
    for (let i = -10; i <= 10; i++) slab(0, 2.199, 0.198 * i, 0.504, 0.041, 0.051, alloy)
    for (const s of sides) {
      cap(s * 0.366, 2.159, 0, 0.043, 4.136, copper)
      for (const z of [-1.78, 0, 1.78]) cap(s * 0.366, 2.159, z, 0.06, 0.113, brass)
      local(0, 0, 0, s * half, bank)
    }
    drive()
    local(0, 0, 0, pi, exchanger)
  })
}
