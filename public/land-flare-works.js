import * as T from './three.js'
import { yard } from './land-flare-yard.js'
import { controlLevel } from './flare.js'

const sides = [-1, 1]
const half = Math.PI / 2
const coal = 0x222928,
  iron = 0x435351,
  aged = 0x977147,
  ivory = 0xecd9b0,
  zinc = 0xbdbdb1,
  brass = 0xd69737,
  blue = 0x276567,
  rust = 0x8b4225,
  red = 0xc43d1f
const warm = new T.Color(3.32, 2.18, 0.82),
  running = new T.Color(0.72, 2.14, 1.96)
const nut = new T.CylinderGeometry(1, 1, 1, 6)
const dial = new T.CylinderGeometry(1, 1, 1, 16)
const ring = new T.TorusGeometry(1, 0.118, 5, 15)
const hose = new T.TorusGeometry(1, 0.119, 5, 19)

// Shallow embossing at the corners of playable cover keeps grazing shots
// visible. Scaling is scoped to the drawing frame, never to the room.
function relief(k, x, y, z, yaw, depth, draw) {
  k.local(x, y, z, yaw, () => {
    k.currentTransform().scale(new T.Vector3(1, 1, depth))
    draw()
  })
}

// The local face always points out in +Z. Panels are shallow, even on
// the narrow returns beside the doors and shutters.
function screen(k, kind, x, y, z, w, h) {
  const { box, stamp } = k
  box(x, y, z, w + 0.098, h + 0.104, 0.044, iron, 'steel')
  box(x, y, z + 0.022, w + 0.034, h + 0.038, 0.024, coal)
  stamp(kind, x, y, z + 0.036, w, h)
  for (const t of sides)
    box(x + t * (w / 2 + 0.033), y, z + 0.023, 0.026, 0.11, 0.014, zinc, 'steel')
}
function switches({ box }, x, y, z, count, spacing = 0.11) {
  for (let i = 0; i < count; i++) {
    const u = x + (i - (count - 1) / 2) * spacing
    box(u, y, z, 0.079, 0.095, 0.039, coal, 'steel')
    box(
      u,
      y + (i % 3 ? 0.007 : -0.007),
      z + 0.024,
      0.047,
      i % 3 ? 0.039 : 0.061,
      0.017,
      i === 0 ? warm : i === count - 1 ? running : ivory,
    )
  }
}
function indicator({ box, add, stamp }, x, y, z, r, a = 0.505) {
  box(x, y, z, r * 2.28, r * 2.28, 0.064, coal, 'steel')
  stamp('pressure', x, y, z + 0.035, r * 2, r * 2)
  add(ring, x, y, z + 0.034, r * 0.976, r * 0.976, r * 0.65, zinc, 'steel')
  box(
    x + 0.228 * r * Math.cos(a),
    y + 0.228 * r * Math.sin(a),
    z + 0.044,
    r * 0.871,
    r * 0.061,
    0.009,
    red,
    'grain',
    0,
    0,
    a,
  )
  add(nut, x, y, z + 0.048, r * 0.096, 0.023, r * 0.096, coal, 'steel', 0, half)
}
function plate({ box, label }, x, y, z, w, name) {
  box(x, y, z, w, 0.261, 0.038, coal, 'steel')
  label(x, y, z + 0.022, w * 0.84, 0.182, name, ivory)
  box(x, y - 0.111, z + 0.024, w - 0.038, 0.018, 0.018, brass)
}
function servicePad({ box, stamp }, x, y, z, s = 1) {
  box(x, y + 0.008, z, 0.253 * s, 0.018, 0.304 * s, aged, 'steel')
  stamp('order', x, y + 0.018, z, 0.227 * s, 0.281 * s, 0, -half)
  box(x, y + 0.024, z - 0.124 * s, 0.113 * s, 0.015, 0.049 * s, iron, 'steel')
  box(x + 0.148 * s, y + 0.01, z + 0.007, 0.015, 0.021, 0.219 * s, brass, 'grain', 0.072)
  box(x + 0.141 * s, y + 0.01, z - 0.093, 0.02, 0.021, 0.037 * s, rust, 'grain', 0.072)
}

