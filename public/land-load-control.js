// The office is assembled from the collision pieces. Place the windows,
// coamings and the equipment on their actual edges so cover reads both ways.
const half = Math.PI / 2
const ink = 0x172b35,
  steel = 0x425861,
  enamel = 0xf0ebd3,
  signal = 0xe75220,
  yellow = 0xffbd37,
  zinc = 0xaebfc2
const sides = [-1, 1]

function placard(k, width, height) {
  k.box(0, 0, 0, width, height, 0.036, ink, 'steel')
  k.label(0, 0, 0.021, width * 0.78, height * 0.81, 'LOAD CONTROL', enamel)
  for (const s of sides) k.box(s * width * 0.462, 0, 0.022, 0.053, height * 0.76, 0.013, yellow)
}

function ceiling(k, b, lamp) {
  const { x, y, z, w, d, h } = b
  const { box, local, pipe } = k
  box(x, y + h * 0.5, z, w, h, d, signal, 'steel')
  // Roof follows the old running line from the stack ladder to the jib.
  box(x, y + h, z, 2.16, 0.014, d - 0.27, steel, 'steel')
  for (const s of sides) {
    box(x + 0.96 * s, y + h + 0.01, z, 0.055, 0.011, d - 0.29, enamel)
    box(x + 0.97 * s, y - 0.055, z, 0.143, 0.106, d - 0.4, steel, 'steel')
    pipe(
      [x + 0.78 * s, y - 0.063, -4.84],
      [x + 0.78 * s, y - 0.063, 3.28],
      0.039,
      s > 0 ? signal : zinc,
      'steel',
    )
  }
  for (let j = 0; j < 7; j++) {
    box(x, y + h + 0.013, -4.34 + j * 1.19, 2.16, 0.013, 0.049, ink)
    box(x, y - 0.064, -4.34 + j * 1.19, 1.95, 0.081, 0.055, zinc)
  }
  for (const t of [-3.63, -0.71, 2.19]) {
    box(x, y - 0.073, t, 1.4, 0.134, 0.207, ink, 'steel')
    box(x, y - 0.139, t, 1.22, 0.023, 0.134, lamp, 'far')
  }

  // Raised nonslip inserts sit just above the folded container skin.
  box(x, 2.621, -0.74, 2.16, 0.018, 8.16, steel, 'steel')
  for (const s of sides) box(x + s * 0.68, 2.634, -0.73, 0.054, 0.012, 8.12, yellow)
  for (let i = 0; i < 13; i++) box(x, 2.633, -4.61 + i * 0.612, 2.04, 0.015, 0.026, ink)
  for (const t of [-3.61, 2.31]) {
    local(t < 0 ? x + 0.65 : x, 2.644, t, t < 0 ? half : 0, () => {
      for (const s of sides) box(0.163 * s, 0, 0, 0.414, 0.009, 0.081, enamel, 'grain', s * 0.62)
    })
  }
}

function manifest(k, display) {
  const { box, pipe, label } = k
  box(0, 0.99, 0.012, 1.385, 1.83, 0.043, ink, 'steel')
  box(0, 1.345, 0.037, 1.22, 0.68, 0.034, zinc)
  display('manifest', 0, 1.345, 0.057, 1.17, 0.619)
  box(-0.339, 0.769, 0.058, 0.49, 0.238, 0.024, yellow)
  label(-0.339, 0.769, 0.072, 0.414, 0.189, '440 V', ink)
  for (let i = 0; i < 3; i++) {
    const x = 0.163 + i * 0.182
    pipe([x, 0.766, 0.045], [x, 0.766, 0.086], 0.058, zinc)
    pipe([x, 0.766, 0.086], [x, 0.766, 0.121], 0.045, [signal, enamel, yellow][i])
  }
  for (let i = 0; i < 4; i++) box(0, 0.22 + i * 0.093, 0.043, 1.15, 0.035, 0.042, steel)
  for (const i of [-0.52, -0.43, 0.43, 0.52]) pipe([i, 2.1, -0.12], [i, 2.4, -0.12], 0.032, steel)
}

