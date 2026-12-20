import * as T from './three.js'

const sides = [-1, 1],
  half = Math.PI / 2
const ink = 0x272928,
  cream = 0xe6d7ad,
  zinc = 0x9e9c91,
  iron = 0x465051,
  ochre = 0xe29b35,
  paint = 0xa63821,
  sage = 0x386665,
  brown = 0x7a422f
const lamp = new T.Color(3.72, 2.23, 1.18)
const hex = new T.CylinderGeometry(1, 1, 1, 6)
const rim = new T.CylinderGeometry(1, 1, 1, 24)
const handle = new T.TorusGeometry(0.209, 0.022, 5, 17)

// A light and threshold frame the open entrances. The pane and shutter
// frames are shorter and leave every breakable edge completely exposed.
function lintel({ box, local }, x, z, turn, w, h, open = true, ladder = false) {
  local(x, 0, z, turn, () => {
    const u = ladder ? w - 0.169 : w + 0.264
    box(0, h + 0.186, 0.052, u, 0.247, 0.091, ink, 'steel')
    box(0, h + 0.336, 0.067, u + 0.097, 0.074, 0.192, iron, 'steel', 0, 0.117)
    box(0, h + 0.091, 0.112, u - 0.151, 0.043, 0.045, open ? ochre : zinc, 'steel')
    if (open) {
      box(0, h + 0.21, 0.109, w * 0.674, 0.088, 0.074, lamp)
      for (const t of sides) {
        if (ladder && t < 0) continue
        const a = t * (w / 2 + 0.178)
        box(a, h * 0.5, 0.003, 0.123, h, 0.023, iron, 'steel')
        for (let i = 0; i < 3; i++)
          box(a, 0.426 + 0.241 * i, 0.018, 0.104, 0.128, 0.017, ochre, 'grain', 0, 0, -t * 0.173)
      }
    } else {
      for (let i = -3; i <= 3; i++)
        box(i * w * 0.133, h + 0.197, 0.113, w * 0.093, 0.088, 0.032, iron, 'steel', 0, -0.231)
    }
  })
}

function duct({ box }, x, y, z, w) {
  box(x, y, z, w, 0.496, 0.046, ink, 'steel')
  for (let j = -2; j <= 2; j++)
    box(x, y + 0.085 * j, z + 0.039, w - 0.085, 0.041, 0.071, zinc, 'steel', 0, -0.397)
}

// Bolted returns, a weather strip and a pair of service lines under
// the eaves. Each span ends before any roof ladder or outside stair.
function chase({ box, local, pipe }, x, z, turn, len, wet = false) {
  local(x, 0, z, turn, () => {
    const u = len / 2
    box(0, 4.921, 0.017, len, 0.191, 0.123, wet ? sage : brown, 'steel')
    box(0, 4.862, 0.103, len - 0.068, 0.069, 0.073, ink, 'steel')
    for (const t of sides)
      pipe(
        [-u, 4.543 + t * 0.096, 0.076],
        [u, 4.543 + t * 0.096, 0.076],
        0.05,
        t < 0 ? iron : wet ? ochre : paint,
        'steel',
      )
    for (const f of [-0.456, 0, 0.456]) {
      box(len * f, 4.643, 0.071, 0.077, 0.614, 0.171, iron, 'steel')
      box(len * f, 4.446, 0.156, 0.112, 0.126, 0.031, cream, 'steel')
    }
    for (const t of sides) box(t * (u - 0.039), 4.532, 0.064, 0.152, 0.311, 0.179, iron, 'steel')
  })
}

