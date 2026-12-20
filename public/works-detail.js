import * as T from './three.js'
import { siding } from './maps.js'
import { chase } from './spillway.js'

// All dimensions in metres. These fixtures are baked into the scenery batches.
const steel = 0x354751,
  zinc = 0xa8b6b5,
  shadow = 0x1e3037,
  paint = 0xf8edcf
const ochre = 0xe9a632,
  oxide = 0xb54a2b,
  wood = 0x905c42,
  snow = 0xe5edf0
const half = Math.PI / 2,
  both = [-1, 1]
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 24)
const disk = new T.CircleGeometry(0.5, 24)

// Relief on an otherwise continuous panel. Keep all lettering and grille bars
// clear of the centre line on the narrow cabinet faces.
function fan({ add, box }, x, y, z, size) {
  add(disk, x, y, z, size, size, 1, steel)
  add(disk, x, y, z + 0.005, size * 0.89, size * 0.89, 1, shadow)
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    box(
      x + Math.sin(a) * size * 0.245,
      y + Math.cos(a) * size * 0.245,
      z + 0.011,
      size * 0.13,
      size * 0.36,
      0.012,
      0x617279,
      'steel',
      0,
      0,
      0.48 - a,
    )
  }
  add(disk, x, y, z + 0.021, size * 0.23, size * 0.23, 1, zinc)
  for (let i = -4; i <= 4; i++) {
    const length = Math.sqrt(0.21 - (i * 0.092) ** 2) * size * 2
    box(x, y + i * size * 0.092, z + 0.03, length, 0.017, 0.017, steel)
  }
}

export function pumpFace(k, width, h, face, front, tint) {
  const { box, label, add } = k
  const edge = width / 2
  box(0, h - 0.105, face + 0.026, width, 0.12, 0.046, paint)
  box(0, 0.24, face + 0.028, width, 0.15, 0.045, steel)
  if (front && width > 1.9) {
    // A full-size number flanked by hinged inspection covers.
    box(0, 0.52, face + 0.024, Math.min(width - 0.86, 1.75), 0.089, 0.039, steel)
    for (const u of [-0.24, 0, 0.24]) box(u, 0.52, face + 0.047, 0.13, 0.05, 0.023, paint)
    for (const s of both) {
      if (width < 3) continue
      const x = s * (edge - 0.64)
      box(x, h * 0.51, face + 0.013, 0.88, h - 0.84, 0.032, shadow)
      box(x, h * 0.51, face + 0.034, 0.84, h - 0.88, 0.024, tint, 'steel')
      for (let i = 0; i < 6; i++)
        box(x, h - 0.66 - i * 0.077, face + 0.053, 0.61, 0.038, 0.035, steel)
      box(x - s * 0.31, 1.11, face + 0.059, 0.053, 0.25, 0.044, zinc)
      for (const [size, offset, color] of [
        [0.39, 0.062, steel],
        [0.315, 0.074, paint],
      ]) {
        add(disk, x, 1.25, face + offset, size, size, 1, color)
      }
      box(x + s * 0.036, 1.29, face + 0.086, 0.019, 0.164, 0.015, oxide, 'grain', 0, 0, -s * 0.8)
      add(disk, x, 1.25, face + 0.094, 0.053, 0.053, 1, steel)
      box(x, 0.72, face + 0.05, 0.49, 0.19, 0.018, paint)
      label(x, 0.72, face + 0.064, 0.43, 0.15, '4.8 BAR', steel)
    }
    return
  }
  const size = Math.min(1.16, width * 0.57)
  const n = width > 2.65 ? 2 : 1
  for (let i = 0; i < n; i++) fan(k, (i - (n - 1) / 2) * 1.23, h * 0.41, face + 0.008, size)
  for (const s of both) {
    box(s * (edge - 0.18), h * 0.51, face + 0.04, 0.043, h - 0.64, 0.046, zinc)
    for (const y of [0.42, h - 0.38])
      box(s * (edge - 0.18), y, face + 0.06, 0.09, 0.065, 0.048, steel)
  }
  label(
    0,
    h * 0.77,
    face + 0.012,
    Math.min(1.36, width * 0.61),
    0.39,
    n === 2 ? 'EXHAUST' : 'INTAKE',
  )
}

export function pumpLid({ box }, x, y, z, w, d, tint) {
  box(x, y + 0.008, z, w - 0.16, 0.021, d - 0.16, steel)
  const n = Math.ceil(w / 1.3)
  const bay = (w - 0.19) / n
  for (let i = 0; i < n; i++) {
    const u = x + bay * (i - (n - 1) / 2)
    box(u, y + 0.018, z, bay - 0.03, 0.025, d - 0.24, tint, 'steel')
    for (const s of both) box(u + s * bay * 0.31, y + 0.036, z, 0.044, 0.028, d - 0.5, zinc)
  }
}

export function vault({ box, add }, x, y, z, w, h, d) {
  // Weather seals, paired hatch leaves, recessed lifting sockets and catches.
  const top = y + h
  box(x, top - 0.105, z, w + 0.04, 0.043, d + 0.04, steel)
  box(x, top + 0.005, z, w - 0.24, 0.014, d - 0.24, steel)
  for (const s of both) {
    const u = x + s * (w - 0.24) * 0.25
    box(u, top + 0.016, z, (w - 0.29) / 2, 0.018, d - 0.3, 0xaab6b2, 'steel')
    for (const end of both) {
      add(
        disk,
        x + s * 0.14,
        top + 0.027,
        z + end * (d * 0.5 - 0.32),
        0.13,
        0.13,
        1,
        shadow,
        'grain',
        0,
        -half,
      )
      box(x + s * 0.14, top + 0.03, z + end * (d * 0.5 - 0.32), 0.023, 0.009, 0.12, zinc)
      box(x + s * (w / 2 - 0.12), top + 0.012, z + end * d * 0.26, 0.17, 0.047, 0.18, zinc)
    }
  }
}