function landingShield(k, b, display) {
  const { box, local } = k
  const { x, y, z, w, h, d } = b
  box(x, y + h / 2, z, w, h, d, signal, 'steel')
  // Catch the sign on the two lifting lugs on the end stacks.
  for (const s of sides) {
    box(x + 1.344 * s, y + 0.027, z + 0.556, 0.103, 0.128, 1.121, steel, 'steel')
    box(x + 1.344 * s, y + 0.09, z - 0.126, 0.183, 0.161, 0.083, zinc, 'steel')
  }
  local(x, y, z - d / 2, Math.PI, () => {
    for (const s of sides) box(s * (w / 2 - 0.094), h / 2, 0.013, 0.093, h, 0.035, enamel)
    local(0, 0.813, 0.024, 0, () => placard(k, 2.622, 0.546))
    for (let i = 0; i < 4; i++) box(0, 1.33 + i * 0.134, 0.031, 2.38, 0.088, 0.069, ink, 'steel')
    for (let i = 0; i < 9; i++)
      box(-1.067 + i * 0.271, 0.238, 0.016, 0.14, 0.324, 0.021, ink, 'grain', 0, 0, 0.45)
  })
  local(x, y, z + d / 2, 0, () => {
    for (const s of sides) box(s * 1.389, h / 2, 0.046, 0.127, h, 0.094, ink, 'steel')
    display('caution', 0, 1.236, 0.016, 1.38, 0.69)
    for (let i = 0; i < 2; i++) box(0, 0.49 + i * 0.218, 0.027, w - 0.34, 0.081, 0.091, steel)
  })
}

// Two tension gauges on the winch hydraulics. Keep the fittings flush
// so there is space to turn left into the exterior crossing.
function hydraulics(k, wheel) {
  const { box, pipe, add } = k
  box(0, 1.39, 0.012, 1.66, 1.42, 0.029, steel, 'steel')
  box(0, 1.419, 0.03, 1.56, 1.286, 0.024, ink, 'steel')
  for (const s of sides) {
    const x = s * 0.451
    pipe([x, 0.015, 0.065], [x, 1.666, 0.065], 0.047, s < 0 ? zinc : yellow, 'steel')
    for (const y of [0.146, 0.562, 1.132, 1.39])
      box(x, y, 0.062, 0.148, 0.068, 0.114, steel, 'steel')
    pipe([x, 1.743, 0.025], [x, 1.743, 0.098], 0.218, zinc, 'steel')
    pipe([x, 1.743, 0.098], [x, 1.743, 0.107], 0.184, enamel)
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.593
      box(
        x + 0.137 * Math.sin(a),
        1.743 + 0.137 * Math.cos(a),
        0.11,
        0.014,
        0.043,
        0.007,
        ink,
        'grain',
        0,
        0,
        -a,
      )
    }
    box(x + s * 0.035, 1.797, 0.116, 0.02, 0.149, 0.006, signal, 'grain', 0, 0, -s * 0.58)
    pipe([x, 1.743, 0.112], [x, 1.743, 0.122], 0.024, ink)
    box(s * 0.699, 0.891, 0.057, 0.063, 0.15, 0.045, yellow)
  }
  pipe([-0.45, 1.13, 0.066], [0.45, 1.13, 0.066], 0.051, zinc, 'steel')
  add(wheel, 0, 1.13, 0.132, 0.97, 0.97, 0.71, signal, 'steel')
  for (const a of [0, 1.047, -1.047])
    box(0, 1.13, 0.134, 0.416, 0.032, 0.033, signal, 'steel', 0, 0, a)
  pipe([0, 1.13, 0.061], [0, 1.13, 0.159], 0.063, yellow, 'steel')
}

