import * as T from './three.js'
import { rig } from './oilrig.js'
import { timberCrate } from './works-detail.js'
import { support, jacket, access } from './land-rig-jacket.js'
import { line, fuelTank, supply, compressor } from './land-rig-process.js'
import { rigStations } from './land-rig-stations.js'
import { offshorePlumes } from './rig-plumes.js'

const { dock, tank, middle, top, pad, race, cab, crown, padX, padZ, padR } = rig
const half = Math.PI / 2
const sides = [-1, 1]
const ink = 0x23282a,
  iron = 0x49443e,
  alloy = 0x95a9b8,
  rust = 0x9d422f,
  ox = 0x682d26,
  red = 0xca4233,
  gold = 0xf2b32e,
  straw = 0xe9bd57,
  white = 0xe8e4d9,
  silver = 0xbcc6ce,
  green = 0x51967b
const tube = new T.CylinderGeometry(1, 1, 1, 16)
const nut = new T.CylinderGeometry(1, 1, 1, 6)
const hoop = new T.CylinderGeometry(1, 1, 1, 16, 1, true)
const barrel = new T.CylinderGeometry(1, 1, 1, 12)
const disk = new T.CylinderGeometry(1, 1, 1, 40)
const ball = new T.SphereGeometry(1, 12, 8)
const tire = new T.TorusGeometry(0.37, 0.084, 8, 24)
const lamp = new T.Color(3.7, 2.11, 0.71),
  cool = new T.Color(1.37, 2.8, 3.28)
const blue = 0x256088
const freightColors = {
  oxide: 0xa7412a,
  cobalt: blue,
  iron: 0x2e3132,
  spruce: 0x537447,
  teal: 0x386875,
}

function rails(k, x, y, z, length, turn = 0, material = rust) {
  const { local, box } = k
  local(x, y, z, turn, () => {
    for (const h of [0.54, 0.98])
      box(0, h, 0, length, h > 0.8 ? 0.049 : 0.035, 0.043, material, 'steel')
    box(0, 0.064, 0, length, 0.13, 0.041, ox, 'steel')
    const n = Math.ceil(length / 1.87)
    for (let i = 0; i <= n; i++) {
      const a = length * (i / n - 0.5)
      box(a, 0.49, 0, 0.05, 1, 0.05, material, 'steel')
    }
  })
}

function vessel(k, { x, y, z, w, h, d }) {
  const { add, box, local, label, pipe } = k
  const length = Math.max(w, d),
    r = Math.min(w, d) / 2,
    axis = w > d ? 0 : half
  local(x, y, z, axis, () => {
    const mid = h - r,
      end = length / 2
    add(hoop, 0, mid, 0, r, length - 0.18, r, 0xcdd6d4, 'steel', 0, 0, half)
    for (const s of sides) {
      add(tube, (end - 0.082) * s, mid, 0, r, 0.06, r, iron, 'steel', 0, 0, half)
      add(ball, (end - 0.066) * s, mid, 0, 0.083, r * 0.983, r * 0.983, alloy, 'steel')
      add(tube, (end - 0.1) * s, mid, 0, r + 0.015, 0.041, r + 0.015, silver, 'steel', 0, 0, half)
      box(s * (end - 0.58), mid * 0.37, 0, 0.19, mid * 0.74, r * 1.78, iron, 'steel')
      box(s * (end - 0.58), 0.065, 0, 0.34, 0.13, r * 1.93, rust, 'steel')
      const u = end - 0.64
      add(tube, u * s, mid, 0, r + 0.019, 0.074, r + 0.019, alloy, 'steel', 0, 0, half)
      pipe(
        [s * (end + 0.014), mid, -r * 0.94],
        [s * (end + 0.014), mid, r * 0.94],
        0.019,
        iron,
        'steel',
      )
      local(s * (end + 0.03), mid, 0, s * half, () => {
        box(0, -r * 0.39, 0, 0.276, 0.276, 0.016, gold, 'steel', 0, 0, half / 2)
        label(0, -r * 0.39, 0.013, 0.067, 0.18, '!', ink)
        box(-r * 0.246, r * 0.336, 0.003, r * 0.734, 0.247, 0.043, ink, 'steel')
        label(-r * 0.25, r * 0.34, 0.029, r * 0.58, 0.162, 'T-19', white)
        add(barrel, 0.293 * r, 0.303 * r, 0.023, 0.178, 0.106, 0.178, iron, 'steel', 0, half)
        add(barrel, 0.293 * r, 0.303 * r, 0.083, 0.132, 0.035, 0.132, ox, 'steel', 0, half)
        add(nut, 0.293 * r, 0.303 * r, 0.111, 0.081, 0.031, 0.081, alloy, 'steel', 0, half)
        for (let a = 0; a < 8; a++) {
          const t = (a * Math.PI) / 4
          add(
            nut,
            0.84 * r * Math.cos(t),
            0.84 * r * Math.sin(t),
            -0.031,
            0.03,
            0.087,
            0.03,
            iron,
            'steel',
            0,
            half,
          )
        }
      })
      label(0, mid, s * (r + 0.016), length * 0.38, 0.42, 'DIESEL', 0x334960, s === 1 ? 0 : Math.PI)
    }
    if (y === tank) {
      // The second row hangs under the lower deck, above the sightline.
      const upper = 4.99
      add(tube, 0, upper, 0, r, length, r, iron, 'steel', 0, 0, half)
      for (const s of sides) {
        const v = 1.13 * s
        add(tube, v, upper, 0, r + 0.024, 0.147, r + 0.024, ox, 'steel', 0, 0, half)
        box(v, upper + 1.073, 0, 0.195, 0.742, 0.256, rust, 'steel')
        box(v, upper + 1.269, 0, 0.384, 0.142, 1.38, iron, 'steel')
        line(
          k,
          [
            [v, mid + 0.58, 0.227],
            [v, upper - 0.026, 0.227],
            [v, upper - 0.026, -0.53],
          ],
          0.173,
          straw,
        )
        add(tube, v, mid + 0.842, 0.227, 0.284, 0.13, 0.284, ox, 'steel')
        add(tube, v, mid + 0.928, 0.227, 0.266, 0.077, 0.266, alloy, 'steel')
        for (const sign of sides)
          box(v, mid + 0.24, sign * 0.773, 0.166, 0.097, 0.112, iron, 'steel')
      }
    }
  })
}

