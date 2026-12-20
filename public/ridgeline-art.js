import { rangerPrints } from './ridgeline-prints.js'
import { printAtlas } from './land-prints.js'
import { bridgeLevel, peaks, span } from './ridgeline-routes.js'

const half = Math.PI / 2,
  sides = [-1, 1]
const pine = 0x265249,
  bark = 0x563220,
  pale = 0xe8d3a4,
  dark = 0x28322f,
  brass = 0xedaa36,
  zinc = 0xb4b9ae,
  red = 0xb53e27

// The lower ropes follow the deck. The upper pair runs from one timber
// crown to the next, with a separate vertical hanger at every other joint.
function cables({ box, pipe }) {
  const { west, east, z, count, depth } = span
  const cable = (t) => 11.79 - 4 * t * (1 - t) * 3.79
  const u = (t) => west + (east - west) * t
  const line = (t, h, s) => [u(t), h, z + s * (depth / 2 + 0.025)]
  for (const s of sides) {
    for (let i = 0; i < count; i++) {
      const t = i / count,
        r = (i + 1) / count
      pipe(line(t, cable(t), s), line(r, cable(r), s), 0.054, dark)
      for (const h of [-0.256, 0.68])
        pipe(
          line(t, bridgeLevel(t) + h, s),
          line(r, bridgeLevel(r) + h, s),
          h > 0 ? 0.033 : 0.061,
          h > 0 ? 0xa06738 : dark,
        )
      if (i % 2 === 0) {
        const a = bridgeLevel(t) - 0.25,
          b = cable(t)
        pipe(line(t, a, s), line(t, b, s), 0.029, dark, 'steel')
        for (const y of [a + 0.2, b - 0.07])
          pipe(line(t, y - 0.09, s), line(t, y + 0.09, s), 0.057, brass)
      }
      if (i % 6 === 0) {
        const start = cable(t) - 0.18
        for (let j = 0; j < 4; j++)
          box(
            u(t) + 0.069 * j + 0.045,
            start,
            0.001 + z + s * 1.11,
            0.075,
            0.36 - j * 0.084,
            0.028,
            i % 12 ? red : brass,
          )
      }
    }
    for (const [t, x, direction] of [
      [0, west - 0.31, -1],
      [1, east + 0.43, 1],
    ]) {
      const v = z + s * 1.254
      pipe([x, 11.8, v], line(t, 11.79, s), 0.055, dark)
      for (const y of [8.61, 9.97, 11.46]) {
        box(x, y, v, 0.387, 0.15, 0.36, dark, 'steel')
        box(x + direction * 0.197, y, v, 0.026, 0.076, 0.063, zinc)
      }
      pipe([x, 8.44, v], [x, 11.64, v], 0.034, zinc)
      box(x, 11.97, v, 0.44, 0.083, 0.41, pale, 'oak')
    }
  }
  for (const x of [14.81, 16.44]) {
    pipe([x, 5.32, 5.44], [x, 8.17, -0.26], 0.079, bark, 'oak')
    for (let i = 0; i < 4; i++) {
      const z = 5.28 - 1.77 * i
      pipe([x, 5.64 + (5.28 - z) * 0.504, z], [x, 6.42 + (5.28 - z) * 0.504, z], 0.046, bark, 'oak')
    }
    pipe([x, 6.46, 5.28], [x, 9.14, -0.03], 0.039, bark, 'oak')
  }
}

function lights({ box, pipe }, x, y, z) {
  pipe([x, y - 0.21, z], [x, y, z], 0.028, dark)
  box(x, y - 0.16, z, 0.38, 0.049, 0.38, dark)
  box(x, y - 0.253, z, 0.251, 0.139, 0.251, 0xffdb8a)
  for (const i of sides) box(x + i * 0.093, y - 0.24, z, 0.014, 0.17, 0.279, bark)
  box(x, y - 0.337, z, 0.279, 0.024, 0.273, brass)
}