export function controlArt(k, b, display, lamp, wheel) {
  const { box, local } = k
  const { x, y, z, w, h, d, detail } = b
  if (detail === 'roof') return ceiling(k, b, lamp)
  if (detail === 'guard') return landingShield(k, b, display)
  if (detail === 'cabinet') {
    box(x, y + h / 2, z, w, h, d, zinc, 'steel')
    local(x - w / 2, y, z, -half, () => manifest(k, display))
    return
  }
  if (detail === 'breaker') {
    box(x, y + h / 2, z, w, h, d, signal, 'steel')
    local(x, y, z - d / 2, Math.PI, () => {
      box(0, 1.32, 0.017, 0.474, 0.962, 0.043, ink)
      for (let i = 0; i < 5; i++) box(0, 0.94 + i * 0.188, 0.045, 0.366, 0.108, 0.034, zinc)
      for (const t of [0.23, 0.38]) box(0, t, 0.014, 0.58, 0.066, 0.036, enamel)
    })
    return
  }
  if (detail === 'lintel') {
    box(x, y + h / 2, z, w, h, d, signal, 'steel')
    if (w > d) local(x, y + h / 2, z + d / 2 + 0.018, 0, () => placard(k, 2.21, 0.3))
    else local(x + w / 2 + 0.018, y + h / 2, z, half, () => placard(k, 2.03, 0.3))
    return
  }
  if (detail === 'sill' || detail === 'beam') {
    const sill = detail === 'sill'
    box(x, y + h / 2, z, w, h, d, sill ? signal : enamel, 'steel')
    box(x, y + (sill ? h - 0.054 : 0.054), z, w + 0.073, 0.108, d, ink, 'steel')
    if (sill) {
      box(x, y + 0.115, z, w + 0.033, 0.099, d, enamel)
      if (x < 4 && z > 0)
        local(x - w / 2 - 0.018, y + 0.491, z, -half, () => placard(k, 2.95, 0.468))
    }
    return
  }
  box(x, y + h / 2, z, w, h, d, enamel, 'steel')
  if (detail !== 'hydraulics') {
    for (const s of sides)
      box(x, y + h / 2, z + s * (d / 2 - 0.046), w + 0.046, h, 0.091, steel, 'steel')
    if (detail === 'vents')
      local(x + w / 2, y, z, half, () => {
        // Rear of the switch cabinet. The two banks of louvres and
        // access covers can be recognised from the starboard lane.
        box(0, 1.18, 0.014, d - 0.46, 1.97, 0.061, steel, 'steel')
        for (const s of sides) {
          box(0.519 * s, 1.18, 0.06, 1.013, 1.91, 0.039, zinc, 'steel')
          for (let i = 0; i < 7; i++)
            box(0.519 * s, 1.266 + i * 0.099, 0.094, 0.83, 0.065, 0.061, ink, 'steel', 0, -0.38)
          box(0.137 * s, 0.815, 0.103, 0.064, 0.314, 0.084, ink, 'steel')
        }
        box(-0.618, 0.641, 0.087, 0.624, 0.313, 0.022, yellow)
        k.label(-0.618, 0.641, 0.101, 0.539, 0.215, '440 V', ink)
      })
  } else {
    for (const s of sides)
      box(x + s * (w / 2 - 0.098), y + h / 2, z, 0.174, h, d + 0.028, signal, 'steel')
    local(x, y, z + d / 2, 0, () => hydraulics(k, wheel))
  }
}

// Fixed ladders have a painted backing behind the rungs. Suspended
// ladders mount each chevron on a narrow plate between the uprights.
export function accessMarks(k, map) {
  const { box, local } = k
  for (const { x, z, dx, dz, bottom, top } of map.ladders) {
    const height = top - bottom
    const fixed = map.boxes.some(
      (b) =>
        b.y <= bottom &&
        b.y + b.h >= bottom + 0.6 &&
        Math.abs(b.x - x) <= b.w / 2 + 0.001 &&
        Math.abs(b.z - z) <= b.d / 2 + 0.001,
    )
    local(x, bottom, z, Math.atan2(-dx, -dz), () => {
      const rungs = Math.ceil(height / 0.34)
      const gap = height / rungs
      if (fixed) {
        box(0, height / 2, 0.026, 0.931, height - 0.074, 0.056, ink, 'steel')
        for (const s of sides)
          for (const i of [1, 2])
            box(
              0.119 * s,
              (i + 0.1) * gap,
              0.064,
              0.294,
              0.072,
              0.016,
              yellow,
              'grain',
              0,
              0,
              -s * 0.49,
            )
      } else {
        for (let i = 1; i < rungs - 1; i += 6) {
          const y = (i + 0.1) * gap
          box(0, y, -0.004, 0.794, 0.221, 0.028, ink, 'steel')
          for (const s of sides) box(0.378 * s, y, 0.032, 0.047, 0.21, 0.119, ink, 'steel')
        }
      }
      for (const s of sides) {
        box(0.405 * s, height / 2, 0.137, 0.055, height - 0.089, 0.018, yellow)
        for (const t of [0.51, 0.79])
          box(0.144 * s, 0.028, t, 0.377, 0.011, 0.09, enamel, 'grain', -s * 0.596)
      }
    })
  }
}