function freight({ box, local, label, pipe }, b) {
  const { x, y, z, w, d, h } = b,
    paint = freightColors[b.material]
  const length = Math.max(w, d),
    span = Math.min(w, d),
    edge = length / 2,
    lip = span / 2
  local(x, y, z, w > d ? 0 : half, () => {
    box(0, h / 2, 0, length, h, span, paint, 'steel')
    for (const s of sides)
      local(0, 0, 0, s < 0 ? Math.PI : 0, () => {
        for (const level of [0.074, h - 0.074])
          box(0, level, lip, length + 0.044, 0.15, 0.081, paint, 'steel')
        for (let i = -edge + 0.18; i < edge - 0.14; i += 0.244)
          box(i, h / 2, lip, 0.116, h - 0.31, 0.035, paint, 'steel')
        for (const a of sides) {
          box(edge, h / 2, lip * 0.476 * a, 0.068, h - 0.16, lip * 0.948, ox, 'steel')
          box(edge + 0.029, h / 2, lip * 0.476 * a, 0.048, h - 0.23, lip * 0.898, paint, 'steel')
          pipe(
            [edge + 0.082, 0.19, lip * 0.31 * a],
            [edge + 0.082, h - 0.16, lip * 0.31 * a],
            0.029,
            alloy,
            'steel',
          )
          box(edge + 0.097, h * 0.4, lip * 0.42 * a, 0.066, 0.06, lip * 0.35, iron, 'steel')
          box(edge * a, h / 2, lip, 0.085, h, 0.091, ox, 'steel')
        }
        if (y !== 0 || length < 7)
          label(-length * 0.25, h * 0.78, lip + 0.025, length * 0.32, 0.24, 'BL 4716', white)
        for (let j = 0; j < 3; j++)
          box(
            edge - 0.22 - j * 0.12,
            h - 0.29,
            lip + 0.026,
            0.073,
            0.23,
            0.015,
            j === 1 ? white : gold,
            'grain',
            0,
            0,
            -0.42,
          )
      })
    for (let i = -edge + 0.21; i < edge - 0.09; i += 0.29)
      box(i, h, 0.0, 0.164, 0.031, span - 0.11, paint, 'steel')
  })
}

function tankFarm(k, b) {
  const { x, y, z, h } = b
  const { add, box } = k
  if (b.detail === 'rig-barrels') {
    for (const s of sides)
      for (const a of sides) {
        const c = s * a < 0 ? iron : rust
        add(barrel, x + s * 0.34, y + h / 2, z + a * 0.34, 0.334, h, 0.334, c, 'steel')
        for (const j of [0.15, 0.85])
          add(barrel, x + s * 0.34, y + h * j, z + a * 0.34, 0.345, 0.053, 0.345, ox, 'steel')
      }
    box(x, y + h / 2, z, 0.084, h, 1.29, ox, 'steel')
    return
  }
  fuelTank(k, b)
}

// Rust-red trestles, corner piles and yellow risers run all the way to
// the water. The suspended galleries leave space for swimmers below.
function frame(k, map) {
  const { box, local, label } = k
  for (const b of map.structures) {
    const { x, y, z, h, w, d, detail } = b
    switch (detail) {
      case 'rig-leg':
      case 'rig-riser':
        support(k, b)
        break
      case 'rig-beam':
        box(x, y + h / 2, z, w, h, d, rust, 'steel')
        for (const s of sides) box(x + w * 0.45 * s, y + h / 2, z, 0.088, h, d + 0.142, ox, 'steel')
        break
      case 'machine':
        compressor(k, b)
        break
      case 'rig-tank':
        vessel(k, b)
        break
      case 'rig-freight':
        freight(k, b)
        break
      case 'rig-drum':
      case 'rig-barrels':
        tankFarm(k, b)
        break
      case 'rig-box':
        timberCrate(k, x, y, z, w, h, d)
        break
    }
  }
  jacket(k)
  for (const s of sides) {
    for (const y of [0, middle, top]) {
      local(0, y, 0, s < 0 ? Math.PI : 0, () => {
        for (const j of [0, 1])
          local(0, 0, 0, j * half, () => {
            const n = j ? 16.8 : 15,
              z = j ? 15 : 16.8
            box(0, -0.45, z, n * 2 + 0.1, 0.64, 0.15, rust, 'steel')
            for (const t of [-0.74, -0.109]) box(0, t, z, n * 2 + 0.23, 0.083, 0.35, ox, 'steel')
            for (let a = -n + 0.19; a < n; a += 1.83)
              box(a, -0.44, z, 0.111, 0.64, 0.26, red, 'steel')
            if (y === 0) {
              box(0, -1.16, z - 0.035, n * 2, 0.8, 0.13, straw, 'steel')
              for (let a = -n + 0.08; a < n; a += 0.46)
                box(a, -1.18, z + 0.04, 0.075, 0.8, 0.065, 0xbb842b, 'steel')
            }
            if (!j && y !== 0)
              label(
                8,
                -0.46,
                z + 0.087,
                2.82,
                0.46,
                y === top ? '03 / PROCESS' : '02 / TRANSFER',
                white,
              )
          })
      })
    }
  }
}