// Field switchboard. The tall pump body sits behind a pair of hard copper
// lines, a protected gauge and the circular inspection flange at its foot.
function pump(k, b) {
  const { x, z, w, d, h } = b
  const { local, box, pipe, add, stamp } = k
  k.relief(x, 0, z + d / 2, 0, 0.396, () => {
    box(0, 1.698, 0.002, 1.014, 3.014, 0.036, blue, 'steel')
    for (const s of sides) {
      const u = s * 0.447
      pipe([u, 0.23, 0.062], [u, h - 0.23, 0.062], 0.063, s < 0 ? brass : aged, 'steel')
      for (const t of [0.349, 1.32, 2.51, h - 0.32])
        box(u, t, 0.058, 0.179, 0.079, 0.167, zinc, 'steel')
    }
    plate(k, 0, 2.898, 0.051, 0.589, 'P-03')
    indicator(k, 0, 2.122, 0.057, 0.291)
    switches(k, 0, 1.561, 0.079, 4, 0.142)
    box(0, 1.492, 0.041, 0.604, 0.288, 0.057, coal, 'steel')
    for (const t of sides) box(t * 0.113, 1.428, 0.084, 0.143, 0.035, 0.035, t > 0 ? ivory : brass)
    pipe([0, 1.02, 0.034], [0, 1.361, 0.034], 0.096, rust, 'steel')
    for (const [a, r, color] of [
      [0.036, 0.414, iron],
      [0.078, 0.344, zinc],
      [0.103, 0.268, blue],
    ])
      add(dial, 0, 0.826, a, r, 0.046, r, color, 'steel', 0, half)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      add(
        nut,
        0.299 * Math.sin(a),
        0.826 + 0.299 * Math.cos(a),
        0.109,
        0.028,
        0.046,
        0.028,
        coal,
        'steel',
        0,
        half,
      )
    }
    add(nut, 0, 0.826, 0.143, 0.123, 0.052, 0.123, aged, 'steel', 0, half)
    box(0, 0.274, 0.057, 0.843, 0.152, 0.119, iron, 'steel')
  })
  local(x - w / 2, 0, z, -half, () => {
    screen(k, 'lift', -0.022, 2.117, 0.079, 1.096, 0.522)
    box(0.409, 0.777, 0.036, 0.514, 0.246, 0.056, brass, 'steel')
    switches(k, 0.414, 0.767, 0.071, 3, 0.142)
    for (const s of sides) box(0.719 * s, 2.883, 0.068, 0.031, 0.564, 0.048, zinc, 'steel')
  })
  k.relief(x, 0, z - d / 2, Math.PI, 0.333, () => {
    for (let j = 0; j < 10; j++)
      box(0, 1.384 + j * 0.115, 0.04, 0.915, 0.058, 0.075, blue, 'steel', 0, -0.316)
    box(0, 1.882, 0.067, 0.366, 0.387, 0.054, coal, 'steel')
    stamp('notice', 0, 1.882, 0.098, 0.339, 0.351)
    for (const t of sides) box(0.482 * t, 1.728, 0.045, 0.064, 2.847, 0.066, aged, 'steel')
  })
}

