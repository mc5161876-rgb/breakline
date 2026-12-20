import * as T from './three.js'
import { houseLevel, houseName, orchidLevel, ringLevel } from './canopy-houses.js'
import { coverRail } from './land-cover.js'
import { coverHeight } from './structures.js'
import { lotusPrint, pitcherPrint } from './land-canopy-prints.js'
import { seedlings, specimen } from './land-canopy-specimens.js'

const half = Math.PI / 2
const sides = [-1, 1]
const brass = 0xeeaf43
const pine = 0x154338
const ivory = 0xffefbf
const bog = 0x1e3633
const tile = 0xb8e0b8
const copper = 0xc77834
const frost = new T.Color(3.31, 2.94, 1.87)
const handwheel = new T.RingGeometry(0.79, 1, 18)
const dial = new T.CircleGeometry(1, 16)
const diamond = new T.OctahedronGeometry(1)

function print(k, x, y, z, turn, width, draw) {
  k.local(x, y, z, turn, () => {
    k.box(0, 0, 0, width + 0.143, width + 0.143, 0.062, brass, 'steel')
    k.box(0, 0, 0.027, width + 0.1, width + 0.1, 0.056, pine, 'oak')
    k.poster(0, 0, 0.061, width, width, draw)
  })
}

// Raised shoulders and paired ceramic inlays pick out the two openings
// into the house. Keep the full silhouette of each doorway unobstructed.
function portal({ box, local, label }, x, z, yaw, width, caption, field) {
  local(x, houseLevel, z, yaw, () => {
    for (const s of sides) {
      const u = (width * 0.5 + 0.069) * s
      box(u, 1.21, 0, 0.128, 2.42, 0.31, pine, 'steel')
      box(u, 1.21, 0, 0.037, 2.42, 0.33, brass, 'steel')
      for (const y of [0.178, 2.32]) box(u, y, 0, 0.158, 0.151, 0.354, brass, 'steel')
    }
    box(0, 2.598, 0, width + 0.27, 0.352, 0.362, brass, 'steel')
    box(0, 2.598, 0.172, width + 0.203, 0.318, 0.054, field)
    label(0, 2.58, 0.208, width - 0.14, 0.381, caption, ivory)
    box(0, 2.477, -0.175, width - 0.17, 0.082, 0.097, frost, 'far')
  })
}

function windows({ box, local }, x, z, yaw, w, h) {
  local(x, houseLevel + 0.95, z, yaw, () => {
    for (const s of sides) {
      box(s * (w + 0.095) * 0.5, h * 0.5, 0, 0.088, h, 0.294, brass, 'steel')
      box(0, s === 1 ? h + 0.05 : -0.05, 0, w + 0.31, 0.099, 0.331, brass, 'steel')
    }
    box(0, -0.118, 0, w + 0.16, 0.063, 0.284, pine)
  })
}