export function timberCrate({ box, local, label }, x, y, z, w, h, d) {
  // Rough board cargo with steel packing straps and pale skid battens.
  box(x, y + h * 0.5, z, w, h, d, 0x5c463b, 'oak')
  for (let side = 0; side < 4; side++) {
    const span = side % 2 ? d : w
    local(x, y, z, side * half, () => {
      const f = (side % 2 ? w : d) / 2
      for (let j = 0; j < 6; j++)
        box(
          0,
          ((j + 0.5) * h) / 6,
          f,
          span,
          h / 6 - 0.012,
          0.025,
          [0xae8057, 0xc6986b, 0xbd8856][j % 3],
          'oak',
        )
      for (const s of both) {
        box(0, h * 0.5 + s * (h / 2 - 0.074), f + 0.018, span, 0.135, 0.038, 0xc89e71, 'oak')
        box(s * (span * 0.5 - 0.085), h * 0.5, f + 0.018, 0.14, h - 0.25, 0.038, 0xcd9f6b, 'oak')
        box(s * span * 0.32, h * 0.5, f + 0.041, 0.05, h, 0.016, steel, 'steel')
        box(s * span * 0.32, 0.33, f + 0.054, 0.083, 0.091, 0.018, zinc)
      }
      if (side % 2 === 0) {
        box(0, 0.59, f + 0.018, 0.58, 0.3, 0.014, paint)
        label(0, 0.62, f + 0.027, 0.51, 0.18, 'H–741', steel)
        for (let j = 0; j < 11; j++)
          box(-0.19 + j * 0.036, 0.485, f + 0.028, 0.007 + (j % 3) * 0.006, 0.043, 0.008, steel)
      } else {
        const length = span - 0.32
        box(
          0,
          h / 2,
          f + 0.022,
          Math.hypot(length, h - 0.36),
          0.124,
          0.026,
          0xd9b17f,
          'oak',
          0,
          0,
          Math.atan2(h - 0.36, length),
        )
      }
    })
  }
  const planks = Math.ceil(w / 0.25)
  for (let j = 0; j < planks; j++)
    box(
      x - w / 2 + ((j + 0.5) * w) / planks,
      y + h,
      z,
      w / planks - 0.01,
      0.018,
      d,
      0xbd9366,
      'oak',
    )
  for (const s of both) {
    box(x + s * w * 0.32, y + h + 0.014, z, 0.05, 0.018, d + 0.09, steel, 'steel')
    box(x, y + h + 0.015, z + s * d * 0.32, w + 0.09, 0.018, 0.05, steel, 'steel')
  }
}

export function shedFace({ box, label }, w, h, f, rail) {
  const x = w * 0.33
  for (const s of both) {
    box(s * x, h * 0.5, f + 0.027, 0.035, h - 0.15, 0.031, steel)
    for (const v of [0.23, h - 0.23]) box(s * x, v, f + 0.047, 0.18, 0.065, 0.043, zinc)
  }
  box(0, h - 0.09, f + 0.045, w, 0.083, 0.06, rail ? snow : paint)
  box(0, 0.32, f + 0.083, w - 0.26, 0.082, 0.033, steel)
  box(x * 0.61, 0.61, f + 0.051, 0.49, 0.23, 0.026, paint)
  label(x * 0.61, 0.61, f + 0.068, 0.42, 0.17, rail ? '440 V' : 'DRAIN', steel)
}

// Exterior access balcony. The rails are outside the playable footprint.
function gallery({ box }, x, y, z, w, color = ochre) {
  box(x, y, z, w, 0.16, 1.08, steel)
  box(x, y + 0.12, z + 0.52, w, 0.16, 0.067, color)
  for (const v of [0.57, 1]) box(x, y + v, z + 0.52, w, 0.049, 0.052, color)
  const n = Math.ceil(w / 1.13)
  for (let i = 0; i <= n; i++) box(x + w * (i / n - 0.5), y + 0.54, z + 0.52, 0.048, 1, 0.05, steel)
  for (const s of both) {
    for (const v of [0.57, 1]) box(x + (s * w) / 2, y + v, z, 0.046, 0.048, 1.06, color)
    box(x + s * w * 0.41, y - 0.4, z, 0.12, 0.12, 1.45, steel, 'grain', 0, -0.72)
  }
}