function cabin(k, s, display) {
  const { box, pipe, local } = k
  const { loft } = peaks,
    tint = s > 0 ? red : pine
  const token = s > 0 ? 'rescue' : 'ranger'
  trailhead(k, s, tint)
  // Weathered painted fascia and the folded metal caps over each course.
  for (const [x, z, w, d, y] of [
    [-2.42, 18.55, 9.59, 6.69, loft],
    [-2.68, 18.46, 6.12, 3.62, 6.68],
  ]) {
    for (const end of sides) {
      box(x, y - 0.151, z + d * 0.5 * end, w + 0.19, 0.173, 0.17, tint, 'steel')
      box(x, y - 0.032, z + d * 0.5 * end, w + 0.26, 0.058, 0.23, pale, 'steel')
      box(x + w * 0.5 * end, y - 0.151, z, 0.17, 0.173, d, tint, 'steel')
      box(x + w * 0.5 * end, y - 0.032, z, 0.23, 0.058, d, pale, 'steel')
      for (const v of sides) {
        box(
          x + (w * 0.5 - 0.11) * end,
          y - 1.79,
          z + (d * 0.5 - 0.093) * v,
          0.231,
          3.04,
          0.212,
          tint,
          'oak',
        )
        for (const h of [0.51, 2.71])
          box(
            x + (w * 0.5 - 0.11) * end,
            y - h,
            z + (d * 0.5 - 0.093) * v,
            0.252,
            0.14,
            0.252,
            dark,
            'steel',
          )
      }
    }
  }
  // Distinct rescue and ranger stations share the same shooting angles.
  for (const x of [-6.78, -1.81]) {
    box(x, 1.39, 21.922, 0.667, 2.68, 0.102, tint, 'oak')
    for (let i = 0; i < 7; i++) box(x, 0.38 + 0.33 * i, 21.981, 0.594, 0.033, 0.056, bark, 'oak')
  }
  for (const x of [-5.27, -2.64]) box(x, 4.62, 20.305, 0.14, 2.39, 0.076, pale, 'oak')
  box(-3.94, 4.998, 20.309, 2.56, 0.09, 0.083, pale, 'oak')
  for (const [x, z, y, w, a] of [
    [-4.64, 21.94, 1.11, 2.64, 0],
    [-1.08, 15.16, 1.02, 3.02, Math.PI],
    [-1.38, 16.54, 4.42, 2.69, Math.PI],
  ]) {
    local(x, y, z, a, () => {
      box(0, -0.034, 0, w, 0.09, 0.21, pale, 'oak')
      for (const t of sides) box(t * w * 0.5, 0.72, 0, 0.11, 1.55, 0.123, tint, 'oak')
    })
  }
  box(-4.58, 0.66, 21.948, 2.32, 0.86, 0.086, dark)
  display(token, -4.58, 0.66, 22.002, 2.16, 0.76)
  for (const v of [1.99, -6.78]) {
    const h = 3.068
    box(v, h, 21.957, 0.64, 0.214, 0.124, dark)
    box(v, h - 0.034, 22.034, 0.538, 0.105, 0.069, 0xffdc8e)
  }
  // Horizontal stringers tie each run into its landing.
  for (const x of [-9.054, -7.49]) {
    pipe([x, 0.126, 21.48], [x, 3.119, 17.18], 0.083, bark, 'oak')
  }
  for (let j = 0; j < 5; j++) {
    const h = 0.16 + 0.77 * j
    pipe([-9.076, h, 21.68 - j * 1.14], [-9.076, h + 0.71, 21.68 - j * 1.14], 0.056, bark, 'oak')
  }
  pipe([-9.076, 0.87, 21.68], [-9.076, 3.96, 17.12], 0.062, tint, 'oak')
  // Plaster, brick courses and casting trim are deliberately shallow.
  for (const [y, h] of [
    [0, 3.1],
    [loft, 3.05],
    [6.68, 1.32],
  ]) {
    const d = y === 0 ? 1.35 : y === loft ? 1.15 : 0.89
    const w = y > loft ? 0.8 : 1.1
    for (let j = 0; j < h / 0.235; j++) {
      const v = y + 0.035 + j * 0.23
      box(-1.63, v, 18.45, w + 0.028, 0.019, d + 0.026, 0x947857, 'grain')
      for (const u of sides) {
        box(
          -1.63 + (j % 2 ? 0.154 : -0.151),
          v + 0.112,
          18.45 + d * 0.5 * u,
          0.018,
          0.21,
          0.033,
          0x957b5e,
        )
      }
    }
  }
  box(-1.63, 8.039, 18.45, 0.948, 0.085, 1.026, dark, 'steel')
  for (const x of [-1.87, -1.39]) {
    pipe([x, 8.053, 18.45], [x, 8.375, 18.45], 0.177, red, 'steel')
    pipe([x, 8.346, 18.45], [x, 8.416, 18.45], 0.197, dark)
  }
  // A topo map over the counter, and an enamel forestry or rescue badge
  // in the entry. The printed trail plan comes from the actual game survey.
  box(-3.78, 1.08, 18.48, 1.85, 0.043, 0.936, bark, 'oak')
  display('survey', -3.78, 1.106, 18.48, 1.79, 0.886, 0, -half)
  box(-1.63, 1.87, 19.159, 0.963, 0.51, 0.045, dark)
  display(token, -1.63, 1.87, 19.186, 0.918, 0.456)
  box(-6.945, 1.7, 20.672, 0.074, 0.891, 1.759, dark, 'oak')
  display('survey', -6.903, 1.7, 20.672, 1.665, 0.82, half)
  box(-2.449, 1.276, 18.63, 0.419, 0.432, 0.473, tint, 'steel')
  box(-2.449, 1.469, 18.63, 0.447, 0.063, 0.506, pale)
  for (let i = 0; i < 3; i++) {
    box(-2.58 + 0.137 * i, 1.34, 18.879, 0.077, 0.107, 0.025, pale)
    box(-3.76, 0.245 + i * 0.266, 19.005, 1.875, 0.053, 0.031, bark)
  }
  box(-3.74, loft + 0.606, 19.58, 1.964, 0.128, 0.84, tint, 'steel')
  box(-4.41, loft + 0.708, 19.58, 0.424, 0.092, 0.731, pale, 'oak')
  for (let i = 0; i < 4; i++)
    box(-3.45 + i * 0.14, loft + 0.675, 19.58, 0.049, 0.012, 0.812, i % 2 ? pale : brass)
  // Woven floor runner, recessed below the collision tolerance of the sill.
  for (const [x, y, z, w, d] of [
    [-0.13, 0.05, 20.56, 1.86, 2.38],
    [-4.03, loft + 0.014, 18.186, 1.67, 1.6],
  ]) {
    box(x, y, z, w, 0.01, d, tint, 'oak')
    for (const t of sides) {
      box(x + t * w * 0.43, y + 0.008, z, 0.055, 0.012, d, pale)
      for (let j = 0; j < 4; j++)
        box(x, y + 0.008, z + t * (d * 0.46 - 0.09 * j), w, 0.013, 0.037, j % 2 ? brass : pale)
    }
  }
  for (const x of [-5.71, 0.09]) lights(k, x, 3.07, 19.77)
  lights(k, -3.63, 6.34, 18.56)
}