function manifold({ local, box, add, pipe, stamp }) {
  local(8.328, 0, 15.489, 0, () => {
    // Inlet and dump lines return through the wall, above a drain pan.
    box(0, 1.516, 0.022, 1.645, 2.372, 0.092, iron, 'steel')
    for (const t of sides) {
      const u = t * 0.643
      box(u, 1.465, 0.082, 0.216, 2.011, 0.076, ink, 'steel')
      pipe([u, 0.404, 0.116], [u, 2.422, 0.116], 0.065, t > 0 ? ochre : paint, 'steel')
      for (const y of [0.554, 1.185, 2.343]) box(u, y, 0.108, 0.216, 0.104, 0.173, zinc, 'steel')
      pipe([u, 2.346, 0.117], [u, 2.346, -0.096], 0.07, zinc, 'steel')
      add(handle, u, 1.422, 0.161, 0.72, 0.72, 0.715, paint, 'steel')
      for (const a of [-0.778, 0.778])
        box(u, 1.422, 0.156, 0.281, 0.028, 0.044, ochre, 'steel', 0, 0, a)
      add(hex, u, 1.422, 0.186, 0.047, 0.043, 0.047, iron, 'steel', 0, half)
    }
    box(0, 0.363, 0.077, 1.843, 0.136, 0.231, brown, 'steel')
    box(0, 0.755, 0.091, 0.734, 0.506, 0.063, ink, 'steel')
    for (let j = 0; j < 4; j++)
      box(0, 0.623 + j * 0.094, 0.139, 0.696, 0.041, 0.069, zinc, 'steel', 0, -0.308)
    stamp('notice', 0, 1.425, 0.074, 0.547, 0.556)
    box(0, 2.106, 0.079, 0.741, 0.607, 0.061, sage, 'steel')
    stamp('pressure', 0, 2.107, 0.112, 0.529, 0.534)
    box(0.033, 2.16, 0.124, 0.248, 0.016, 0.026, paint, 'steel', 0, 0, 0.973)
    add(hex, 0, 2.107, 0.145, 0.036, 0.039, 0.036, ink, 'steel', 0, half)
    box(0, 2.659, 0.072, 1.864, 0.102, 0.251, iron, 'steel', 0, 0.163)
    for (const t of sides) {
      pipe(
        [t * 0.687, 2.61, 0.104],
        [t * 0.687, 3.139, 0.104],
        0.047,
        t > 0 ? ochre : paint,
        'steel',
      )
      box(t * 0.687, 3.062, 0.044, 0.181, 0.163, 0.172, iron, 'steel')
    }
  })
  // Fire hose cabinet on the solid between the window and the breach.
  local(7.104, 0, 11.793, -half, () => {
    box(0, 1.448, 0.029, 0.91, 1.556, 0.111, paint, 'steel')
    box(0, 1.344, 0.082, 0.777, 1.149, 0.043, ink, 'steel')
    for (const s of [1.428, 1.141, 0.865, 0.617])
      add(handle, 0, 1.336, 0.112, s, s, 0.87, paint, 'steel')
    box(0, 1.878, 0.137, 0.436, 0.076, 0.076, zinc, 'steel')
    box(-0.049, 2.059, 0.089, 0.324, 0.054, 0.044, cream, 'grain', 0, 0, 0.167)
    box(0.154, 2.097, 0.093, 0.103, 0.112, 0.047, cream, 'grain', 0, 0, 0.167)
    box(-0.171, 2.003, 0.093, 0.059, 0.113, 0.041, cream, 'grain', 0, 0, -0.274)
  })
}

function switchgear({ local, box, stamp, pipe, relief }) {
  relief(-12.369, 0, -6.878, 0, 0.269, () => {
    box(0, 1.851, 0.041, 0.997, 2.714, 0.09, brown, 'steel')
    box(0, 1.804, 0.089, 0.849, 2.337, 0.056, iron, 'steel')
    stamp('trip', 0, 2.243, 0.121, 0.614, 0.619)
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.223
      box(x, 1.37, 0.113, 0.165, 0.897, 0.085, ink, 'steel')
      for (let i = 0; i < 3; i++)
        box(
          x,
          1.162 + i * 0.204,
          0.151,
          0.129,
          0.066,
          0.07,
          i === 0 ? paint : cream,
          'steel',
          0,
          0.274,
        )
      pipe([x, 3.11, 0.084], [x, 4.67, 0.084], 0.056, j ? iron : paint, 'steel')
    }
    for (const y of [0.689, 3.144, 3.816, 4.594])
      box(0, y, 0.09, y < 3.3 ? 0.898 : 0.591, 0.11, 0.161, zinc, 'steel')
  })
  local(-7.05, 0, -8.251, half, () => {
    box(0, 1.635, 0.033, 1.741, 2.374, 0.08, iron, 'steel')
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.278
      box(x, 1.521, 0.081, 0.237, 1.662, 0.091, j % 2 ? ink : brown, 'steel')
      for (const y of [0.614, 1.072, 2.431]) box(x, y, 0.113, 0.19, 0.072, 0.103, cream, 'steel')
    }
    box(0, 1.745, 0.143, 0.774, 0.71, 0.061, zinc, 'steel')
    stamp('trip', 0, 1.743, 0.176, 0.569, 0.581)
    box(0, 2.766, 0.067, 1.827, 0.135, 0.207, brown, 'steel')
  })
}

