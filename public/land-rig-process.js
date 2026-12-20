import * as T from './three.js'
import { rig } from './oilrig.js'

const half = Math.PI / 2
const sides = [-1, 1]
const { middle, top } = rig
const iron = 0x4c4e4d,
  ink = 0x202c30,
  ox = 0x6a3324,
  zinc = 0xb6c0c8,
  rust = 0xa04b36,
  signal = 0xd94b28,
  gold = 0xedb330,
  ivory = 0xf0ead6

// Closed flanges cover the ends of open, lightweight spools. Quarter bends
// are tangent to both neighbours. Runs here turn through right angles only.
const shaft = new T.CylinderGeometry(1, 1, 1, 8, 1, true)
const ferrule = new T.CylinderGeometry(1, 1, 1, 8)
const elbowRadius = 1.45
const elbow = new T.TorusGeometry(elbowRadius, 1, 8, 5, half)
const up = new T.Vector3(0, 1, 0)
export function line({ add }, path, r, paint = gold) {
  const points = path.map((a) => new T.Vector3(...a))
  const turn = r * elbowRadius
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1],
      b = points[j]
    const v = b.clone().sub(a).normalize()
    const w = j + 1 < points.length && points[j + 1].clone().sub(b).normalize()
    const first = j === 1 ? 0 : turn
    const len = a.distanceTo(b) - first - (w ? turn : 0)
    const angle = new T.Quaternion().setFromUnitVectors(up, v)
    const spool = (shape, at, length, radius, color) =>
      add(
        shape,
        ...a.clone().addScaledVector(v, first + at),
        radius,
        length,
        radius,
        color,
        'steel',
        angle,
      )
    spool(shaft, len / 2, len, r, paint)
    if (len > 3 * r) {
      const inset = Math.min(1.74 * r, len * 0.24)
      for (const d of [inset, len - inset]) {
        spool(ferrule, d, r * 0.58, r * 1.32, paint)
        spool(shaft, d, r * 0.127, r * 1.336, iron)
      }
    }
    if (w) {
      const normal = v.clone().cross(w)
      const basis = new T.Matrix4().makeBasis(w.clone().negate(), v, normal)
      const pivot = b.clone().addScaledVector(v, -turn).addScaledVector(w, turn)
      add(elbow, ...pivot, r, r, r, paint, 'steel', new T.Quaternion().setFromRotationMatrix(basis))
    }
  }
}