// The propagation counter doubles as the high cover between the doors.
// Folded cards, seedling trays and pruning shears lie flat on the worktop.
function potting(k, draw, field) {
  const { add, box, pipe, local } = k
  const y = houseLevel + coverHeight
  coverRail(k, { x: 13.63, y: houseLevel, z: 7.67, w: 2.24, d: 0.86, h: coverHeight }, 'counter')
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const x = 12.91 + j * 0.713
      box(x, y - 0.868, 7.67 + s * 0.431, 0.666, 0.916, 0.048, field, 'steel')
      for (const h of [-0.638, -1.072]) {
        box(x, y + h, 7.67 + s * 0.456, 0.597, 0.372, 0.027, pine, 'steel')
        box(x, y + h + 0.087, 7.67 + s * 0.475, 0.241, 0.047, 0.053, brass, 'steel')
      }
    }
  }
  box(12.49, y - 0.703, 7.67, 0.055, 1.337, 0.797, field, 'steel')
  box(12.468, y - 0.035, 7.67, 0.057, 0.069, 0.875, brass, 'steel')
  box(12.466, y - 0.317, 7.67, 0.067, 0.089, 0.875, pine, 'steel')
  for (const s of sides) box(12.477, y - 0.821, 7.67 + s * 0.304, 0.033, 0.849, 0.027, brass)
  box(13.636, y + 0.005, 7.67, 2.195, 0.013, 0.796, 0xb79259, 'oak')
  box(13.442, y + 0.021, 7.667, 1.341, 0.021, 0.62, 0x397970)
  for (const s of sides) {
    box(13.758, y + 0.034, 7.653 + s * 0.027, 0.327, 0.023, 0.036, 0xe85419, 'grain', s * 0.3)
    box(13.523, y + 0.039, 7.653 - s * 0.023, 0.179, 0.016, 0.036, 0xe8f4ec, 'grain', -s * 0.16)
  }
  pipe([13.622, y + 0.033, 7.65], [13.622, y + 0.055, 7.65], 0.032, brass)
  for (let j = 0; j < 3; j++) {
    const x = 13.026 + 0.077 * j
    box(x, y + 0.044 + j * 0.007, 7.68, 0.199, 0.009, 0.256, ivory, 'grain', 0.22)
    box(x + 0.007, y + 0.05 + j * 0.007, 7.68, 0.114, 0.003, 0.131, 0x206849, 'grain', 0.22)
  }
  seedlings(k, houseLevel)
  // Recessed maintenance panel in the blind side wall above the trays.
  local(14.722, 7.916, 7.8, -half, () => {
    box(0, -0.139, 0, 3.47, 2.284, 0.049, tile, 'cast')
    for (let i = -3; i <= 3; i++) box(0.493 * i, 0, 0.027, 0.015, 1.94, 0.013, 0x6f9e84)
    for (let i = -2; i <= 2; i++) box(0, 0.347 * i, 0.027, 3.44, 0.016, 0.012, 0x6f9e84)
    for (const t of sides) {
      box(t * 1.71, -0.13, 0.041, 0.068, 2.301, 0.091, brass, 'steel')
      box(0, t * 1.116 - 0.13, 0.038, 3.49, 0.048, 0.077, brass, 'steel')
    }
    pipe([-1.45, 0.738, 0.09], [1.44, 0.738, 0.09], 0.049, copper, 'steel')
    for (const u of [-1.362, 0.683, 1.276]) {
      pipe([u, -1.366, 0.089], [u, 0.738, 0.089], 0.046, copper, 'steel')
      for (const h of [-0.813, 0.691]) box(u, h, 0.076, 0.122, 0.092, 0.176, pine, 'steel')
      pipe([u, 0.079, 0.101], [u, 0.079, 0.199], 0.036, bog, 'steel')
      add(handwheel, u, 0.079, 0.203, 0.117, 0.117, 1, 0xce2319)
      for (const t of sides)
        box(u, 0.079, 0.197, 0.183, 0.019, 0.023, 0xbb2410, 'grain', 0, 0, 0.78 * t)
      pipe([u, 0.426, 0.085], [u, 0.426, 0.147], 0.181, bog, 'steel')
      add(dial, u, 0.426, 0.148, 0.187, 0.187, 1, bog)
      add(dial, u, 0.426, 0.151, 0.161, 0.161, 1, ivory)
      add(handwheel, u, 0.426, 0.155, 0.134, 0.134, 1, brass)
      box(u, 0.426, 0.163, 0.15, 0.018, 0.023, bog, 'grain', 0, 0, u)
    }
    box(-0.312, 0.651, 0.202, 1.29, 0.114, 0.366, pine, 'steel')
    box(-0.312, 0.586, 0.241, 1.238, 0.034, 0.234, frost, 'far')
    for (const s of sides) box(-0.312 + 0.53 * s, 0.876, 0.228, 0.045, 0.479, 0.044, brass)
  })
  print(k, 14.719, 7.791, 10.326, -half, 1.335, draw)
}

// A brass seam and a frond stencil mark the jumping corner without
// suggesting a button prompt. The landing repeats the paired veins.
function leap({ local, box }, x, y, z) {
  local(x, y + 0.013, z, 0.62, () => {
    box(0, 0, 0, 0.059, 0.006, 0.851, ivory)
    for (const t of sides)
      for (let j = 0; j < 3; j++) {
        box(0.14 * t, 0, 0.132 - j * 0.178, 0.346, 0.006, 0.062, ivory, 'grain', 0.626 * t)
      }
  })
}