function trailhead({ box, label, pipe, local }, s, tint) {
  // In world space the tower is always west of the bridge. Reverse the
  // arrows for someone arriving from the opposite trailhead.
  for (const [dest, dir, h] of [
    ['LOOKOUT', -s, 2.286],
    ['BRIDGE', s, 1.849],
  ]) {
    box(-2.364, h, 22.048, 1.62, 0.394, 0.126, dark, 'oak')
    box(-2.364, h, 22.118, 1.582, 0.347, 0.023, tint, 'oak')
    label(-2.364 - 0.141 * dir, h, 22.134, 1.114, 0.248, dest, pale)
    for (const end of sides)
      box(
        -2.364 + 0.567 * dir,
        h + 0.058 * end,
        22.14,
        0.051,
        0.2,
        0.015,
        pale,
        'grain',
        0,
        0,
        0.762 * end * dir,
      )
  }
  // A deeply shadowed entrance reads from a distance. Use a bright
  // casing and a slatted duckboard at the threshold.
  for (const a of sides) {
    box(-0.18 + a * 1.131, 1.323, 21.955, 0.094, 2.644, 0.114, pale, 'oak')
    box(-0.18 + a * 1.138, 0.255, 22.015, 0.127, 0.511, 0.049, dark, 'steel')
  }
  box(-0.18, 2.713, 21.972, 2.371, 0.141, 0.157, pale, 'oak')
  box(-0.18, 2.789, 22.016, 2.613, 0.09, 0.284, tint, 'steel')
  for (let i = 0; i < 4; i++)
    box(-0.18, 0.012, 22.001 + 0.206 * i, 1.969, 0.024, 0.194, i % 2 ? bark : 0x945831, 'oak')
  for (const a of sides) box(-0.18 + a * 0.842, 0.026, 22.315, 0.045, 0.008, 0.81, brass)

  // The two duty rooms have different gear on the chimney breast.
  // It stays against the solid brick, out of the open rifle window.
  local(-1.63, 4.772, 19.073, 0, () => {
    if (s === 1) {
      for (const a of sides) {
        const z = 0.079 + 0.03 * a
        pipe([-0.354 * a, -1.117, z], [0.354 * a, 1.117, z], 0.047, pale, 'oak')
        box(0.303 * a, 0.961, z, 0.133, 0.519, 0.073, red, 'steel', 0, 0, -0.315 * a)
        box(-0.293 * a, -0.915, z, 0.132, 0.432, 0.073, red, 'steel', 0, 0, -0.315 * a)
        box(-0.109 * a, -0.362, z, 0.165, 0.216, 0.107, dark, 'steel', 0, 0, -0.315 * a)
      }
    } else {
      box(0, 0, 0.023, 0.111, 1.634, 0.082, bark, 'oak', 0, 0, -0.344)
      box(0.235, 0.66, 0.031, 0.644, 0.218, 0.103, zinc, 'steel', 0, 0, -0.215)
      box(0.508, 0.602, 0.045, 0.135, 0.322, 0.142, red, 'steel', 0, 0, -0.215)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 12; i++) {
          const curve = (t) => [
            -0.188 + 0.264 * Math.sin(t),
            -0.222 + 0.457 * Math.cos(t),
            0.119 + 0.034 * j,
          ]
          pipe(curve((i * Math.PI) / 6), curve(((i + 1) * Math.PI) / 6), 0.028, brass)
        }
    }
  })
  for (const v of [-6.633, 1.742])
    for (let i = 0; i < 5; i++)
      box(v, 3.393, 20.93 + 0.174 * i, 0.868, 0.014, 0.059, i % 2 ? pale : tint, 'oak')
}