// Per-vertex salt and oil staining survives distance and doesn't require
// an extra texture. Rings are given from the waterline to the upper rim.
export function shell(segments, rings) {
  const g = new T.CylinderGeometry(1, 1, 1, segments, rings.length - 1)
  const p = g.attributes.position
  const colors = []
  const last = rings.length - 1
  for (let i = 0; i < p.count; i++) {
    const row = Math.round((p.getY(i) + 0.5) * last)
    const [height, tint] = rings[row]
    const angle = Math.atan2(p.getX(i), p.getZ(i))
    const salt = 0.88 + 0.11 * Math.sin(11 * angle) + 0.07 * Math.sin(7 * angle + row * 0.8)
    const color = new T.Color(tint).multiplyScalar(salt)
    colors.push(color.r, color.g, color.b)
    p.setY(i, height - 0.5)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}

const wheel = new T.TorusGeometry(0.18, 0.023, 5, 14)
const fitting = new T.CylinderGeometry(1, 1, 1, 14)
function valve({ add, box, pipe }, x, y, z, r = 1) {
  pipe([x, y, z - 0.171], [x, y, z + 0.052], 0.046 * r, ink, 'steel')
  add(wheel, x, y, z, r, r, r, signal, 'steel')
  for (const a of [0, half]) box(x, y, z, 0.364 * r, 0.03 * r, 0.04, signal, 'steel', 0, 0, a)
  add(ferrule, x, y, z + 0.049, 0.048 * r, 0.041, 0.048 * r, zinc, 'steel', 0, half)
}

// Bolt-on valve box. The door and its controls fit inside the unused
// corner of the square collision footprint around a cylindrical vessel.
function pump({ box, pipe, add, label }, id) {
  box(0, 0.842, -0.23, 0.74, 1.61, 0.484, iron, 'steel')
  box(0, 0.46, -0.054, 0.754, 0.87, 0.147, 0x687a78, 'steel')
  for (let j = 0; j < 5; j++) box(0, 0.18 + j * 0.068, 0.024, 0.53, 0.034, 0.025, ink)
  box(0, 0.683, 0.02, 0.57, 0.25, 0.034, ink, 'steel')
  label(0, 0.677, 0.041, 0.466, 0.175, id, ivory)
  box(0, 1.305, 0.006, 0.68, 0.619, 0.033, ink, 'steel')
  add(fitting, -0.068, 1.346, 0.033, 0.192, 0.071, 0.192, iron, 'steel', 0, half)
  add(fitting, -0.068, 1.346, 0.074, 0.159, 0.03, 0.159, ivory, 'grain', 0, half)
  for (let n = -2; n <= 2; n++) {
    const a = n * 0.9
    box(
      -0.068 + 0.123 * Math.sin(a),
      1.346 + 0.123 * Math.cos(a),
      0.092,
      0.018,
      0.04,
      0.008,
      ink,
      'grain',
      0,
      0,
      -a,
    )
  }
  box(-0.041, 1.386, 0.101, 0.017, 0.139, 0.013, signal, 'grain', 0, 0, -0.545)
  pipe([0.231, 1.104, 0.048], [0.231, 1.502, 0.048], 0.033, zinc, 'steel')
  box(0, 1.659, -0.22, 0.796, 0.068, 0.615, gold, 'steel')
}

const drumWall = shell(32, [
  [0, 0x792d27],
  [0.13, 0xa83b2d],
  [0.18, 0xc04c3a],
  [0.78, 0xd85643],
  [0.93, 0xc24633],
  [1, 0x842c25],
])
const drumRim = new T.CylinderGeometry(1, 1, 1, 32)
export function fuelTank(k, { x, y, z, h, w }) {
  const { add, box, local, pipe, label } = k
  const r = w / 2
  local(x, y, z, 0, () => {
    box(0, 0.088, 0, w, 0.176, w, ox, 'steel')
    add(drumWall, 0, h * 0.5, 0, r, h, r, 0xffffff, 'steel')
    for (const layer of [0.237, 0.418, h - 0.054])
      add(drumRim, 0, layer, 0, r + 0.024, 0.089, r + 0.024, layer < 0.3 ? ox : rust, 'steel')
    add(drumRim, 0, h, 0, r - 0.061, 0.024, r - 0.061, 0xb64b38, 'steel')
    for (const s of sides) {
      local(0, 0, 0, s < 0 ? -half : half, () => {
        // Stencil on a flat welded nameplate with turned-down ends.
        box(0, 1.34, r - 0.072, 1.94, 0.846, 0.19, 0x922e29, 'steel')
        for (const t of sides) box(0, 1.34 + t * 0.388, r + 0.032, 1.93, 0.038, 0.027, ivory)
        label(0, 1.354, r + 0.038, 1.81, 0.462, 'BRENT', ivory)
        for (const t of sides) {
          const u = 1.949 * t
          pipe([u, 0.126, 1.93], [u, h - 0.09, 1.93], 0.123, iron, 'steel')
          for (const level of [0.32, h - 0.285])
            box(u * 0.823, level, 1.583, 0.22, 0.118, 1.162, rust, 'steel', t * 0.785)
          box(u, h - 0.11, 1.93, 0.319, 0.112, 0.321, gold, 'steel')
        }
      })
    }
    // Incoming transfer line, guarded level glass and metering cabinet.
    local(-1.95, 0, -1.48, -half, () => pump(k, z > 3 ? 'P-22' : 'P-21'))
    local(-1.8, 0, 1.53, -half, () => {
      box(0, 1.191, -0.084, 0.513, 1.846, 0.576, ox, 'steel')
      box(0, 1.192, 0.214, 0.411, 1.767, 0.046, iron, 'steel')
      box(0.054, 1.187, 0.244, 0.084, 1.541, 0.019, ivory)
      box(0.054, 0.831, 0.255, 0.082, 0.795, 0.017, gold)
      for (let j = 0; j <= 10; j++)
        box(-0.082, 0.447 + j * 0.151, 0.244, j % 5 ? 0.085 : 0.134, 0.024, 0.027, zinc)
      valve(k, 0, 0.459, 0.316, 0.86)
    })
    for (const s of sides) {
      const z = s * 1.48
      box(1.747, 0.834, z, 0.651, 1.353, 0.669, iron, 'steel')
      box(2.064, 1.186, z, 0.139, 0.495, 0.697, rust, 'steel')
      line(
        k,
        [
          [1.82, 1.38, z],
          [1.82, 1.94, z],
          [1.14, 1.94, z],
        ],
        0.12,
        gold,
      )
    }
    // Bolted manway and a duplex relief valve, shallow enough to step over.
    for (const [a, depth, radius, paint] of [
      [0.022, 0.062, 0.566, iron],
      [0.071, 0.046, 0.513, ox],
      [0.102, 0.03, 0.42, rust],
    ])
      add(drumRim, -0.673, h + a, 0.314, radius, depth, radius, paint, 'steel')
    for (let i = 0; i < 8; i++)
      add(
        ferrule,
        -0.673 + 0.469 * Math.cos((i * Math.PI) / 4),
        h + 0.106,
        0.314 + 0.469 * Math.sin((i * Math.PI) / 4),
        0.034,
        0.051,
        0.034,
        zinc,
        'steel',
      )
    for (const s of sides) {
      add(fitting, -0.463, h + 0.069, -0.783 + s * 0.202, 0.141, 0.147, 0.141, iron, 'steel')
      add(fitting, -0.463, h + 0.146, -0.783 + s * 0.202, 0.159, 0.035, 0.159, gold, 'steel')
    }
  })
}

export function supply(k) {
  // Paired loading headers, both ends set into the drum roofs. Keep the
  // starboard catwalk open underneath, even between the access hatches.
  for (const d of [0, 0.698]) {
    line(
      k,
      [
        [12.65, top + 2.25, 0.19 + d],
        [12.65, top + 3.46, 0.19 + d],
        [14.92 + d, top + 3.46, 0.19 + d],
        [14.92 + d, top + 3.46, 6.246 + d],
        [12.65, top + 3.46, 6.246 + d],
        [12.65, top + 2.25, 6.246 + d],
      ],
      0.225,
    )
  }
  // The silver return crosses outboard of the stair landing and runs
  // down to a beam just below the transfer deck. Neither end floats in the lane.
  line(
    k,
    [
      [12.51, top + 2.29, 7.95],
      [12.51, top + 2.792, 7.95],
      [15.91, top + 2.792, 7.95],
      [15.91, top + 2.792, -5.47],
      [15.91, 3.348, -5.47],
      [14.5, 3.348, -5.47],
    ],
    0.159,
    zinc,
  )
  line(
    k,
    [
      [12.63, top + 2.09, 13.78],
      [12.63, top + 3.073, 13.78],
      [15.62, top + 3.073, 13.78],
      [15.62, top + 3.073, 10.55],
      [15.62, middle + 3.2, 10.55],
      [14.55, middle + 3.2, 10.55],
      [14.55, middle + 3.2, 14.88],
    ],
    0.195,
    gold,
  )
  for (const z of [1.421, 5.435]) {
    k.box(14.95, top + 2.855, z, 0.119, 1.18, 0.162, iron, 'steel')
    k.box(14.148, top + 2.227, z, 1.724, 0.112, 0.161, iron, 'steel')
    k.box(15.291, top + 3.171, z, 1.112, 0.128, 0.146, iron, 'steel')
  }
  // Compressor and receiver on the other side of the well.
  for (const x of [-11.552, -11.124])
    line(
      k,
      [
        [x, top + 1.61, 4.117],
        [x, top + 2.425, 4.117],
        [x, top + 2.425, 2.244],
      ],
      0.098,
      x < -11.3 ? gold : zinc,
    )
}

// On the short ends of the compressor the fan, filter and controls
// sit within the service lip. No aisle becomes a row of false cover.
export function compressor(k, b) {
  const { x, y, z, w } = b
  const { local, box, add, pipe, label } = k
  for (const s of sides)
    local(x + s * w * 0.5, y, z, s * half, () => {
      box(0, 1.367, 0.012, 2.934, 2.378, 0.054, iron, 'steel')
      box(0, 1.471, 0.042, 2.736, 1.919, 0.038, ink, 'steel')
      for (const t of sides) {
        box(1.371 * t, 1.473, 0.071, 0.071, 2.009, 0.051, zinc, 'steel')
        for (const i of [0, 1, 2])
          box(
            (0.721 + 0.182 * i) * t,
            0.352,
            0.056,
            0.092,
            0.207,
            0.056,
            gold,
            'grain',
            0,
            0,
            -0.546,
          )
      }
      box(0, 0.327, 0.052, 1.021, 0.236, 0.041, ink, 'steel')
      label(0, 0.326, 0.081, 0.871, 0.167, 'AIR', ivory)
      local(-0.38, 1.477, 0.061, 0, () => {
        add(drumRim, 0, 0, 0.012, 0.895, 0.052, 0.895, iron, 'steel', 0, half)
        add(drumRim, 0, 0, 0.041, 0.818, 0.041, 0.818, 0x161b1c, 'grain', 0, half)
        for (let n = 0; n < 7; n++) {
          const a = (n * Math.PI * 2) / 7
          box(
            0.462 * Math.cos(a),
            0.462 * Math.sin(a),
            0.078,
            0.619,
            0.199,
            0.026,
            0x626963,
            'steel',
            0,
            0,
            a + 0.196,
          )
        }
        add(fitting, 0, 0, 0.093, 0.211, 0.089, 0.211, ox, 'steel', 0, half)
        add(ferrule, 0, 0, 0.149, 0.086, 0.035, 0.086, zinc, 'steel', 0, half)
        for (let i = -5; i <= 5; i++)
          box(
            0,
            i * 0.137,
            0.142,
            2 * Math.sqrt(0.835 ** 2 - (i * 0.137) ** 2),
            0.035,
            0.026,
            iron,
            'steel',
          )
        for (const a of sides) box(a * 0.349, 0, 0.16, 0.025, 1.53, 0.023, iron, 'steel')
      })
      box(0.911, 1.476, 0.071, 0.672, 1.687, 0.047, 0x697575, 'steel')
      for (let n = 0; n < 6; n++)
        box(0.916, 1.78 + n * 0.072, 0.112, 0.529, 0.038, 0.061, ink, 'steel')
      box(0.911, 1.523, 0.113, 0.49, 0.201, 0.049, gold, 'steel')
      label(0.911, 1.52, 0.142, 0.36, 0.143, '440 V', ink)
      for (const t of sides)
        pipe(
          [0.91 + 0.167 * t, 0.649, 0.128],
          [0.91 + 0.167 * t, 1.287, 0.128],
          0.043,
          t < 0 ? zinc : ox,
          'steel',
        )
      valve(k, 0.917, 1.036, 0.136, 1)
    })
}