// The floor spans come directly from the simulation, including stairwells
// and open ladder hatches. A thin rim keeps the cut sides of grating solid.
function decks(k, map) {
  const { box, pipe, add, local, label } = k
  for (const b of map.structures) {
    const { x, y, z, w, d, h, material: m } = b
    if (b.detail !== 'rig-floor') continue
    const grate = m === 'grate'
    const c = grate
      ? y < 0
        ? 0x934638
        : rust
      : m === 'main'
        ? 0xdbc9ac
        : m === 'dock'
          ? 0x6e4637
          : 0xadada1
    box(x, y + h / 2, z, w, h, d, c, grate ? 'grate' : 'steel')
    for (const s of sides) {
      box(x + (w * s) / 2, y + h / 2, z, 0.043, h + 0.013, d, grate ? rust : iron, 'steel')
      box(x, y + h / 2, z + (d * s) / 2, w, h + 0.013, 0.043, grate ? rust : iron, 'steel')
    }
    if (d > 1.1 && w > 0.2) {
      const count = Math.ceil(d / 2.7)
      for (let i = 0; i < count; i++) {
        const u = z + ((i + 0.5) / count - 0.5) * d
        box(x, y - 0.084, u, w, 0.21, 0.17, ox, 'steel')
        box(x, y - 0.17, u, w, 0.043, 0.33, rust, 'steel')
        box(x, y + h + 0.005, u, w, 0.011, 0.035, grate ? ox : 0x9e755d, 'steel')
      }
    }
  }
  for (const r of map.rails) rails(k, r.x, r.y, r.z, r.length, r.turn)
  for (const { x, z, dx, dz, w, len, y, h } of map.flights) {
    local(x, y, z, Math.atan2(dx, dz), () => {
      const rise = h - y,
        slope = Math.atan2(rise, len)
      for (const s of sides) {
        const u = s * (w / 2 - 0.032)
        box(u, rise / 2 - 0.08, len / 2, 0.12, 0.27, Math.hypot(rise, len), ox, 'steel', 0, -slope)
        for (const level of [0.65, 1.098])
          pipe([u, level, 0], [u, rise + level, len], 0.037, rust, 'steel')
        for (let j = 0; j <= 6; j++) {
          const a = j / 6
          box(u, rise * a + 0.52, len * a, 0.067, 1.17, 0.067, rust, 'steel')
        }
      }
    })
  }
  // Boat fenders and cleats. Gaps in the rub rail mark usable ladders.
  for (const z of [-3.81, -1.14, 0.19, 1.68, 3.1, 4.56, 6.04, 7.28, 9.81, 11.39]) {
    add(tire, 19.04, dock - 0.32, z, 1, 1, 1, ink, 'grain', half)
    box(18.89, dock - 0.63, z, 0.19, 1.41, 0.26, iron, 'steel')
    if (z === 1.68 || z === 7.28 || z === 11.39) {
      add(tube, 18.54, dock + 0.195, z, 0.134, 0.39, 0.134, ink, 'steel')
      add(tube, 18.54, dock + 0.39, z, 0.193, 0.061, 0.193, straw, 'steel')
    }
  }
  box(18.21, dock + 0.007, 3.83, 0.085, 0.014, 16.21, white)
  for (const z of [-2.51, 8.59]) {
    for (const a of sides)
      box(18.6, dock + 0.009, z + 0.17 * a, 0.46, 0.017, 0.086, gold, 'grain', a * 0.74)
  }
  label(18.84, -11.52, -4.27, 1.5, 0.34, 'DOCK', white, half)
  box(18.765, -11.53, -4.26, 0.13, 0.63, 1.69, ox, 'steel')
  box(18.765, -12.56, -4.26, 0.08, 1.57, 0.092, ox, 'steel')
  // North/south muster points. Raised paired cable runs and ceiling
  // lights frame the way through the transfer and workshop floors.
  for (const s of sides)
    local(0, 0, 0, s < 0 ? Math.PI : 0, () => {
      for (const y of [0, middle]) {
        for (const z of [14.82, 4.318]) {
          const start = z > 12 ? -0.82 : 0
          for (const j of [-1, 1]) {
            const u = z + j * 0.182
            line(
              k,
              [
                [-13.74, y + 3.728, u],
                [-13.74, y + 3.12, u],
                [start + 3.41, y + 3.12, u],
                [start + 3.41, y + 3.728, u],
              ],
              0.121,
              j > 0 ? straw : rust,
            )
          }
          for (let a = -13; a < 4; a += 3.53) {
            box(a, y + 3.303, z, 0.08, 0.696, 0.089, iron, 'steel')
            box(a, y + 2.96, z, 0.08, 0.055, 0.83, ink, 'steel')
          }
        }
        // Keep the ceiling fitting out of the ladder hatch at +5.91.
        for (const x of [-10.56, -5.28, 0, y === 0 ? 3.886 : 5.28, 10.56]) {
          box(x, y + 3.568, 13.63, 0.853, 0.178, 0.243, iron, 'steel')
          box(x, y + 3.44, 13.63, 1.57, 0.16, 0.47, iron, 'steel')
          box(x, y + 3.34, 13.63, 1.32, 0.05, 0.25, cool, 'grain')
        }
      }
      muster(k, s)
      label(-0.94, 0.026, 14.78, 2.43, 0.63, 'MUSTER', white, 0, -half)
      for (const t of sides) {
        for (let j = 0; j < 5; j++)
          box(-0.96 + t * (1.54 + j * 0.26), 0.009, 14.77, 0.12, 0.017, 0.61, straw, 'grain', -0.38)
        for (const x of [5.75, 11.25])
          for (let j = 0; j < 3; j++)
            box(
              x + 0.16 * t,
              0.017,
              13.75 + j * 0.31,
              0.071,
              0.014,
              0.51,
              straw,
              'grain',
              -0.78 * t,
            )
      }
      for (const z of [2.6, 16.04]) box(0, 0.013, z, 10.49, 0.016, 0.058, gold, 'steel')
      line(
        k,
        [
          [13.01, 0.03, 2.84],
          [13.01, 2.96, 2.84],
          [13.01, 2.96, -2.84],
          [13.01, 0.03, -2.84],
        ],
        0.153,
        straw,
      )
      label(10.04, 3, 2.88, 2.36, 0.44, 'WORKSHOP', ink)
    })
  for (const [j, r] of [2.15, 2.04, 1.94, 1.46, 1.41, 0.76, 0.71].entries()) {
    add(
      disk,
      0,
      0.005 + j * 0.004,
      0,
      r,
      0.011,
      r,
      [ink, straw, iron, alloy, ink, straw, rust][j],
      'steel',
    )
  }
  for (let j = 0; j < 24; j++)
    local(0, 0, 0, (j * Math.PI) / 12, () => {
      box(0, 0.035, 1.78, 0.086, 0.01, 0.32, j % 2 ? ink : straw)
      add(tube, 0, 0.037, 1.47, 0.046, 0.02, 0.046, silver, 'steel')
    })
}