// The harbour has one crane. Its long diagonal breaks the flat roofline on
// the seaward side. The opposite deck looks out over the light station.
function dockCrane({ box, pipe, add, local, label }) {
  const boom = 0xf7af2f
  // Turntable mounted directly above the playable west operator cabin.
  add(drum, 0, 7.28, 0, 2.56, 0.26, 2.56, steel, 'steel')
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    box(Math.cos(a) * 1.17, 7.405, Math.sin(a) * 1.17, 0.085, 0.091, 0.085, zinc)
  }
  box(-0.6, 7.65, 0, 6.9, 0.59, 4.4, boom)
  box(-2.15, 8.78, 0, 3.36, 1.81, 3.61, 0x45555b, 'steel')
  box(-2.15, 9.74, 0, 3.53, 0.16, 3.72, boom)
  for (let j = 0; j < 6; j++) box(-2.24, 8.27 + j * 0.151, 1.81, 2.29, 0.069, 0.1, zinc)
  // Twin cable drums with guide rails in place of the former sealed cab.
  for (const s of both) {
    for (let j = 0; j < 2; j++) {
      const x = 0.11 + j * 0.66
      add(drum, x, 8.36, s * 1.51, 0.62, 0.7, 0.62, steel, 'steel', 0, half)
      for (const z of [1.18, 1.83])
        add(drum, x, 8.36, s * z, 0.76, 0.07, 0.76, boom, 'steel', 0, half)
      for (let u = 0; u < 7; u++)
        add(drum, x, 8.36, s * (1.25 + u * 0.082), 0.626, 0.026, 0.626, zinc, 'steel', 0, half)
      pipe([x, 8.59, s * 1.73], [-0.88, 13.88, s * 0.87], 0.031, shadow)
    }
    local(-2.5, 8.88, s * 1.89, s > 0 ? 0 : Math.PI, () => {
      box(0, 0, 0, 1.62, 1.17, 0.1, steel, 'steel')
      label(0, 0, 0.059, 1.38, 1.02, '07', paint)
    })
  }
  box(-2.81, 7.63, 2.23, 1.75, 0.48, 0.12, steel)
  label(-2.81, 7.63, 2.31, 1.5, 0.44, 'WHARF 7')
  for (const s of both) {
    pipe([-3.17, 9.72, s * 1.35], [-0.9, 14, s * 0.84], 0.14, boom)
    pipe([1.18, 8, s * 0.87], [-0.9, 14, s * 0.84], 0.14, boom)
    pipe([-0.9, 14, s * 0.84], [12.7, 15.07, s * 0.57], 0.05, steel)
  }
  box(-0.9, 14, 0, 0.37, 0.35, 2.14, steel)
  local(1.6, 8.38, 0, 0, () => {
    const ang = 0.5,
      c = Math.cos(ang),
      s = Math.sin(ang)
    for (const end of both) {
      for (const v of [-0.53, 0.53])
        box(
          6.4 * c - v * s,
          6.4 * s + v * c,
          end * 0.57,
          12.8,
          0.18,
          0.14,
          boom,
          'grain',
          0,
          0,
          ang,
        )
      for (let i = 0; i < 12; i++) {
        const v = (i % 2 ? 1 : -1) * 0.53,
          u = (i * 12.8) / 12
        pipe(
          [u * c - v * s, u * s + v * c, end * 0.57],
          [(u + 1.067) * c + v * s, (u + 1.067) * s - v * c, end * 0.57],
          0.062,
          boom,
        )
        if (i % 2 === 0) box(u * c - v * s, u * s + v * c, 0, 0.12, 0.12, 1.17, boom)
      }
    }
    box(12.8 * c, 12.8 * s, 0, 0.61, 1.29, 1.31, steel, 'grain', 0, 0, ang)
    for (const end of both)
      box(12.8 * c + end * 0.13, 12.8 * s - 3.69, 0, 0.035, 7.38, 0.035, steel)
    box(12.8 * c, 12.8 * s - 7.48, 0, 0.46, 0.57, 0.39, boom)
    add(new T.TorusGeometry(0.225, 0.058, 5, 12, 5), 12.8 * c, 12.8 * s - 7.94, 0, 1, 1, 1, steel)
  })
}

// A pilot vessel moored at the breakwater, with tire fenders, raised
// wheelhouse, handrails, a radar bar and a pair of exhaust stacks.
function tug({ box, pipe, add }) {
  const hull = new T.Shape(
    [
      [-7, -1.9],
      [4, -1.9],
      [6.6, -1],
      [7.7, 0],
      [6.6, 1],
      [4, 1.9],
      [-7, 1.9],
    ].map(([x, y]) => new T.Vector2(x, y)),
  )
  const shape = new T.ExtrudeGeometry(hull, { depth: 1, bevelEnabled: false })
  add(shape, 0, 0.7, 0, 0.94, 1, 1.9, 0x194356, 'steel', 0, -half)
  add(shape, 0, 2.57, 0, 1.01, 1.04, 0.26, oxide, 'grain', 0, -half)
  add(shape, 0, 2.82, 0, 1, 1, 0.14, shadow, 'grain', 0, -half)
  box(0.17, 3.73, 0, 7.72, 1.68, 3.15, paint)
  box(0.17, 4.6, 0, 8, 0.19, 3.4, oxide)
  box(0.86, 5.5, 0, 4.5, 1.66, 2.97, 0x2e4d58)
  box(0.86, 6.34, 0, 5, 0.16, 3.4, paint)
  const tire = new T.TorusGeometry(0.41, 0.135, 6, 14)
  for (const s of both) {
    for (let i = -6; i <= 4; i += 2) add(tire, i, 2.54, s * 1.97, 1, 1, 1, shadow)
    for (let j = 0; j <= 6; j++) box(j * 0.75 - 1.39, 5.49, s * 1.51, 0.083, 1.7, 0.095, paint)
    for (let j = 0; j <= 6; j++) box(j * 1.1 - 3.21, 3.99, s * 1.59, 0.68, 0.66, 0.052, steel)
    for (let i = -6; i <= 4; i++) box(i, 3.44, s * 1.8, 0.042, 1, 0.042, paint)
    box(-1, 3.95, s * 1.8, 10, 0.05, 0.05, paint)
    pipe([-2.4, 4.66, s], [-2.97, 6.85, s], 0.38, oxide)
    pipe([-2.97, 6.85, s], [-3.07, 7.22, s], 0.39, shadow)
  }
  box(0.2, 7.71, 0, 0.15, 2.78, 0.15, paint)
  box(0.2, 8.45, 0, 2.22, 0.21, 0.24, paint)
  box(-0.3, 9.19, 0, 0.052, 2.29, 0.05, steel)
}