function pumpBench(k, b) {
  const { local, box, stamp, add } = k
  const { x, z, w, d, h } = b
  local(x, h, z, 0, () => {
    for (const s of sides) {
      local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        screen(k, 'lift', -0.431, -0.371, d * 0.5 + 0.073, 0.835, 0.394)
        for (let i = 0; i < 2; i++)
          indicator(k, 0.261 + i * 0.392, -0.371, d * 0.5 + 0.072, 0.158, i === 0 ? 0.51 : 1.86)
        for (const t of sides) {
          box(t * 1.146, -0.528, d * 0.5 + 0.036, 0.121, 0.746, 0.078, iron, 'steel')
          box(t * 1.143, -0.21, d * 0.5 + 0.089, 0.083, 0.128, 0.03, brass, 'steel')
        }
        switches(k, 0.418, -0.658, d * 0.5 + 0.06, 6, 0.134)
        box(0, -0.857, d * 0.5 + 0.054, w - 0.425, 0.087, 0.072, rust, 'steel')
      })
      box(s * 1.14, 0.008, 0, 0.04, 0.013, d - 0.065, brass)
    }
    // The document and the caliper sit flat against the working surface,
    // below even the crouched eye line over this low counter.
    box(-0.441, 0.007, 0, 1.12, 0.014, 0.516, iron, 'steel')
    stamp('dispatch', -0.439, 0.016, 0.004, 0.921, 0.428, 0, -half)
    local(0.813, 0, 0.044, -0.178, () => servicePad(k, 0, 0, 0, 1.49))
    box(0.315, 0.012, -0.011, 0.043, 0.019, 0.426, zinc, 'steel')
    for (const u of [-0.18, -0.055]) {
      box(0.373, 0.022, u, 0.172, 0.025, 0.036, brass, 'steel')
      add(nut, 0.318, 0.041, u, 0.019, 0.011, 0.019, coal, 'steel')
    }
  })
}

// The spanners, mallet, valve key and hanging hose fit in the solid
// return between the destructible side door and the open service window.
function tools(k) {
  const { box, local, add, stamp } = k
  k.relief(7.326, 0, 11.784, half, 0.234, () => {
    box(0, 1.515, 0.023, 1.219, 1.551, 0.072, coal, 'steel')
    for (const s of sides) box(0.573 * s, 1.526, 0.064, 0.053, 1.504, 0.055, aged, 'steel')
    for (let j = 0; j < 9; j++) box(0, 1.101 + j * 0.117, 0.061, 1.114, 0.023, 0.024, iron, 'steel')
    box(0, 2.212, 0.076, 1.154, 0.102, 0.076, brass, 'steel')
    for (let i = 0; i < 3; i++) {
      const x = -0.417 + i * 0.153,
        h = 0.373 + i * 0.068
      box(x, 2.014 - h / 2, 0.081, 0.042, h, 0.048, zinc, 'steel')
      add(ring, x, 1.985 - h, 0.098, 0.063, 0.063, 0.127, zinc, 'steel')
      for (const s of sides)
        box(x + s * 0.041, 2.036, 0.093, 0.039, 0.096, 0.072, zinc, 'steel', 0, 0, -s * 0.32)
      box(x, 1.942, 0.114, 0.079, 0.031, 0.045, aged, 'steel')
    }
    box(0.157, 1.75, 0.084, 0.068, 0.579, 0.066, rust, 'steel')
    box(0.157, 1.99, 0.093, 0.259, 0.139, 0.083, zinc, 'steel')
    box(0.411, 1.72, 0.088, 0.069, 0.773, 0.077, red, 'steel')
    box(0.375, 1.979, 0.108, 0.145, 0.112, 0.088, iron, 'steel')
    for (const v of [0.115, 0.164, 0.211])
      add(hose, 0.187, 1.048, 0.098, v, v, 0.196, rust, 'steel')
    box(0.182, 1.245, 0.102, 0.158, 0.086, 0.136, brass, 'steel')
    stamp('notice', -0.289, 1.037, 0.088, 0.412, 0.415)
    box(0, 0.783, 0.071, 1.296, 0.107, 0.181, blue, 'steel')
  })
}