// North is the hose station. South carries the life ring. The markings
// also work in grey: one path descends to the tanks, the other climbs.
function muster({ box, add, local, label, pipe }, s) {
  const cream = 0xffefd8,
    rod = s < 0 ? lamp : cool
  // Weather shield and tie-downs on the seaward end of the shed.
  for (const x of [-4.12, -1.86, 1.86, 4.12]) {
    box(x, 2.075, 16.487, 0.113, 3.13, 0.301, ox, 'steel')
    box(x, 0.563, 16.487, 0.227, 0.227, 0.361, iron, 'steel')
    for (const y of [0.78, 3.18]) box(x, y, 16.487, 0.202, 0.138, 0.342, rust, 'steel')
  }
  for (const face of sides)
    local(0, 1.965, 16.487 + face * 0.134, face < 0 ? Math.PI : 0, () => {
      label(0, 0.131, 0.008, 2.42, 0.431, s < 0 ? '01  NORTH' : '01  SOUTH', ink)
      for (const j of sides) {
        box(2.97 * j, 0, 0.015, 1.63, 0.916, 0.067, ink, 'steel')
        for (let n = 0; n < 6; n++)
          box(2.97 * j, -0.343 + n * 0.14, 0.07, 1.553, 0.072, 0.13, iron, 'steel', 0, -0.29)
        for (let n = 0; n < 5; n++)
          box((0.83 + n * 0.162) * j, -0.378, 0.021, 0.081, 0.255, 0.034, ink, 'steel', 0, 0, -0.53)
      }
      pipe([-0.58, 0.631, 0.044], [0.58, 0.631, 0.044], 0.021, iron)
    })
  local(0, 0, 6.97, 0, () => {
    label(0.22, 1.994, 0.014, 3.53, 0.744, s < 0 ? '01  NORTH' : '01  SOUTH', cream)
    for (const j of sides) {
      const x = 2.01 * j
      box(x, 0.92, 0.016, 3.853, 0.66, 0.053, ink, 'steel')
      box(x, 0.597, 0.05, 3.853, 0.058, 0.014, straw, 'grain')
      label(x - 0.23 * j, 0.935, 0.052, 1.86, 0.438, j < 0 ? 'TANKS' : 'STAIRS', cream)
      for (const a of sides)
        for (let n = 0; n < 2; n++)
          box(
            x + j * (1.17 + n * 0.36),
            0.936 + a * 0.092,
            0.061,
            0.305,
            0.106,
            0.015,
            straw,
            'grain',
            0,
            0,
            -a * j * 0.8,
          )
      box(j * 2.41, 2.73, 0.078, 0.081, 0.16, 0.37, iron, 'steel')
      box(j * 2.41, 2.62, 0.21, 1.46, 0.117, 0.178, ink, 'steel')
      box(j * 2.41, 2.557, 0.241, 1.29, 0.045, 0.121, rod)
    }
    if (s === 1) {
      add(tire, -2.946, 1.864, 0.066, 1, 1, 1, 0xf35627, 'steel')
      for (const u of sides)
        for (const v of sides)
          box(
            -2.946 + u * 0.261,
            1.864 + v * 0.261,
            0.068,
            0.17,
            0.148,
            0.174,
            cream,
            'steel',
            0,
            0,
            u * v * 0.785,
          )
      box(-2.946, 2.243, 0.068, 0.088, 0.134, 0.196, iron, 'steel')
    } else {
      add(tube, -2.946, 1.864, 0.063, 0.435, 0.117, 0.435, rust, 'steel', 0, half)
      for (let i = 0; i < 3; i++) {
        const a = 1.02 - i * 0.227
        add(tire, -2.946, 1.864, 0.102, a, a, 0.73, i % 2 ? straw : gold, 'steel')
      }
      add(tube, -2.946, 1.864, 0.151, 0.14, 0.061, 0.14, iron, 'steel', 0, half)
      pipe([-2.59, 1.85, 0.107], [-2.323, 1.506, 0.107], 0.041, straw, 'steel')
      pipe([-2.323, 1.506, 0.107], [-2.212, 1.38, 0.107], 0.053, ink, 'steel')
    }
  })
  // The striped rim remains visible over the open grating at the hatch.
  for (const j of sides) {
    box(-6.25 + j * 0.972, 0.018, 10.42, 0.09, 0.024, 2.06, straw, 'grain')
    box(-6.25, 0.015, 10.42 + j * 0.975, 2.036, 0.023, 0.093, straw, 'grain')
    for (let n = 0; n < 8; n++)
      box(-6.25 + j * 1.093, 0.018, 9.564 + n * 0.248, 0.079, 0.025, 0.201, cream, 'grain', 0.61)
    // Foot strips stop before the hatch. Ribbed sections are spaced so
    // the sea and the gallery remain visible through the steel grating.
    for (let n = 0; n < 13; n++)
      box(j * (1.62 + n * 0.27), 0.018, 12.452, 0.164, 0.024, 0.473, straw, 'steel', -0.407 * j)
    box(j * 3.23, 0.019, 12.87, 3.37, 0.025, 0.093, cream, 'grain')
  }
  box(11.26, 3.158, 12.682, 2.16, 0.419, 0.071, ink, 'steel')
  label(11.26, 3.161, 12.725, 1.864, 0.303, '02 / TRANSFER', cream)
  box(11.26, 2.934, 12.681, 1.92, 0.041, 0.104, rod)
}

function processFloor(k) {
  const { box, pipe, local, add, label } = k
  // Worn green walking lanes with gold kerbs around the open well. Holes
  // for ladder exits and the northeast stairs are deliberately unpainted.
  function lane(x, z, length, yaw = 0, width = 1.71) {
    local(x, top, z, yaw, () => {
      box(0, 0.013, 0, width, 0.023, length, green, 'steel')
      for (const s of sides) box((s * width) / 2, 0.022, 0, 0.095, 0.023, length, straw, 'steel')
    })
  }
  lane(-5.16, 3.98, 19.89)
  lane(6.51, -4.27, 17.99)
  lane(0.67, -5.31, 10.24, half)
  lane(0, 5.26, 10.48, half)
  lane(-9.24, -5.31, 6.54, half)
  lane(-0.03, 14.41, 9.67, half)
  lane(5.23, 9.86, 9.03)
  for (const [x, z, dir] of [
    [-5.16, 9.91, 0],
    [6.51, -8.25, Math.PI],
    [5.23, 13.22, 0],
    [1.07, 5.26, -half],
    [-3.7, -5.31, half],
  ]) {
    local(x, top + 0.036, z, dir, () => {
      for (const s of sides) box(0.21 * s, 0, 0, 0.119, 0.011, 0.613, white, 'grain', -0.82 * s)
      box(0, 0, 0.37, 0.113, 0.011, 0.86, white)
    })
  }
  for (const s of sides) {
    for (const [x, z, len, angle] of [
      [0, 16.64, 29.85, 0],
      [14.86, 0, 33.28, half],
    ]) {
      if (z && s > 0) {
        rails(k, -6.045, top, z, 17.82)
        rails(k, 9.99, top, z, 10.04)
      } else if (x && s < 0) {
        rails(k, -x, top, 9.35, 14.34, half)
        rails(k, -x, top, -13.12, 6.73, half)
      } else rails(k, x * s, top, z * s, len, angle)
    }
    box(0, top + 0.008, 3.988 * s, 7.99, 0.015, 0.137, rust, 'steel')
    for (let j = 0; j < 23; j++)
      box((j - 11) * 0.34, top + 0.021, 3.987 * s, 0.16, 0.015, 0.139, gold, 'grain', -0.42)
    for (const y of [middle, top - 0.51])
      pipe([-2.65, y, 3.21 * s], [2.65, y, 3.21 * s], 0.107, ox, 'steel')
    // Pipe gate high overhead in the open well, below walking level.
    for (let j = 0; j < 4; j++) {
      const z = s * (2.89 + j * 0.251)
      pipe([-3.93, top - 0.181, z], [3.93, top - 0.181, z], 0.106, j % 2 ? iron : rust, 'steel')
    }
  }
  supply(k)
  // Vent louvres and fan housings on the field office.
  for (let j = 0; j < 2; j++) {
    const z = 9.11 + 2.49 * j
    box(-10.01, top + 3.17, z, 1.71, 0.17, 1.81, alloy, 'steel')
    add(disk, -10.01, top + 3.264, z, 0.731, 0.04, 0.731, ink, 'steel')
    local(-10.01, top + 3.291, z, 0, () => {
      for (let n = 0; n < 5; n++) box(0, 0, 0, 1.39, 0.015, 0.057, iron, 'steel', (n * Math.PI) / 5)
      add(tube, 0, 0.012, 0, 0.16, 0.046, 0.16, silver, 'steel')
    })
  }
  label(-10, top + 2.65, 13.941, 2.79, 0.29, 'SITE OFFICE', ink)
}