function stationFittings(k) {
  const { local, box, pipe, add, label } = k
  // Backlit tide gauge and crane indicators sit on the desks. Nothing
  // reaches into the ladder approach or the working window.
  for (const side of both) {
    const west = side === 1
    const tint = west ? ochre : 0x39848b
    local(0, 0, 0, west ? 0 : Math.PI, () => {
      local(-12.76, 5.68, 0.9, half, () => {
        for (const s of both) {
          const x = s * 0.56
          box(x, 0.106, 0, 0.478, 0.194, 0.33, shadow, 'steel')
          box(x, 0.111, 0.171, 0.42, 0.161, 0.013, steel)
          for (let j = 0; j < 2; j++) {
            const cx = x + (j - 0.5) * 0.2
            add(disk, cx, 0.113, 0.18, 0.147, 0.147, 1, paint)
            const angle = (j ? 0.72 : -0.34) * s
            box(
              cx + Math.sin(angle) * 0.022,
              0.113 + Math.cos(angle) * 0.022,
              0.184,
              0.013,
              0.069,
              0.006,
              oxide,
              'grain',
              0,
              0,
              -angle,
            )
            add(disk, cx, 0.113, 0.19, 0.025, 0.025, 1, shadow)
          }
          pipe([s * 0.29, 0, 0.11], [s * 0.26, 0.18, 0.17], 0.02, zinc)
          box(s * 0.26, 0.19, 0.17, 0.071, 0.057, 0.057, west ? oxide : shadow)
        }
        box(0, 0.25, -0.14, 0.425, 0.352, 0.122, shadow, 'steel')
        box(0, 0.25, -0.073, 0.381, 0.303, 0.018, 0x133444)
        label(0, 0.31, -0.06, 0.31, 0.127, west ? '14.7 T' : '+1.6 M', 0x8eebde)
        for (let i = 0; i < 10; i++) {
          const v = 0.026 + 0.067 * (west ? i / 10 : 0.5 + 0.5 * Math.sin(i * 0.8))
          box(-0.153 + i * 0.034, 0.136 + v / 2, -0.056, 0.023, v, 0.009, i > 7 ? ochre : 0x6cd2bd)
        }
      })
      // Footplates and over-door work lights frame both real entrances.
      for (const dir of both) {
        local(-11.61, 4.54, 0.9 + dir * 1.085, dir > 0 ? 0 : Math.PI, () => {
          for (const i of [-2, -1, 0, 1, 2])
            box(i * 0.193, 0.012, -0.232, 0.107, 0.015, 0.19, ochre, 'grain', 0.35)
          box(0, 2.54, 0.169, 1.04, 0.176, 0.135, shadow)
          box(0, 2.54, 0.242, 0.93, 0.095, 0.021, 0xffebb3)
          for (const s of both) box(s * 0.659, 1.22, 0.056, 0.054, 2.43, 0.249, steel, 'steel')
        })
      }
      if (!west) {
        // VHF mast and anemometer above the gauge house.
        add(drum, -11.5, 7.65, 0.9, 1.23, 0.3, 1.23, steel, 'steel')
        pipe([-11.5, 7.6, 0.9], [-11.5, 11.73, 0.9], 0.073, paint)
        pipe([-11.5, 11.37, 0.9], [-11.5, 11.72, 0.9], 0.076, oxide)
        for (const s of both) {
          pipe([-11.5, 10.43, 0.9], [-11.5, 10.43, 0.9 + s * 1.23], 0.04, steel)
          box(-11.5, 10.43, 0.9 + s * 0.86, 0.44, 0.148, 0.58, paint)
          box(-11.5, 10.43, 0.9 + s * 1.078, 0.47, 0.154, 0.124, oxide)
          pipe([-11.5, 8.93, 0.9], [-11.5, 8.93, 0.9 + s * 0.86], 0.036, zinc)
          pipe([-11.5, 8.7, 0.9 + s * 0.86], [-11.5, 9.56, 0.9 + s * 0.86], 0.058, steel)
        }
        for (const x of [-0.88, 0.88]) box(x - 11.5, 7.83, 0.9, 0.49, 0.66, 1.64, tint, 'steel')
      }
      // Rolled joints, lift points and inspection stripes make the whole
      // pipe run legible from the cabin as well as under the crossover.
      for (const x of [-6.38, -3.19, 0, 3.19, 6.38]) {
        box(x, chase.top + 0.025, chase.z, 0.106, 0.054, chase.depth + 0.03, zinc, 'steel')
        box(x, chase.bottom - 0.021, chase.z, 0.092, 0.045, chase.depth, steel, 'steel')
      }
      for (const s of both) {
        box(0, chase.top + 0.017, chase.z + s * 0.85, 15.29, 0.042, 0.14, tint, 'steel')
        box(0, chase.bottom - 0.021, chase.z + s * 0.85, 15.16, 0.046, 0.125, tint, 'steel')
        const cx = s * 7.21
        box(cx, 3.51, 9.596, 0.735, 1.692, 0.05, steel, 'steel')
        for (const y of [2.84, 4.13]) {
          box(cx, y, 9.621, 0.69, 0.168, 0.04, ochre)
          for (let i = -2; i <= 2; i++)
            box(cx + i * 0.124, y, 9.648, 0.06, 0.17, 0.011, shadow, 'grain', 0, 0, -0.36)
        }
        local(cx, 3.484, 9.625, 0, () => fan(k, 0, 0, 0.017, 0.63))
        // Steel access panels on both outer faces of the return.
        local(s * 7.652, 3.863, 7.482, s * half, () => {
          box(0, 0, 0, 1.83, 1.21, 0.06, steel, 'steel')
          for (let i = -3; i <= 3; i++)
            box(0, i * 0.124, 0.041, 1.59, 0.053, 0.06, zinc, 'steel', 0, -0.35)
          box(0, 0.67, 0, 1.88, 0.1, 0.13, tint)
        })
      }
      for (const x of [-0.53, 1, 2.53, 4]) {
        box(x, 2.84, 8.66, 0.107, 0.58, 0.17, steel)
        box(x, 2.827, 8.76, 0.049, 0.502, 0.026, zinc)
      }
      // Conduits and service numbers break up the two overhead chases.
      for (const s of both) {
        local(
          0,
          (chase.bottom + chase.top) / 2,
          chase.z + (s * chase.depth) / 2,
          s > 0 ? 0 : Math.PI,
          () => {
            box(0, 0, 0.021, 15.22, 1.43, 0.047, steel, 'steel')
            for (const y of [-0.46, 0.46]) {
              const reach = s > 0 ? 6.79 : 7.46
              pipe([-reach, y, 0.11], [reach, y, 0.11], 0.087, y > 0 ? zinc : tint, 'steel')
              for (let i = -7; i <= 7; i += 2) box(i, y, 0.109, 0.092, 0.252, 0.218, shadow)
            }
            for (let j = -6; j <= 6; j += 3) {
              box(j, 0, 0.084, 0.101, 1.413, 0.142, zinc, 'steel')
              for (const y of [-0.64, 0.64]) box(j, y, 0.17, 0.056, 0.056, 0.02, shadow)
            }
            for (const v of [-4.45, 4.45]) {
              box(v, 0, 0.07, 2.14, 0.532, 0.11, shadow)
              label(v, 0, 0.132, 1.87, 0.4, v * s * side < 0 ? 'WEST  07' : 'EAST  02', paint)
            }
            box(0, 0, 0.16, 4.28, 0.614, 0.174, tint, 'steel')
            label(
              0,
              0,
              0.255,
              3.7,
              0.45,
              west ? 'INTAKE    01' : 'OUTFLOW    02',
              west ? shadow : paint,
            )
          },
        )
      }
    })
  }
}