function lookout(k, display) {
  const { pipe, box, label } = k
  const { watch, crown } = peaks
  // Cross bracing on the steep, outboard faces leaves both walking
  // approaches through the four legs completely clear.
  for (const s of sides) {
    const x = s > 0 ? -12.25 : -19.73
    for (const q of sides) {
      const z = q > 0 ? 2.85 : -5.29
      box(x, watch - 0.48, z, 0.51, 0.49, 0.49, dark, 'steel')
      pipe([x, watch - 2.31, z], [x, watch - 0.43, z - 1.83 * q], 0.138, bark, 'oak')
      pipe([x, watch - 2.31, z], [x - 1.54 * s, watch - 0.43, z], 0.138, bark, 'oak')
    }
    box(x, watch - 0.389, -1.23, 0.238, 0.293, 8.97, bark, 'oak')
    const z = s > 0 ? 2.85 : -5.29
    box(-15.99, watch - 0.389, z, 8.31, 0.293, 0.234, bark, 'oak')
    for (const end of sides) box(-15.99 + end * 3.01, watch - 0.418, z, 0.298, 0.387, 0.325, brass)
  }
  for (const x of [-18.374, -16.929]) pipe([x, 8.359, -3.78], [x, 11.768, 1.07], 0.075, bark, 'oak')
  for (const s of sides) {
    box(-15.99, crown - 0.173, -1.65 + s * 3.103, 6.34, 0.19, 0.19, dark, 'steel')
    box(-15.99, crown - 0.058, -1.65 + s * 3.103, 6.45, 0.096, 0.28, pale, 'steel')
    box(-15.995 + s * 3.056, crown - 0.173, -1.65, 0.19, 0.19, 6.21, dark, 'steel')
    box(-15.995 + s * 3.056, crown - 0.058, -1.65, 0.28, 0.096, 6.21, pale, 'steel')
    for (const t of sides)
      box(-15.995 + s * 2.967, watch + 1.61, -1.65 + t * 3.01, 0.219, 3.24, 0.21, brass, 'oak')
  }
  // Compass table and radio with a tuning dial and short whip.
  display('survey', -15.021, watch + 0.899, -3.846, 1.396, 0.772, 0, -half)
  box(-13.988, watch + 1.06, -3.91, 0.43, 0.336, 0.455, dark, 'steel')
  box(-13.988, watch + 1.109, -3.666, 0.329, 0.104, 0.023, 0x93cbb6)
  for (const x of [-14.103, -13.993, -13.889])
    pipe([x, watch + 0.961, -3.704], [x, watch + 0.961, -3.632], 0.041, brass)
  pipe([-14.139, watch + 1.22, -4.05], [-14.205, watch + 1.87, -4.08], 0.015, dark)
  // Sheet facing the valley from the south balcony.
  box(-14.701, watch + 0.464, 1.516, 1.527, 0.801, 0.064, dark, 'oak')
  display('gauge', -14.701, watch + 0.464, 1.557, 1.451, 0.721)
  box(-14.176, watch + 1.01, 1.516, 2.29, 0.122, 0.138, pale, 'oak')
  lights(k, -15.851, crown - 0.264, -0.18)
  // Airport-style wind direction marker, a radio repeater and summit flag.
  const x = -18.11,
    z = -0.19
  pipe([x, crown + 1.08, z], [x, crown + 5.49, z], 0.052, dark, 'steel')
  for (const y of [1.33, 2.23, 2.92, 3.53, 4.24, 5.35]) {
    pipe([x, crown + y, z], [x, crown + y + 0.118, z], 0.083, pale, 'steel')
    if (y > 3.7) continue
    pipe([x - 0.77, crown + y, z], [x + 0.77, crown + y, z], 0.036, zinc)
    for (const s of sides)
      pipe([x + 0.721 * s, crown + y - 0.18, z], [x + 0.721 * s, crown + y + 0.247, z], 0.019, dark)
  }
  for (let i = 0; i < 8; i++) {
    const dx = i * 0.208
    box(
      x + 0.138 + dx,
      crown + 4.839 - 0.04 * Math.sin(i * 0.8),
      z + 0.073 * Math.sin(i * 0.99),
      0.228,
      0.836 - 0.027 * i,
      0.064,
      i === 3 || i === 4 ? pale : red,
    )
  }
  label(-14.651, crown + 0.45, -1.226, 0.94, 0.319, 'NORTH', pale, -half)
}

export function ridgeDetails(k) {
  const atlas = printAtlas(k, rangerPrints)
  cables(k)
  for (const s of sides) k.local(0, 0, 0, s === 1 ? 0 : Math.PI, () => cabin(k, s, atlas.display))
  lookout(k, atlas.display)
  atlas.finish()
}