export function oilrigScenery(k, map, scene, clock) {
  // Reserve four contiguous rows on the static atlas for the deck plan.
  rigStations(k, map)
  frame(k, map)
  decks(k, map)
  access(k, map)
  launch(k)
  processFloor(k)
  landing(k)
  stacks(k, map)
  cranes(k, map)
  offshorePlumes(scene, clock)
}

function landing(k) {
  const { box, local, pipe, add } = k
  local(padX, pad, padZ, 0, () => {
    // Radius is measured to a flat here. Align the octagon with the
    // staircase and with the ladder cut into its starboard edge.
    const oct = new T.CylinderGeometry(1, 1, 1, 8, 1, false, Math.PI / 8)
    const rim = (r, y, h, paint, type = 'steel') => {
      const length = r / Math.cos(Math.PI / 8)
      add(oct, 0, y, 0, length, h, length, paint, type)
    }
    rim(padR, -0.195, 0.39, rust, 'grate')
    rim(padR - 0.95, -0.078, 0.18, green)
    rim(padR - 1.09, 0.017, 0.017, white)
    rim(padR - 1.23, 0.025, 0.015, green)
    for (let j = 0; j < 8; j++)
      local(0, 0, 0, (j * Math.PI) / 4, () => {
        const l = 2 * padR * Math.tan(Math.PI / 8)
        for (const y of [-0.36, -0.021]) box(0, y, padR, l + 0.022, 0.082, 0.12, ox, 'steel')
        for (let n = -4; n <= 4; n++)
          box(n * 0.65, -0.004, padR - 0.44, 0.046, 0.049, 0.89, rust, 'steel')
        add(tube, 0, 0.033, padR - 0.2, 0.125, 0.087, 0.125, ink, 'steel')
        add(ball, 0, 0.077, padR - 0.2, 0.098, 0.05, 0.098, j % 4 === 2 ? lamp : cool)
        box(0, -0.45, padR * 0.65, 0.19, 0.22, padR * 0.62, rust, 'steel')
        // Recessed tie points on the green ring, outside the landing H.
        for (const s of sides) {
          add(barrel, s * 1.61, 0.036, 7.644, 0.236, 0.019, 0.236, iron, 'steel')
          add(barrel, s * 1.61, 0.047, 7.644, 0.17, 0.016, 0.17, ink)
          box(s * 1.61, 0.052, 7.644, 0.321, 0.023, 0.058, silver, 'steel')
        }
        for (const s of sides)
          pipe([0, -0.88, padR * 0.35], [s * l * 0.33, -0.33, padR - 0.44], 0.134, rust, 'steel')
      })
    for (const [i, [r, c]] of [
      [5.25, straw],
      [4.82, green],
    ].entries())
      add(disk, 0, 0.034 + i * 0.012, 0, r, 0.013, r, c, 'steel')
    for (const s of sides) box(1.55 * s, 0.06, 0, 0.83, 0.017, 5.42, white)
    box(0, 0.06, 0, 2.76, 0.017, 0.81, white)
    box(0, -0.72, 0, 6, 0.77, 7.81, ox, 'steel')
  })
  for (const s of sides) {
    const z = padZ + 3.31 * s
    pipe([-15.442, -0.429, z + s * 1.54], [-30.53, pad - 0.34, z], 0.26, rust, 'steel')
    pipe([-15.442, middle - 0.451, z], [-20, pad - 0.58, z - s * 1.3], 0.29, rust, 'steel')
    box(-22.4, pad - 0.52, z, 15.51, 0.46, 0.28, rust, 'steel')
    pipe([-15.442, top - 0.4, z], [-22, pad - 0.49, z], 0.153, rust, 'steel')
    pipe([-15.442, -0.455, z], [-15.442, pad - 0.38, z], 0.183, ox, 'steel')
    for (const h of [0, middle, top]) {
      box(-15.24, h - 0.424, z, 1.014, 0.418, h === 0 ? 3.8 : 0.675, ox, 'steel')
      box(-15.43, h - 0.268, z, 0.699, 0.16, 0.85, rust, 'steel')
    }
  }
}