function landings(k, field) {
  const { box, pipe, label } = k
  leap(k, 5.696, ringLevel, 5.51)
  leap(k, 9.169, orchidLevel, 10.63)
  box(9.173, 4.686, 9.109, 2.34, 0.069, 0.288, brass, 'steel')
  box(9.171, 4.143, 8.963, 1.866, 0.501, 0.084, pine, 'steel')
  label(9.181, 4.148, 8.913, 1.614, 0.376, 'ORCHIDS', ivory, Math.PI)
  box(8.132, 4.47, 10.75, 0.28, 0.071, 3.087, brass)
  for (const s of sides) {
    const z = 5.12 + s * 0.87
    const y = s > 0 ? 7.48 : 7.24
    box(9.05, y, z, 1.891, 0.057, 0.254, brass, 'steel')
    for (let j = 0; j < 4; j++)
      box(8.369 + j * 0.44, (y + 6.45) * 0.5, z, 0.038, y - 6.46, 0.267, field)
    // Load-bearing stringers and suspended lamps above the side aisle.
    pipe([6.043, 5.664, z], [8.198, 6.191, z], 0.092, pine, 'steel')
    box(9.077, 6.137, z, 1.898, 0.205, 0.141, pine, 'steel')
  }
  for (const z of [4.17, 7.267, 11.394]) {
    box(12.995, 6.14, z, 5.94, 0.174, 0.164, pine, 'steel')
    box(12.995, 6.041, z, 5.96, 0.035, 0.169, brass, 'steel')
    box(10.769, 6.017, z, 1.23, 0.022, 0.103, frost, 'far')
    const top = 14.9 - 0.024 * 10.012 ** 2
    pipe([10.012, 9.22, z], [10.012, top, z], 0.053, pine, 'steel')
    pipe([10.012, 9.22, z], [10.012, 9.797, z], 0.081, brass, 'steel')
  }
  box(10.018, 9.353, 7.767, 0.162, 0.116, 7.66, pine, 'steel')
  for (const z of [12.493, 14.151]) {
    pipe([10.317, 2.944, z], [13.394, 6.187, z], 0.088, pine, 'steel')
    box(14.568, 6.132, z, 2.786, 0.176, 0.153, pine, 'steel')
  }
}

// A stepped, planted façade shields the stair. The long copper supply
// follows the real flight behind it and doubles as a wayfinding line.
function cascade(k, g, field, draw) {
  const { box, pipe } = k
  print(k, 9.328, 4.071, 14.457, 0, 1.52, draw)
  for (const [x, y, w] of [
    [10.91, 5.96, 0.85],
    [11.86, 7.11, 1.04],
    [12.9, 7.88, 1.04],
    [14.195, 8.28, 1.55],
  ]) {
    box(x, y, 14.478, w, 0.231, 0.228, field, 'steel')
    box(x, y - 0.082, 14.586, w, 0.043, 0.059, brass)
    for (const s of sides) g.shrub(x + s * w * 0.236, y + 0.095, 14.508, 0.367, 5)
  }
  for (const s of sides) {
    const z = 13.34 + s * 0.819
    pipe([10.332, 4.017, z], [13.34, 7.319, z], 0.037, brass, 'steel')
    if (s > 0) pipe([13.337, 7.317, z], [14.769, 7.317, z], 0.037, brass, 'steel')
    for (const u of [0, 1.4, 3.008]) {
      const x = 10.332 + u,
        y = 4.017 + u * 1.098
      pipe([x, y, z], [x, y, z + s * 0.106], 0.054, brass, 'steel')
    }
  }
  for (const x of [10.365, 14.709]) {
    const h = x < 12 ? 1.951 : 5.14
    box(x, 3.05 + h * 0.5, 14.45, 0.101, h, 0.086, brass, 'steel')
  }
  pipe([10.33, 3.41, 14.528], [14.666, 7.649, 14.528], 0.083, copper, 'steel')
  pipe([10.33, 3.41, 14.528], [10.33, 3.112, 14.528], 0.083, copper, 'steel')
  for (let j = 0; j < 3; j++) {
    const x = 12.202 + 0.903 * j
    box(x, 3.359, 14.457, 0.841, 0.46, 0.221, field, 'steel')
    box(x, 3.549, 14.564, 0.864, 0.065, 0.086, brass)
    for (const s of sides) g.shrub(x + s * 0.207, 3.582, 14.535, 0.392, 5)
  }
}