export function port(k) {
  const { box, local, pipe, add } = k
  local(-11.56, 0.35, 0.9, 0, () => dockCrane(k))
  stationFittings(k)
  local(25, 0, 8, -half, () => tug(k))
  // Stacked gallery and lantern glazing on the solitary beacon.
  const cap = new T.ConeGeometry(0.5, 1, 28)
  add(new T.CylinderGeometry(1.33, 2.3, 16, 28), 30, 6, -6, 1, 1, 1, 0xf9f1df, 'cast')
  add(drum, 30, 12, -6, 3.13, 1.65, 3.13, oxide)
  add(drum, 30, 14, -6, 4.1, 0.37, 4.1, steel)
  add(drum, 30, 15, -6, 2.43, 2, 2.43, 0xffce7c)
  add(cap, 30, 16.48, -6, 3.64, 1.46, 3.64, oxide)
  for (const v of [14.63, 15.14])
    add(new T.TorusGeometry(1.94, 0.043, 4, 24), 30, v, -6, 1, 1, 1, steel, 'grain', 0, -half)
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    box(30 + 1.94 * Math.cos(a), 14.58, -6 + 1.94 * Math.sin(a), 0.056, 1.17, 0.056, steel)
    if (i % 2 === 0)
      box(30 + 1.19 * Math.cos(a), 15, -6 + 1.19 * Math.sin(a), 0.096, 2, 0.096, steel)
  }
  pipe([30, 17, -6], [30, 18.25, -6], 0.057, steel)
  for (let i = 0; i < 3; i++) {
    const x = 28.05 + 0.159 * i,
      y = 4.35 + i * 2.7
    box(x, y, -6, 0.17, 1.16, 0.66, steel)
    box(x - 0.09, y, -6, 0.05, 0.91, 0.39, 0x5d8391)
  }
  const rock = new T.DodecahedronGeometry(0.5)
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.1
    add(
      rock,
      30 + Math.sin(a) * r,
      0.63,
      -6 + Math.cos(a) * r,
      4.31,
      5 - r * 0.7,
      3.72,
      0x756f60,
      'far',
      a,
    )
  }
}

export function controlRoom(k) {
  const { box, pipe, label } = k
  gallery(k, -7, 4.76, -19.16, 9.85)
  box(-7, 6.34, -19.46, 8.97, 1.12, 0.13, 0x276073, 'steel')
  label(-7, 6.36, -19.385, 6.39, 0.92, 'SPILLWAY', paint)
  for (const s of both) {
    for (let j = 0; j < 4; j++)
      box(
        -7 + s * (3.57 + j * 0.18),
        6.34,
        -19.377,
        0.092,
        0.66,
        0.041,
        paint,
        'grain',
        0,
        0,
        -0.28,
      )
    box(-7 + s * 4.9, 5.68, -19.34, 0.17, 2.67, 0.17, steel)
    for (let j = 0; j < 5; j++) box(-7 + s * 4.61, 7.65, -24.1 + j, 0.112, 1.21, 0.087, zinc)
  }
  box(-7, 7.89, -19.51, 9.29, 0.048, 0.058, zinc)
  box(-4.21, 8.91, -22, 2.74, 1.07, 2.02, 0x9babae, 'steel')
  for (let j = 0; j < 6; j++) box(-4.21, 8.56 + 0.13 * j, -20.96, 2.33, 0.064, 0.09, steel)
  for (const x of [5, 9.3]) {
    const h = x === 5 ? 11.5 : 13
    for (let y = 6; y < h; y += 0.37) box(x + 0.52, y, -22.23, 0.55, 0.048, 0.053, zinc)
    for (const s of both)
      box(x + 0.52 + s * 0.25, (h + 6.8) * 0.5, -22.23, 0.045, h - 5.2, 0.074, steel)
    pipe([x + 1.23, 6.17, -22.33], [x + 1.23, h - 0.4, -22.33], 0.102, oxide)
    for (const y of [7.5, 9.05, h - 0.63]) box(x + 1.23, y, -22.33, 0.29, 0.14, 0.29, steel)
  }
  for (const x of [2.29, 11.68]) {
    box(x, 3, -21.65, 0.35, 6, 0.52, steel)
    pipe([x, 4.1, -21.65], [x + (x < 5 ? 1.98 : -1.98), 5.9, -21.65], 0.127, steel)
  }
}