function stacks(k, map) {
  const { box, pipe, add, label } = k
  const lo = top + 4.39,
    hi = crown + 3.64
  for (const b of map.structures)
    if (b.detail === 'rig-stack') {
      const { x, z } = b
      line(
        k,
        [
          [x, lo, z],
          [x, hi, z],
          [x, hi, -10.434],
        ],
        0.555,
        0x5c4e43,
      )
      for (const level of [lo + 0.27, lo + 1.7, crown, crown + 2])
        add(tube, x, level, z, 0.633, 0.132, 0.633, iron, 'steel')
      // A capped cleanout rises from the elbow to the top of the stack.
      add(barrel, x, b.y + b.h - 0.204, z, 0.112, 0.328, 0.112, iron, 'steel')
      add(nut, x, b.y + b.h - 0.033, z, 0.151, 0.066, 0.151, ink, 'steel')
      add(tube, x, hi, -10.424, 0.584, 0.16, 0.584, ink, 'steel', 0, half)
      add(tube, x, hi, -10.524, 0.467, 0.036, 0.467, 0x0e1113, 'grain', 0, half)
    }
  for (const s of sides) {
    const x = -2.34 + s * 3.99
    for (const a of sides) {
      const z = -11.52 + a * 3.68
      box(x, top + 5.85, z, 0.186, 11.7, 0.187, rust, 'steel')
      for (const y of [top + 4.48, crown, top + 11.53]) {
        if (s === 1) box(-2.34, y, z, 8.16, 0.21, 0.13, rust, 'steel')
        if (a === 1) box(x, y, -11.52, 0.133, 0.213, 7.5, rust, 'steel')
      }
      pipe([x, crown, z], [x - s * 0.76, crown + 0.95, z], 0.073, rust, 'steel')
    }
    // A lintel brace clears both the new fuel bridge and ladder crest.
    if (s < 0)
      for (const z of [-15.2, -7.84])
        pipe([x, lo + 2.59, z], [x, crown, -11.52], 0.093, rust, 'steel')
    else pipe([x, lo, -14.97], [x, crown, -7.96], 0.093, rust, 'steel')
    pipe([x, crown, -7.96], [x, top + 11.53, -14.97], 0.077, rust, 'steel')
    rails(k, x, crown, -13.52, 2.74, half)
  }
  rails(k, -2.34, crown, -14.83, 8.14)
  rails(k, -2.34, lo, -15.03, 8.13)
  box(-2.32, top + 11.65, -13.42, 8.44, 0.103, 3.41, rust, 'grate')
  for (const z of [-14.28, -12.4, -8.41]) box(-2.34, top + 11.47, z, 8.36, 0.23, 0.105, ox, 'steel')
  label(-2.28, top + 3.36, -15.13, 4.43, 0.54, 'EXHAUST', ink, Math.PI)
  for (const x of [-4.065, -0.705]) {
    box(x, top + 2.916, -14.79, 2.32, 0.12, 0.19, iron, 'steel')
    box(x, top + 2.836, -14.81, 2.09, 0.051, 0.123, cool)
  }
}