// A deep-looking intake without a protruding fan cage. The blades,
// retaining ring and shutters are nested in a shallow recess.
function intake({ box, add }, x, y, turn) {
  for (const [z, r, tint] of [
    [0.026, 0.934, iron],
    [0.048, 0.843, zinc],
    [0.068, 0.792, ink],
  ])
    add(rim, x, y, z, r, 0.027, r, tint, 'steel', 0, half)
  for (let j = 0; j < 9; j++) {
    const a = (j * 2 * Math.PI) / 9
    box(
      x + 0.474 * Math.cos(a),
      y + 0.474 * Math.sin(a),
      0.089,
      0.564,
      0.186,
      0.019,
      turn > 0 ? brown : sage,
      'steel',
      0,
      0,
      a + 0.269 * turn,
    )
  }
  add(rim, x, y, 0.098, 0.218, 0.043, 0.218, iron, 'steel', 0, half)
  add(hex, x, y, 0.128, 0.112, 0.024, 0.112, ochre, 'steel', 0, half)
  for (let i = -5; i <= 5; i++) {
    const v = i * 0.136
    box(x, y + v, 0.146, 2 * Math.sqrt(0.815 ** 2 - v * v), 0.032, 0.02, iron, 'steel')
  }
  for (const s of sides) box(x + s * 0.294, y, 0.163, 0.023, 1.54, 0.024, zinc, 'steel')
}

function condenser(k, { x, y, z, d, h, w }) {
  const { box, local, label } = k
  for (const s of sides)
    label(
      x + s * (w / 2 + 0.034),
      y + h * 0.235,
      z + s * d * 0.24,
      0.792,
      0.201,
      '440 V',
      ink,
      s * half,
    )
  for (const s of sides)
    k.relief(x, y, z + (d * s) / 2, s > 0 ? 0 : Math.PI, 0.284, () => {
      box(0, h / 2, 0.016, 2.164, h - 0.384, 0.046, x > 0 ? sage : brown, 'steel')
      for (const t of sides) {
        box(t * 0.979, h / 2, 0.031, 0.095, h - 0.275, 0.062, ink, 'steel')
        for (let j = 0; j < 3; j++)
          box(
            t * 0.979,
            0.437 + j * 0.243,
            0.064,
            0.084,
            0.131,
            0.037,
            ochre,
            'steel',
            0,
            0,
            0.26 * t,
          )
      }
      if (x * s > 0) intake(k, 0, 1.283, s)
      else {
        for (let j = 0; j < 3; j++) duct(k, 0, 0.643 + j * 0.517, 0.061, 1.835)
        box(0, 2.049, 0.063, 1.826, 0.216, 0.058, ink, 'steel')
        label(0, 2.051, 0.096, 1.547, 0.17, 'COMPRESSION', cream)
      }
    })
}

export function yard(k, map) {
  for (const b of map.structures)
    if (b.detail === 'machine' && b.y === 0 && Math.abs(b.x) > 14) condenser(k, b)
  // Pump lab. The rack is west of the south opening. The adjacent gate
  // and both landings keep their original available width.
  manifold(k)
  lintel(k, 10.665, 15.49, 0, 2.21, 2.62)
  lintel(k, 8.39, 6.8, Math.PI, 1.7, 2.62)
  lintel(k, 11.2, 6.8, Math.PI, 2.24, 2.38, false)
  lintel(k, 7.1, 10.065, -half, 1.97, 2.35, false)
  lintel(k, 7.1, 13.565, -half, 2.05, 2.39, false)
  chase(k, 10, 15.49, 0, 5.704, true)
  chase(k, 10, 6.8, Math.PI, 5.704, true)
  chase(k, 7.1, 11.145, -half, 8.394, true)
  k.local(7.1, 0, 8.023, -half, () => duct(k, 0, 2.765, 0.033, 1.338))
  // Generator. Leave the two ladder approaches and grippable rails bare.
  switchgear(k)
  lintel(k, -10.12, -6.88, 0, 2.58, 2.57)
  lintel(k, -11.485, -14.46, Math.PI, 1.93, 2.52, true, true)
  lintel(k, -8.81, -14.46, Math.PI, 2.1, 2.31, false, true)
  lintel(k, -7.05, -10.715, half, 2.45, 2.58)
  lintel(k, -13.15, -11.47, -half, 2.22, 2.35, false)
  chase(k, -10.1, -6.88, 0, 6.004)
  chase(k, -7.05, -10.67, half, 7.235)
  chase(k, -11.899, -14.46, Math.PI, 2.308)
  chase(k, -8.433, -14.46, Math.PI, 2.546)
  k.local(-8.81, 0, -14.461, Math.PI, () => duct(k, 0, 0.574, 0.031, 1.846))
}