function waterTower(k) {
  const { box, pipe, add, label } = k
  const brown = 0x76503e
  for (const s of both) {
    for (const end of both) {
      box(s * 1.86, 4.56, end * 1.86, 0.36, 9.12, 0.36, brown, 'oak')
      for (const v of [1.65, 5.15]) {
        pipe([s * 1.86, v, end * 1.86], [s * 1.86, v + 3.47, -end * 1.86], 0.113, brown, 'oak')
        pipe([s * 1.86, v, end * 1.86], [-s * 1.86, v + 3.47, end * 1.86], 0.113, brown, 'oak')
      }
    }
    for (const v of [5.15, 8.74]) {
      box(s * 1.87, v, 0, 0.47, 0.29, 4.4, steel)
      box(0, v, s * 1.87, 4.4, 0.29, 0.47, steel)
    }
  }
  box(0, 9.2, 0, 6.49, 0.44, 6.49, brown, 'oak')
  add(drum, 0, 11.78, 0, 5.82, 4.81, 5.82, 0xb97749, 'oak')
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    box(2.9 * Math.cos(a), 11.78, 2.9 * Math.sin(a), 0.043, 4.8, 0.043, brown)
  }
  for (const y of [9.56, 10.26, 10.96, 12.74, 13.49, 14.06])
    add(drum, 0, y, 0, 5.94, 0.105, 5.94, steel)
  const cap = new T.ConeGeometry(0.5, 1, 24)
  add(cap, 0, 15.05, 0, 6.76, 1.81, 6.76, steel)
  add(cap, 0, 15.25, 0, 6.7, 1.82, 6.7, snow)
  box(0, 16.22, 0, 0.65, 0.75, 0.65, brown)
  add(cap, 0, 16.76, 0, 1.31, 0.46, 1.31, snow)
  box(0, 11.85, 2.95, 4.6, 1.47, 0.11, paint)
  label(0, 11.88, 3.02, 4.23, 1.16, 'NORTH PASS', steel)
  pipe([0, 1, 0], [0, 9.6, 0], 0.34, steel)
  for (const s of both) box(-2.7 + s * 0.26, 8, 3.13, 0.055, 11.6, 0.054, steel)
  for (let j = 0; j < 30; j++) box(-2.7, 2.41 + j * 0.38, 3.13, 0.56, 0.052, 0.052, zinc)
  gallery(k, 0, 9.29, 3.64, 6.4, steel)
}

// Sagging lift line. Place cabin grips directly on the sampled spans.
function cableway(k) {
  const { pipe, box, add, local } = k
  for (const x of [-26, 10, 46]) {
    for (const s of both) {
      pipe([x, 0, s * 2.6], [x, 15, s * 0.64], 0.22, steel)
      for (let i = 0; i < 5; i++)
        pipe(
          [x, i * 3, s * (2.6 - i * 0.392)],
          [x, i * 3 + 3, -s * (2.208 - i * 0.392)],
          0.107,
          steel,
        )
      box(x, 14.74, s * 1.41, 0.31, 0.38, 2.74, steel)
      box(x, 14.98, s * 2.54, 3.12, 0.17, 0.69, oxide)
      for (let i = -1; i <= 1; i++)
        add(drum, x + i, 15.14, s * 2.54, 0.42, 0.28, 0.42, steel, 'grain', 0, half)
    }
    box(x, 16.07, 0, 0.1, 2.34, 0.12, steel)
    box(x, 16.41, 0, 0.19, 0.084, 3.14, steel)
  }
  for (const z of [-2.54, 2.54]) {
    // Continue beyond the towers into the distant tree line.
    pipe([-26, 15.35, z], [-67, 6.4, z], 0.042, steel)
    pipe([46, 15.35, z], [81, 11, z], 0.042, steel)
    for (const x of [-26, 10]) {
      const height = (i) => 15.35 - 1.87 * Math.sin((i * Math.PI) / 12)
      for (let i = 0; i < 12; i++)
        pipe([x + i * 3, height(i), z], [x + i * 3 + 3, height(i + 1), z], 0.042, steel)
      const at = z < 0 ? 3 : 7
      local(x + at * 3, height(at), z, 0, () => {
        box(0, 0, 0, 1.04, 0.23, 0.29, shadow)
        pipe([-0.3, 0, 0], [0.4, -0.65, 0], 0.087, steel)
        pipe([0.4, -0.65, 0], [0, -1.46, 0], 0.097, steel)
        // Curved cabin corners, panoramic panes and contrasting belly stripe.
        const shell = new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, Math.PI / 8)
        for (const [y, w, h, c] of [
          [-1.47, 3.68, 0.29, snow],
          [-2.32, 3.55, 1.49, 0x233e4d],
          [-3.42, 3.52, 0.82, 0xe3381f],
          [-3.04, 3.57, 0.12, paint],
          [-3.87, 3.12, 0.16, steel],
        ])
          add(shell, 0, y, 0, w, h, w * 0.74, c)
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) * Math.PI) / 4
          box(1.74 * Math.cos(a), -2.31, 1.29 * Math.sin(a), 0.107, 1.52, 0.111, oxide)
        }
        for (const s of both) {
          box(0, -2.31, s * 1.21, 0.087, 1.52, 0.079, zinc)
          box(0, -3.44, s * 1.22, 0.78, 0.094, 0.06, paint)
        }
      })
    }
  }
}