// Both arms carry live walkways. The treads match the shared movement
// solver and the outer sleeve or lattice supplies the sloping silhouette.
function cranes(k, map) {
  const { box, pipe, add, local, label } = k
  for (const b of map.structures) {
    const { x, y, z, w, h, d, detail, index: i } = b
    switch (detail) {
      case 'rig-slew':
        add(tube, x, y + h / 2, z, 1.62, h, 1.62, straw, 'steel')
        for (const l of [0.23, h - 0.45, h - 0.11])
          add(disk, x, y + l, z, 1.82, 0.28, 1.82, ox, 'steel')
        for (let i = 0; i < 16; i++)
          local(x, y, z, (i * Math.PI) / 8, () => {
            box(0, h / 2, 1.61, 0.094, h, 0.098, 0xb77d35, 'steel')
            add(tube, 0, 0.42, 1.69, 0.06, 0.11, 0.06, ink, 'steel')
          })
        break
      case 'rig-cab':
        // The glassless windows and doors are cut into the shared walls.
        box(x, y + h / 2, z, w, h, d, red, 'steel')
        box(x, y + h - 0.05, z, w + 0.087, 0.105, d + 0.092, rust, 'steel')
        for (const s of sides) {
          box(x, y - 0.08, z + s * (d / 2 + 0.038), w + 0.09, 0.08, 0.22, white, 'steel')
          box(x + s * 1.48, race + 0.91, z - 1.73, 0.079, 1.82, 0.085, ox, 'steel')
          box(11.21 + 0.742 * s, race + 1.16, -11.156, 0.045, 2.32, 0.076, ink, 'steel')
          box(8.956, race + 1.16, -12.07 + 0.756 * s, 0.056, 2.32, 0.04, ink, 'steel')
          box(x + s * 0.61, y - 0.04, z, 0.11, 0.08, 1.31, ink, 'steel')
          box(x + s * 0.61, y - 0.091, z, 0.076, 0.027, 1.18, cool)
          for (let i = 0; i < 3; i++) {
            box(
              11.23 + 0.135 * s,
              race + 0.014,
              -10.49 + i * 0.23,
              0.35,
              0.016,
              0.082,
              straw,
              'grain',
              -s * 0.68,
            )
            box(
              8.708 - i * 0.18,
              race + 0.014,
              -11.97 + 0.135 * s,
              0.082,
              0.016,
              0.35,
              straw,
              'grain',
              s * 0.68,
            )
          }
        }
        box(9.68, race + 0.48, -11.146, 1.22, 0.39, 0.041, ox, 'steel')
        label(9.68, race + 0.48, -11.116, 1.01, 0.235, 'CR-04', white)
        box(10.56, race + 1.071, -14.325, 1.33, 0.11, 0.29, ink, 'steel')
        for (const s of sides) {
          const ax = 10.56 + s * 0.514
          box(ax, race + 1.045, -13.98, 0.201, 0.054, 0.22, ink, 'steel')
          pipe(
            [ax, race + 1.068, -13.98],
            [ax + s * 0.041, race + 1.26, -13.92],
            0.022,
            silver,
            'steel',
          )
          add(
            ball,
            ax + s * 0.041,
            race + 1.26,
            -13.92,
            0.051,
            0.063,
            0.051,
            s < 0 ? red : ink,
            'steel',
          )
          // Two gauges in canted housings and a pair of indicator banks.
          local(10.56 + s * 0.172, race + 1.159, -14.176, 0, () => {
            for (const [z, r, c] of [
              [-0.03, 0.135, iron],
              [0.028, 0.112, ink],
              [0.037, 0.093, white],
            ])
              add(tube, 0, 0, z, r, 0.046, r, c, 'steel', 0, half)
            box(s * 0.019, 0.021, 0.064, 0.013, 0.095, 0.011, red, 'grain', 0, 0, -s * 0.71)
            box(0, 0, 0.069, 0.024, 0.024, 0.014, ink)
          })
          for (let i = 0; i < 3; i++) {
            box(
              10.56 + (0.4 + i * 0.092) * s,
              race + 1.094,
              -14.16,
              0.055,
              0.054,
              0.036,
              i === 0 ? lamp : green,
            )
            box(
              10.56 + (0.066 + i * 0.115) * s,
              race + 1.038,
              -13.969,
              0.076,
              0.041,
              0.085,
              i === 0 ? straw : ink,
              'steel',
            )
          }
        }
        break
      case 'rig-boom': {
        const c = Math.floor((i - 1) / 5) % 2 ? white : red
        box(x, y + h / 2, z, w + 0.001, h, d, c, 'steel')
        for (const s of sides)
          box(
            x,
            y + h + 0.006,
            z + s * 0.561,
            w - 0.016,
            0.014,
            0.063,
            c === white ? ox : straw,
            'steel',
          )
        break
      }
      case 'rig-flare': {
        box(x, y + h / 2, z, w, h, d, rust, 'grate')
        box(x, y + h - 0.041, z - d / 2, w, 0.083, 0.038, ox, 'steel')
        break
      }
      case 'rig-burner':
        add(tube, x, y + h / 2, z, 0.421, h, 0.421, iron, 'steel')
        for (const offset of [0.14, 0.4, h - 0.52, h - 0.12])
          add(tube, x, y + offset, z, 0.481, 0.132, 0.481, ox, 'steel')
        add(tube, x, y + h, z, 0.34, 0.074, 0.34, lamp)
    }
  }
  // Rail around the rotating platform. Two suspended cables carry a
  // striped hook block beyond the roof line.
  rails(k, 11.23, race, -15.84, 6.07)
  rails(k, 14.29, race, -12.61, 6.54, half)
  for (const x of [9.32, 13.13]) rails(k, x, race, -9.36, 2.41)
  for (const z of [-14.69, -10.4]) rails(k, 8.17, race, z, z < -12 ? 2.29 : 1.87, half)
  jib(
    k,
    map.structures.filter((b) => b.detail === 'rig-boom'),
  )
  box(34.72, 5.42, -12.42, 0.54, 0.65, 0.683, gold, 'steel')
  for (const s of sides)
    box(34.72 + 0.131 * s, 5.42, -12.42, 0.088, 0.59, 0.716, ink, 'grain', 0, 0, -0.32)
  pipe([34.72, 5.29, -12.42], [34.72, 4.68, -12.42], 0.057, ink, 'steel')
  add(
    new T.TorusGeometry(0.277, 0.064, 7, 20, Math.PI * 1.58),
    34.72,
    4.52,
    -12.42,
    1,
    1,
    1,
    ink,
    'steel',
    0,
    0,
    half,
  )
  // Carry a closed flare header inside the truss, well below the catwalk.
  const feed = top - 1.187
  line(
    k,
    [
      [3.56, top - 0.264, 15.171],
      [3.56, feed, 15.171],
      [3.56, feed, 16.875],
    ],
    0.182,
    alloy,
  )
  pipe([3.56, feed, 16.787], [3.56, feed + 5.94, 41.144], 0.182, alloy, 'steel')
  line(
    k,
    [
      [3.56, feed + 5.94, 41.036],
      [3.56, feed + 5.94, 43.12],
      [3.56, 13.811, 43.12],
    ],
    0.182,
    alloy,
  )
  for (const s of sides) {
    const x = 3.56 + 0.79 * s,
      start = 16.8,
      end = 41.12,
      y = top + 5.94
    for (const [off, r] of [
      [-0.17, 0.135],
      [-1.85, 0.112],
      [0.99, 0.041],
      [0.54, 0.033],
    ])
      pipe([x, top + off, start], [x, y + off, end], r, off < 0 ? ox : rust, 'steel')
    for (let j = 0; j < 13; j++) {
      const a = j / 13,
        z = start + a * 24.32,
        u = top + a * 5.94
      box(x, u - 0.36, z, 0.081, 2.75, 0.083, rust, 'steel')
      pipe([x, u - 0.17, z], [x, u + 0.457 - 1.85, z + 1.873], 0.07, rust, 'steel')
      if (s > 0) {
        box(3.56, u - 1.84, z, 1.648, 0.083, 0.08, rust, 'steel')
        if (j % 2 === 0) {
          box(3.56, u - 1.582, z, 0.177, 0.54, 0.173, ox, 'steel')
          add(barrel, 3.56, u - 1.198, z, 0.242, 0.16, 0.242, ox, 'steel', 0, half + 0.239)
        }
      }
      if (j === 0 || j === 1 || j === 12)
        pipe([x, u - 1.85, z], [x, u + 0.296, z + 1.873], 0.071, ox, 'steel')
    }
    rails(k, 3.56 + s * 1.414, y, 42.45, 2.59, half)
  }
  rails(k, 3.56, top + 5.94, 43.704, 2.84)
  for (const s of sides) {
    pipe(
      [3.56 + s * 0.776, top + 4.09, 41.12],
      [3.56 + s * 0.776, top + 5.747, 43.488],
      0.109,
      ox,
      'steel',
    )
    pipe(
      [3.56 + s * 0.776, top + 4.09, 41.12],
      [3.56 + s * 0.776, top + 5.759, 41.12],
      0.109,
      rust,
      'steel',
    )
  }
}