// Alternator and terminal box on the short ends of the generator. The
// long faces retain their original cooling louvres and access seams.
function generator(k, b) {
  const { x, z, w, d, h } = b
  const { local, box, pipe, add, stamp } = k
  k.relief(x, 0, z + d / 2, 0, 0.396, () => {
    const y = 1.209
    for (const t of sides) {
      box(0.576 * t, 1.081, 0.036, 0.093, 1.998, 0.125, iron, 'steel')
      box(0.465 * t, 0.326, 0.044, 0.307, 0.133, 0.096, coal, 'steel')
    }
    for (const [a, r, color] of [
      [0.03, 0.642, coal],
      [0.067, 0.573, aged],
      [0.094, 0.492, iron],
    ])
      add(dial, 0, y, a, r, 0.041, r, color, 'steel', 0, half)
    for (let j = 0; j < 14; j++) {
      const a = (j * Math.PI) / 7
      box(
        0.365 * Math.sin(a),
        y + 0.365 * Math.cos(a),
        0.122,
        0.066,
        0.171,
        0.044,
        coal,
        'steel',
        0,
        0,
        -a - 0.226,
      )
      if (j % 2 === 0)
        add(
          nut,
          0.529 * Math.sin(a),
          y + 0.529 * Math.cos(a),
          0.092,
          0.033,
          0.042,
          0.033,
          zinc,
          'steel',
          0,
          half,
        )
    }
    add(dial, 0, y, 0.129, 0.249, 0.058, 0.249, brass, 'steel', 0, half)
    add(nut, 0, y, 0.163, 0.132, 0.047, 0.132, coal, 'steel', 0, half)
    plate(k, 0, 1.997, 0.049, 0.911, 'G-17')
    box(0, 0.504, 0.04, 1.14, 0.077, 0.122, iron, 'steel')
  })
  k.relief(x, 0, z - d / 2, Math.PI, 0.333, () => {
    box(0, 1.193, 0.041, 1.211, 1.79, 0.119, coal, 'steel')
    screen(k, 'load', 0, 1.657, 0.105, 0.901, 0.504)
    for (const t of sides) {
      box(0.619 * t, 1.17, 0.042, 0.073, 1.94, 0.078, aged, 'steel')
      for (let j = 0; j < 4; j++)
        box(
          (0.282 + 0.08 * j) * t,
          0.72,
          0.134,
          0.053,
          0.593,
          0.084,
          j === 3 ? zinc : rust,
          'steel',
        )
    }
    stamp('trip', 0, 0.776, 0.106, 0.401, 0.427)
    switches(k, 0, 1.177, 0.106, 6, 0.151)
    box(0, 0.384, 0.103, 1.111, 0.101, 0.129, iron, 'steel')
  })
  local(x + w / 2, 0, z, half, () => {
    box(-0.353, 0.566, 0.029, 0.576, 0.271, 0.047, brass, 'steel')
    switches(k, -0.353, 0.548, 0.067, 3, 0.154)
    for (let i = 0; i < 4; i++)
      pipe([-0.71 + i * 0.34, 0.192, 0.073], [-0.71 + i * 0.34, 0.442, 0.073], 0.049, coal, 'steel')
  })
}

function power(k, b) {
  const { local, pipe, box, add, stamp } = k
  local(-7.271, 0, -8.356, -half, () => {
    box(0, 1.421, 0.036, 1.822, 2.36, 0.064, iron, 'steel')
    for (const t of sides) box(t * 0.842, 1.401, 0.08, 0.106, 2.35, 0.101, rust, 'steel')
    box(-0.338, 1.462, 0.074, 0.755, 1.778, 0.052, coal, 'steel')
    stamp('trip', -0.342, 1.826, 0.102, 0.479, 0.502)
    box(-0.338, 1.032, 0.12, 0.474, 0.522, 0.063, aged, 'steel')
    for (const s of sides) box(-0.338 + s * 0.134, 1.082, 0.134, 0.061, 0.384, 0.118, iron, 'steel')
    box(-0.338, 1.182, 0.181, 0.441, 0.097, 0.068, red, 'steel')
    for (let i = 0; i < 3; i++) {
      const u = 0.196 + 0.217 * i
      pipe([u, 0.373, 0.119], [u, 4.193, 0.119], 0.041, i === 0 ? coal : aged, 'steel')
      const feed = 3.299 + i * 0.274
      pipe([u, 4.193, 0.119], [u, 4.376, feed], 0.041, i === 0 ? coal : aged, 'steel')
      pipe([u, 4.376, feed], [-1.424, 4.62, feed], 0.041, i === 0 ? coal : aged, 'steel')
      for (const y of [0.749, 1.862, 2.988]) {
        for (const t of [-1, 0, 1])
          box(u, y + 0.078 * t, 0.104, 0.151, 0.039, 0.163, ivory, 'steel')
      }
    }
    for (const y of [0.459, 2.527, 3.362, 4.171]) {
      box(0, y, 0.092, 1.72, 0.098, 0.172, aged, 'steel')
      for (const s of sides) box(0.73 * s, y, 0.04, 0.131, 0.186, 0.097, iron, 'steel')
    }
    box(0.39, 1.353, 0.105, 0.648, 0.466, 0.118, coal, 'steel')
    switches(k, 0.394, 1.37, 0.181, 3, 0.189)
  })
  local(b.x, b.h, b.z, 0, () => {
    local(-0.166, 0, 0.073, 0.192, () => servicePad(k, 0, 0, 0, 1.48))
    box(0.233, 0.032, 0, 0.264, 0.067, 0.38, brass, 'steel')
    box(0.233, 0.068, -0.078, 0.209, 0.014, 0.114, coal, 'steel')
    box(0.237, 0.078, -0.079, 0.133, 0.008, 0.028, running)
    add(nut, 0.233, 0.09, 0.076, 0.063, 0.044, 0.063, iron, 'steel')
    for (let j = 0; j < 2; j++) {
      box(-0.184, 0.022, -0.316 - 0.092 * j, 0.409, 0.019, 0.021, zinc, 'steel')
      box(-0.337, 0.027, -0.316 - 0.092 * j, 0.226, 0.048, 0.064, j ? coal : red, 'steel')
    }
    screen(k, 'load', 0.001, -0.445, b.d / 2 + 0.073, 0.738, 0.411)
  })
}