export function clock({ add, box }, x, y, z) {
  for (const [size, offset, tint] of [
    [1.99, 0, shadow],
    [1.82, 0.025, paint],
  ])
    add(disk, x, y, z + offset, size, size, 1, tint)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    box(
      x + 0.78 * Math.sin(a),
      y + 0.78 * Math.cos(a),
      z + 0.053,
      0.058,
      0.166,
      0.044,
      steel,
      'grain',
      0,
      0,
      -a,
    )
  }
  for (const [angle, len] of [
    [1.07, 0.51],
    [-0.69, 0.71],
  ])
    box(
      x + len * 0.5 * Math.sin(angle),
      y + len * 0.5 * Math.cos(angle),
      z + 0.08,
      0.076,
      len,
      0.06,
      shadow,
      'grain',
      0,
      0,
      -angle,
    )
  add(disk, x, y, z + 0.123, 0.19, 0.19, 1, oxide)
}

// Gabled depot outside the east platform. Set into a concrete podium and
// skirted with snow-covered lean-tos along the window bays.
function depot(k) {
  const { box, label, pipe } = k
  box(0, 2.5, 0, 10.6, 5, 8, 0x7d8384, 'cast')
  box(0, 7.21, 0, 10.6, 4.43, 8, wood, 'oak')
  for (let i = 0; i < 12; i++) box(0, 9.54 + i * 0.26, 0, 10.65 - i * 0.87, 0.263, 8, wood, 'oak')
  for (const s of both) {
    box(s * 2.95, 10.86, 0, 6.95, 0.37, 9.44, steel, 'grain', 0, 0, -s * 0.535)
    box(s * 2.95, 11.14, 0, 6.95, 0.24, 9.44, snow, 'grain', 0, 0, -s * 0.535)
    pipe([s * 5.22, 9.23, 4.14], [0, 12.41, 4.14], 0.135, paint)
    for (const x of [1.55, 3.89]) {
      box(x * s, 7.74, 4.08, 1.96, 1.97, 0.14, shadow)
      for (const col of both)
        for (const row of both)
          box(
            x * s + col * 0.45,
            7.74 + row * 0.45,
            4.18,
            0.82,
            0.81,
            0.078,
            col === row ? 0xeebf86 : 0xb38e69,
          )
      box(x * s, 6.74, 4.18, 2.12, 0.12, 0.34, paint)
    }
  }
  box(0, 9.21, 4.15, 11.01, 0.18, 0.29, paint)
  box(0, 5.94, 4.12, 10.62, 0.91, 0.28, 0x25405b)
  box(0, 5.88, 5.29, 7.27, 0.91, 0.111, 0x25405b)
  label(0, 5.88, 5.35, 6.11, 0.74, 'FREIGHT OFFICE')
  for (let i = -5; i <= 5; i += 2) box(i, 7.5, 4.1, 0.18, 4.9, 0.23, 0x72432d, 'oak')
  box(3, 11.9, -1.31, 1.21, 3.67, 1.07, oxide, 'cast')
  box(3, 13.63, -1.31, 1.44, 0.26, 1.36, steel)
  box(3, 13.84, -1.31, 1.47, 0.19, 1.42, snow)
  clock(k, 0, 10.39, 4.32)
  gallery(k, 0, 5.2, 4.73, 10.77, steel)
  for (const s of both) {
    box(s * 10.47, 4.27, 0.26, 10.25, 8.54, 7.23, 0x87543d, 'oak')
    box(s * 10.47, 8.55, 0.26, 10.58, 0.29, 8.21, steel, 'grain', 0, 0.09)
    box(s * 10.47, 8.78, 0.26, 10.6, 0.16, 8.22, snow, 'grain', 0, 0.09)
    for (let j = 0; j < 7; j++) {
      const x = s * (6.1 + j * 1.44)
      box(x, 6.73, 3.91, 1.22, 1.83, 0.16, steel)
      box(x, 6.73, 4.01, 1, 1.55, 0.05, j % 3 === 0 ? 0xf2c588 : 0x49636f)
      box(x, 6.84, 4.06, 1.2, 0.084, 0.076, wood)
    }
  }
}

export function alpine(k) {
  k.local(8, 0, -30, 0, () => waterTower(k))
  k.local(-25, 0, 0, Math.PI / 2, () => cableway(k))
  k.local(24, 0, 0, -Math.PI / 2, () => depot(k))
}