// The structural shell follows the incline, while the old stair geometry
// still supplies the actual running surface on top of the crane arm.
function jib(k, steps) {
  const { box, pipe, add, label } = k
  const first = steps[0],
    last = steps.at(-1)
  const left = first.x - first.w / 2,
    len = last.x + last.w / 2 - left
  const rise = last.y + last.h - cab
  const slope = Math.atan2(rise, len)
  const level = (x) => cab + (rise * (x - left)) / len
  for (const s of sides) {
    const z = first.z + s * 0.724
    for (let i = 0; i < steps.length; i += 5) {
      const end = steps[Math.min(i + 4, steps.length - 1)]
      const start = steps[i]
      const x = (start.x + end.x) / 2
      const width = (end.x - start.x + first.w) / Math.cos(slope)
      const c = i % 10 ? white : red
      box(x, level(x) - 0.651, z, width, 1.206, 0.066, c, 'steel', 0, 0, slope)
      box(x, level(x) - 1.297, z, width, 0.168, 0.13, i === 0 ? ox : c, 'steel', 0, 0, slope)
      box(x, level(x) - 0.129, z, width, 0.105, 0.111, c, 'steel', 0, 0, slope)
      const seam = start.x - start.w / 2 + 0.081
      box(
        seam,
        level(seam) - 0.643,
        z + 0.053 * s,
        0.137,
        1.247,
        0.082,
        i ? c : ox,
        'steel',
        0,
        0,
        slope,
      )
      for (const a of sides)
        add(
          nut,
          seam - a * 0.092,
          level(seam) - 0.65 + a * 0.416,
          z + 0.11 * s,
          0.046,
          0.068,
          0.046,
          iron,
          'steel',
          0,
          half,
        )
    }
    // Slewing pin, fairlead posts and the two return wires run along
    // the cheeks so the outer end has an uninterrupted aiming line.
    add(tube, 12.53, cab - 0.559, z + s * 0.121, 0.466, 0.245, 0.466, ox, 'steel', 0, half)
    add(tube, 12.53, cab - 0.559, z + s * 0.267, 0.312, 0.111, 0.312, iron, 'steel', 0, half)
    add(nut, 12.53, cab - 0.559, z + s * 0.346, 0.147, 0.096, 0.147, alloy, 'steel', 0, half)
    label(14.794, cab - 0.127, z + 0.059 * s, 2.794, 0.446, 'OCEANIC', white, s > 0 ? 0 : Math.PI)
    const v = z + s * 0.094
    pipe([9.21, cab - 0.085, z], [12.93, cab + 0.944, v], 0.077, rust, 'steel')
    pipe([12.56, cab - 0.437, v], [12.93, cab + 0.944, v], 0.104, ox, 'steel')
    pipe([12.93, cab + 0.944, v], [20.86, level(20.86) - 0.098, v], 0.034, ink, 'steel')
    for (const x of [20.86, 26.44]) box(x, level(x) - 0.184, v, 0.211, 0.302, 0.133, iron, 'steel')
    pipe([26.44, level(26.44) - 0.098, v], [34.71, 19.802, v], 0.028, ink, 'steel')
    pipe([34.72, 19.46, v], [34.72, 5.64, -12.42 + s * 0.18], 0.024, ink, 'steel')
    for (const [x, y, r] of [
      [12.93, cab + 0.944, 0.218],
      [34.67, 19.36, 0.447],
    ]) {
      add(tube, x, y, v, r, 0.157, r, ox, 'steel', 0, half)
      add(barrel, x, y, v + s * 0.097, r * 0.66, 0.085, r * 0.66, iron, 'steel', 0, half)
      add(nut, x, y, v + s * 0.157, r * 0.34, 0.081, r * 0.34, gold, 'steel', 0, half)
    }
  }
}

// The launch is held by spring lines while the sea moves underneath.
// Its deck, rubber tubes, console and motor have matching collision.
function launch({ box, pipe, local, add, label }) {
  const rubber = 0x252b2c,
    stripe = 0xf07f24,
    fender = 0x43484b
  local(rig.boatX, dock - 0.24, rig.boatZ, 0, () => {
    box(0, -0.71, 0.39, 2.06, 1.08, 4.82, rubber)
    box(0, -0.215, 0.39, 1.69, 0.15, 4.82, 0x777c76, 'steel')
    box(0, -0.66, -2.32, 1.38, 0.91, 0.89, rubber)
    for (let i = 0; i < 10; i++) box(0, -0.14, 0.15 + (i - 4) * 0.43, 1.52, 0.019, 0.024, fender)
    box(0, -0.13, 2.7, 1.92, 0.29, 0.23, rubber)
    for (const s of sides) {
      const x = s * 1.046
      pipe([x, -0.36, -1.99], [x, -0.36, 2.59], 0.356, rubber)
      add(ball, x, -0.358, 2.58, 0.352, 0.358, 0.35, rubber)
      add(ball, x, -0.359, -1.99, 0.355, 0.356, 0.356, fender)
      pipe([x, -0.36, -1.99], [s * 0.564, -0.33, -2.49], 0.355, fender)
      add(ball, s * 0.564, -0.33, -2.49, 0.355, 0.335, 0.355, fender)
      for (const z of [-1.84, -0.89, 0.65, 1.68, 2.47]) {
        const paint = z === -1.84 || z === 2.47 ? stripe : fender
        add(tube, x, -0.36, z, 0.367, 0.104, 0.367, paint, 'grain', 0, half)
        add(tube, x, -0.36, z - 0.077, 0.363, 0.022, 0.363, white, 'grain', 0, half)
      }
      for (const z of [-0.84, 0.64, 1.63]) {
        const len = z === -0.84 ? 1.47 : 0.95
        const start = [x + 0.21 * s, -0.073, z]
        const mid = [x + 0.241 * s, -0.117, z + len / 2]
        pipe(start, mid, 0.02, white)
        pipe(mid, [x + 0.21 * s, -0.073, z + len], 0.02, white)
        pipe([x + 0.21 * s, -0.14, z], [x + 0.21 * s, -0.043, z], 0.033, ink)
      }
      label(x + s * 0.362, -0.35, -1.366, 0.75, 0.173, 'SAR 04', white, s * half)
      box(s * 0.685, -0.087, -0.025, 0.069, 0.11, 3.12, ink)
    }
    pipe([-0.58, -0.334, -2.49], [0.58, -0.334, -2.49], 0.336, rubber)
    box(0, 0.178, -1.38, 0.86, 0.636, 0.57, 0x5a6567, 'steel')
    box(0, 0.494, -1.38, 0.89, 0.084, 0.605, ink, 'steel')
    box(0, 0.563, -1.58, 0.794, 0.206, 0.078, 0x234053, 'steel', 0, -0.3)
    add(
      new T.TorusGeometry(0.168, 0.023, 6, 16),
      0.109,
      0.403,
      -1.034,
      1,
      1,
      1,
      ink,
      'grain',
      0,
      -0.55,
    )
    for (const s of sides)
      pipe([0.109, 0.403, -1.034], [0.109 + s * 0.16, 0.403, -1.034], 0.017, iron)
    for (let j = 0; j < 3; j++)
      add(tube, -0.26, 0.548, -1.19 - j * 0.116, 0.044, 0.048, 0.044, j ? straw : red)
    box(0, -0.31, 2.963, 0.336, 0.93, 0.253, ink)
    box(0, 0.074, 2.932, 0.62, 0.492, 0.539, rubber)
    box(0, 0.089, 2.932, 0.65, 0.065, 0.562, red)
    box(0, 0.293, 2.932, 0.624, 0.082, 0.555, 0x494f54)
    label(0, 0.192, 3.214, 0.389, 0.163, '115', white)
    for (const s of sides) {
      const a = [-1.1, -0.05, 2.07 * s + 0.15],
        b = [-1.52, -0.11, 2.42 * s + 0.091]
      pipe(a, b, 0.025, 0xb8975c, 'oak')
      pipe(b, [-2.09, 0.49, s < 0 ? -1.97 : 3.63], 0.025, 0xb8975c, 'oak')
    }
  })
}