// The hanging botanical sign shields long diagonal shots from Orchids.
// Its arrows point toward the nearest ladder in either direction.
function crossing(k, field, draw) {
  const { local, box, poster, add } = k
  local(7.795, 4.24, 4.25, 0, () => {
    for (const s of sides) {
      box(s * 1.801, 0, 0, 0.073, 2.91, 0.303, brass, 'steel')
      box(s * 1.69, 0, 0, 0.029, 2.91, 0.264, brass)
      box(0, 1.376 * s, 0, 3.844, 0.073, 0.312, brass, 'steel')
      local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
        box(0, 0, 0.141, 2.474, 2.474, 0.041, field)
        poster(0, 0, 0.178, 2.413, 2.413, draw)
        for (const t of sides) {
          box(
            1.449 * s,
            t * 0.152,
            0.154,
            0.431,
            0.089,
            0.068,
            ivory,
            'grain',
            0,
            0,
            -s * t * 0.814,
          )
          add(diamond, -1.468 * s, 0.33 * t, 0.167, 0.117, 0.224, 0.091, brass)
          box(t * 1.311, 0, 0.141, 0.026, 2.364, 0.061, brass, 'steel')
        }
      })
    }
  })
}

function climbingBeds({ box, pipe }, g) {
  for (const x of [10.919, 11.859, 12.9, 14.17]) {
    const span = x < 11 ? 0.72 : x < 14 ? 0.96 : 1.4
    const y = 3.995 + (x - 10.919) * 0.99
    box(x, y + 1.084, 14.471, span, 0.073, 0.131, brass, 'steel')
    box(x, y + 0.734, 14.479, span * 0.82, 0.625, 0.064, pine, 'steel')
    for (const t of sides) {
      box(x + 0.181 * span * t, y + 0.89, 14.531, span * 0.31, 0.151, 0.127, copper, 'steel')
      g.shrub(x + t * 0.183 * span, y + 0.935, 14.553, 0.223, 4)
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = 10.74 + 0.963 * j,
      y = 3.41 + 0.978 * (x - 10.33)
    box(x, y, 14.498, 0.184, 0.122, 0.291, brass, 'steel', 0, 0, 0.772)
  }
  pipe([14.66, 7.644, 14.53], [14.66, 7.993, 14.53], 0.083, copper, 'steel')
}

export function livingHouse(k, g, s) {
  const water = s === 1
  const draw = water ? lotusPrint : pitcherPrint
  const field = water ? 0x10807e : 0xad432b
  const name = houseName(s)
  k.local(0, 0, 0, water ? 0 : Math.PI, () => {
    portal(k, 10.1, 5.19, -half, 1.76, name, field)
    portal(k, 13.99, 11.43, 0, 1.52, name, field)
    windows(k, 10.1, 8.2, -half, 2.32, 1.37)
    windows(k, 11.55, 4.13, Math.PI, 1.82, 1.3)
    print(k, 9.94, 7.832, 10.443, -half, 1.791, draw)
    k.box(11.707, 7.832, 11.573, 2.327, 2.167, 0.038, pine, 'steel')
    k.box(11.707, 7.832, 11.608, 2.19, 2.044, 0.049, field, 'steel')
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.339
      k.box(
        11.707 - 0.494 * Math.sin(a),
        7.754 + 0.466 * Math.cos(a),
        11.66,
        0.112,
        0.731,
        0.059,
        ivory,
        'grain',
        0,
        0,
        a,
      )
    }
    k.label(11.707, 7.244, 11.661, 1.777, 0.353, name, ivory)
    for (const s of sides) {
      k.box(13.91 + s * 0.909, 7.702, 5.57, 0.124, 2.422, 0.304, brass, 'steel')
      k.box(13.91, 8.963, 5.57 + s * 0.168, 1.687, 0.049, 0.03, frost, 'far')
    }
    k.box(13.91, 8.961, 5.57, 1.946, 0.133, 0.33, pine, 'steel')
    for (const z of [4.141, 6.554, 9.433, 11.423]) {
      k.box(9.948, 7.842, z, 0.116, 2.975, 0.168, pine, 'steel')
      k.box(9.881, 7.842, z, 0.024, 2.975, 0.047, brass)
      k.add(diamond, 9.864, 8.752, z, 0.151, 0.241, 0.157, ivory)
    }
    k.box(9.864, 9.268, 7.72, 0.183, 0.124, 7.822, field, 'steel')
    k.box(9.898, 6.413, 7.72, 0.258, 0.117, 7.688, brass, 'steel')
    k.label(11.719, 8.679, 11.28, 1.87, 0.421, name, ivory, Math.PI)
    k.box(11.72, 8.681, 11.312, 2.126, 0.508, 0.053, pine, 'steel')
    potting(k, draw, field)
    specimen(k, water, houseLevel)
    crossing(k, field, draw)
    climbingBeds(k, g)
    landings(k, field)
    cascade(k, g, field, draw)
  })
}