export function signalBox(k) {
  const { box, pipe } = k
  gallery(k, -9, 6.65, -24.36, 10.25, steel)
  for (let i = 0; i < 9; i++)
    box(-9, 9.77 + i * 0.18, -28, 10.27 - 1.11 * i, 0.19, 6.6, wood, 'oak')
  box(-9, 8.97, -24.62, 10.27, 0.092, 0.112, paint)
  for (const x of [-13, -11, -9, -7, -5]) {
    box(x, 5.41, -24.88, 1.41, 1.7, 0.32, steel)
    box(x, 5.42, -24.69, 1.2, 1.43, 0.076, 0xe4bd84)
    box(x, 5.42, -24.61, 0.077, 1.52, 0.081, steel)
    box(x, 5.43, -24.61, 1.26, 0.077, 0.081, steel)
    box(x, 10.16 - Math.abs(x + 9) * 0.14, -24.57, 0.16, 1.41 - Math.abs(x + 9) * 0.28, 0.25, paint)
  }
  for (const s of both) {
    pipe([-9 + s * 5.16, 9.55, -24.52], [-9, 11.27, -24.52], 0.093, paint)
    for (let j = 0; j < 6; j++) box(-9 + s * 5.17, 8.17, -30.82 + j * 1.14, 0.1, 2.66, 0.09, paint)
  }
  box(-11.85, 11.16, -29.2, 0.84, 2.87, 0.86, oxide, 'cast')
  box(-11.85, 12.58, -29.2, 1.04, 0.21, 1.07, snow)
}

export { treeLine } from './forest.js'

export function serviceWall(k, rail, side, span, h, tint) {
  const { box, pipe, label, add } = k
  if (side) {
    // Small electrical enclosures and round dog wheels, backed onto the wall.
    for (const u of [-12, -4, 4, 12]) {
      const y = rail ? h - 0.57 : 2.47
      box(u, y, 0.479, 0.22, 0.14, 0.028, shadow)
      for (const s of both) box(u + s * 0.093, y - 0.19, 0.474, 0.073, 0.053, 0.013, ochre)
      if (!rail) {
        const wheel = new T.TorusGeometry(0.192, 0.026, 6, 20)
        add(wheel, u, 1.84, 0.471, 1, 1, 1, oxide)
        for (let j = 0; j < 3; j++)
          box(u, 1.84, 0.47, 0.391, 0.022, 0.029, oxide, 'grain', 0, 0, (j * Math.PI) / 3)
        pipe([u, 1.84, 0.353], [u, 1.84, 0.509], 0.051, zinc)
      }
    }
    if (rail) {
      box(0, h + 0.019, 0, span, 0.063, 0.691, snow)
      // Platform tiles and amber safety band continue up to the ramps.
      for (let j = -22; j <= 22; j += 2) {
        box(j, 2.36, 0.309, 0.035, 4.62, 0.022, 0x7d827e)
        for (const y of [1.08, 2.71, 4.1]) box(j, y, 0.332, 0.113, 0.156, 0.029, zinc)
      }
      box(0, 3.19, 0.324, 16.1, 0.18, 0.022, ochre)
      for (const s of both) {
        const x = s * 5.9
        box(x, 3.63, 0.351, 2.68, 0.84, 0.041, steel)
        label(x, 3.64, 0.381, 2.39, 0.57, 'PLATFORM')
      }
    }
    return
  }
  for (const s of both) {
    // Personnel doors, lights and gutter leaders on the perimeter buildings.
    const x = s * (span * 0.5 - 3.16)
    box(x, 1.36, 0.317, 1.64, 2.72, 0.041, shadow)
    box(x, 1.32, 0.349, 1.46, 2.64, 0.036, tint, 'steel')
    box(x, 1.83, 0.382, 0.99, 0.81, 0.044, zinc)
    box(x, 1.83, 0.408, 0.87, 0.69, 0.035, 0x274555)
    box(x, 1.86, 0.429, 0.9, 0.038, 0.024, zinc)
    box(x, 1.03, 0.392, 1.23, 0.123, 0.047, shadow)
    box(x, 1.05, 0.42, 1.16, 0.066, 0.035, ochre)
    box(x, 0.24, 0.386, 1.29, 0.266, 0.034, zinc)
    box(x, 2.93, 0.374, 1.17, 0.193, 0.172, steel)
    box(x, 2.92, 0.469, 0.99, 0.11, 0.035, paint)
    label(x, 3.31, 0.322, 1.33, 0.337, rail ? 'STAFF' : 'MAINT.')
    for (const u of [s * 3.47, x + s * 1.57]) {
      pipe([u, 0.24, 0.348], [u, h - 0.14, 0.348], 0.064, zinc)
      for (const y of [0.66, 2.2, 3.56]) box(u, y, 0.36, 0.19, 0.073, 0.15, steel)
    }
    box(s * 2.28, 3.63, 0.401, 0.325, 0.156, 0.112, shadow)
    box(s * 2.28, 3.63, 0.465, 0.247, 0.093, 0.026, ochre)
  }
}

export function trackHardware({ box }) {
  for (const x of [5.45, 6.89]) {
    for (let j = 0; j < 75; j++) {
      const z = -23.7 + j * 0.64
      box(x, 0.013, z, 0.35, 0.017, 0.176, 0x493e35)
      for (const s of both) box(x + s * 0.132, 0.025, z, 0.058, 0.019, 0.084, steel)
    }
  }
  // A short recessed siding explains where the centre boxcar sits.
  for (const x of [-siding.center - siding.halfGauge, -siding.center + siding.halfGauge]) {
    box(x, 0.006, 12.52, 0.125, 0.011, 22.94, steel)
    box(x, 0.014, 12.52, 0.071, 0.008, 22.94, zinc)
  }
  for (let i = 0; i < 24; i++) {
    const z = 9.19 + i * 0.63
    box(-siding.center, 0.003, z, 2.23, 0.005, 0.166, 0x827467, 'oak')
  }
}