export function workshops(kit, map, stamp) {
  const k = { ...kit, stamp, relief: relief.bind(null, kit) }
  for (const b of map.structures) {
    if (b.y === controlLevel && b.detail === 'desk') dispatch(k, b)
    if (b.y !== 0 || (b.detail !== 'desk' && b.detail !== 'machine')) continue
    if (Math.abs(b.x) > 14) continue
    if (b.x > 0) {
      if (b.detail === 'machine') pump(k, b)
      else pumpBench(k, b)
    } else if (b.detail === 'machine') generator(k, b)
    else power(k, b)
  }
  tools(k)
  yard(k, map)
}

// The handset sits below the sill. Mount the meters above each shutter
// and the records on door jambs so the breakable area stays clear.
function dispatch(k, b) {
  const { local, box, pipe, stamp, add } = k
  const { x, h, d, z } = b
  local(x, b.y + h, z, 0, () => {
    box(-0.296, 0.014, 0, 0.908, 0.028, 0.429, coal, 'steel')
    stamp('dispatch', -0.307, 0.031, 0, 0.832, 0.377, 0, -half)
    for (const t of sides) {
      for (let j = 0; j < 3; j++)
        box(-0.727 + j * 0.057, 0.032, 0.182 * t, 0.022, 0.014, 0.019, j === 2 ? warm : zinc)
      box(0.485, 0.024, 0.143 * t, 0.492, 0.047, 0.113, coal, 'steel')
      box(0.501, 0.058, 0.145 * t, 0.321, 0.064, 0.114, red, 'steel')
      box(0.479, 0.052, 0.202 * t, 0.184, 0.058, 0.038, rust, 'steel')
    }
    box(0.516, 0.077, 0, 0.135, 0.052, 0.26, red, 'steel')
    for (let j = 0; j < 6; j++) box(0.516, 0.103, -0.071 + j * 0.028, 0.084, 0.01, 0.011, rust)
    for (let j = 0; j < 12; j++)
      box(0.185, 0.031, -0.126 + j * 0.021, 0.058, 0.05, 0.013, coal, 'steel')
    pipe([0.16, 0.033, -0.123], [0.402, 0.034, -0.131], 0.014, coal)
    pipe([0.163, 0.033, 0.101], [0.402, 0.033, 0.131], 0.014, coal)
    for (const t of sides) {
      indicator(k, 0.102 + t * 0.235, -0.308, d / 2 + 0.082, 0.136, t > 0 ? 0.53 : 1.96)
      box(t * 0.709, -0.436, d / 2 + 0.036, 0.082, 0.631, 0.093, iron, 'steel')
    }
    plate(k, -0.457, -0.301, d / 2 + 0.097, 0.351, 'R-17')
    switches(k, 0.047, -0.576, d / 2 + 0.056, 8, 0.13)
  })
  local(0, controlLevel, 1.403, Math.PI, () => {
    // Paired relays and drawers fit below the second firing slit.
    for (const t of sides) {
      const u = 0.779 * t
      box(u, 0.457, 0.032, 0.916, 0.748, 0.097, iron, 'steel')
      for (let j = 0; j < 3; j++) {
        const v = 0.257 + 0.208 * j
        box(u, v, 0.091, 0.776, 0.179, 0.047, t > 0 ? blue : aged, 'steel')
        box(u, v + 0.026, 0.119, 0.317, 0.047, 0.069, coal, 'steel')
        box(u, v + 0.024, 0.155, 0.228, 0.035, 0.029, zinc, 'steel')
        box(u + 0.302, v - 0.027, 0.121, 0.07, 0.039, 0.016, ivory)
      }
    }
    box(0, 0.337, 0.028, 0.426, 0.578, 0.077, rust, 'steel')
    for (let j = 0; j < 7; j++)
      box(0, 0.183 + 0.062 * j, 0.087, 0.371, 0.029, 0.05, coal, 'steel', 0, -0.3)
  })
  for (const s of sides) {
    local(0, controlLevel, 1.411 * s, s > 0 ? Math.PI : 0, () => {
      const y = 2.538
      box(0, y, 0.024, 2.689, 0.471, 0.063, iron, 'steel')
      plate(k, 0, y, 0.079, 0.608, 'R-17')
      for (const t of sides) {
        const u = 0.829 * t
        if (s > 0) screen(k, t < 0 ? 'lift' : 'load', u, y, 0.063, 0.618, 0.311)
        else {
          indicator(k, u, y, 0.079, 0.17, t > 0 ? 0.521 : 1.43)
          switches(k, u + 0.342 * t, y, 0.077, 2, 0.105)
        }
      }
      for (const t of sides) {
        const u = t * 1.335
        box(u, 1.445, 0.036, 0.138, 2.696, 0.069, rust, 'steel')
        for (const v of [0.361, 2.041]) box(u, v, 0.072, 0.133, 0.075, 0.037, zinc, 'steel')
      }
    })
    k.relief(1.553 * s, controlLevel, -1.149 * s, -s * half, 0.375, () => {
      // Permit clips on the solid returns, clear of both doors.
      box(0, 1.496, 0.044, 0.434, 0.863, 0.078, coal, 'steel')
      stamp('order', 0, 1.538, 0.088, 0.361, 0.482)
      box(0, 1.797, 0.092, 0.199, 0.103, 0.038, zinc, 'steel')
      switches(k, 0, 1.157, 0.092, 3, 0.121)
      box(0, 0.721, 0.058, 0.157, 0.715, 0.132, iron, 'steel')
      for (const t of sides) box(0.052 * t, 0.747, 0.119, 0.021, 0.682, 0.034, aged, 'steel')
    })
    k.relief(1.551 * s, controlLevel, 1.149 * s, -s * half, 0.376, () => {
      box(0, 1.614, 0.038, 0.352, 0.766, 0.106, rust, 'steel')
      for (let j = 0; j < 7; j++)
        box(0, 1.622 + j * 0.039, 0.106, 0.254, 0.019, 0.033, coal, 'steel')
      box(0, 1.401, 0.099, 0.207, 0.147, 0.061, zinc, 'steel')
      add(nut, 0, 1.401, 0.143, 0.047, 0.043, 0.047, coal, 'steel', 0, half)
      box(0, 2.347, 0.037, 0.079, 0.701, 0.074, iron, 'steel')
    })
  }
  for (const s of sides) {
    box(0, controlLevel + 0.007, 0.718 * s, 2.974, 0.013, 0.052, brass, 'steel')
    for (let j = -3; j <= 3; j++)
      box(
        j * 0.153,
        controlLevel + 0.006,
        0.806 * s,
        0.053,
        0.012,
        0.125,
        coal,
        'steel',
        -0.415 * s,
      )
  }
}
