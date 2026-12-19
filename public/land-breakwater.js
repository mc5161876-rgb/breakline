import { timberCrate } from './works-detail.js'

const yellow = 0xffbf36
const dark = 0x243743
const steel = 0x536976
const zinc = 0xb8c7c7
const white = 0xfff7da
const glass = 0x214054
const sides = [-1, 1]
const half = Math.PI / 2

// The freight runs in two directions. Work in the container's own frame,
// with its long side along X. Both doors fit inside the collision footprint.
function cargo(k, length, h, paint, title) {
  const { box, label, local } = k
  const end = length / 2
  box(0, h / 2, 0, length - 0.14, h - 0.06, 2.52, paint, 'steel')
  for (const dir of sides) {
    local(0, 0, 0, dir === 1 ? 0 : Math.PI, () => {
      // Rolled ribs with an enamel nameplate and corner castings.
      for (let x = -end + 0.34; x < end - 0.22; x += 0.29)
        box(x, h / 2, 1.26, 0.14, h - 0.22, 0.059, paint, 'steel')
      for (const y of [0.08, h - 0.08]) {
        box(0, y, 1.23, length - 0.12, 0.16, 0.14, paint, 'steel')
        for (const s of sides) {
          box(s * (end - 0.08), y, 1.22, 0.16, 0.16, 0.16, steel)
          box(s * (end - 0.08), y, 1.305, 0.082, 0.045, 0.013, dark)
          box(s * (end - 0.45), y, 1.304, 0.33, 0.066, 0.01, yellow)
        }
      }
      const band = Math.min(length - 1.4, 4.55)
      box(-0.14, 1.64, 1.288, band, 1.07, 0.02, paint, 'steel')
      label(0.24, 1.64, 1.302, band - 1.02, 0.93, title, white)
      for (let j = 0; j < 3; j++)
        box(
          -band / 2 + 0.13 + 0.17 * j,
          1.64,
          1.302,
          0.117,
          0.68,
          0.014,
          yellow,
          'grain',
          0,
          0,
          -0.29,
        )
      label(end - 0.82, 2.46, 1.3, 1.19, 0.18, 'BKU 407261', white)
      box(end - 0.38, 0.56, 1.299, 0.26, 0.26, 0.01, yellow, 'grain', 0, 0, 0.785)
      // Door gaskets, lock bars, handles and hinges.
      local(end, 0, 0, half, () => {
        box(0, h / 2, -0.057, 2.58, h - 0.14, 0.04, dark)
        for (const y of [0.08, h - 0.08]) box(0, y, -0.08, 2.3, 0.16, 0.16, paint, 'steel')
        for (const s of sides) {
          box(s * 1.21, h / 2, -0.08, 0.18, h - 0.32, 0.16, paint, 'steel')
          box(s * 0.56, h / 2, -0.034, 1.07, h - 0.42, 0.03, paint, 'steel')
          for (const y of [0.4, 1.3, 2.4]) box(s * 1.08, y, -0.006, 0.29, 0.09, 0.036, steel)
          for (const x of [0.19, 0.85]) {
            box(s * x, h / 2, 0, 0.042, h - 0.17, 0.041, zinc)
            box(s * (x - 0.1), 0.92, 0.028, 0.29, 0.061, 0.04, dark)
            for (const y of [0.42, 2.18]) box(s * x, y, 0.02, 0.1, 0.088, 0.03, zinc)
          }
        }
        label(0.52, 1.84, 0.001, 0.55, 0.2, '40 HC')
        box(-0.52, 1.67, 0, 0.39, 0.24, 0.021, yellow)
        label(-0.52, 1.67, 0.012, 0.32, 0.15, '2.9 M', dark)
      })
    })
  }
}

// A rail-mounted gantry across the berth. Only its uprights touch down,
// outside the seawalls. The spreader hangs above the travel lanes.
function gantry({ box, pipe, label }, trolley, mark) {
  const red = 0xe05a30
  for (const s of sides) {
    for (const t of sides) {
      const base = [s * 25, 1, t * 5.2]
      const head = [s * 24, 14, t * 1.3]
      pipe(base, head, 0.6, red)
      pipe(base, [s * 24, 14, -t * 1.3], 0.25, dark)
      pipe([s * 24, 14, t * 1.3], [s * 19, 20, t * 1.3], 0.28, red)
      pipe([s * 13, 14, t * 1.3], [s * 19, 20, t * 1.3], 0.28, red)
      for (const u of [3, 8, 28]) pipe([s * 19, 20, t * 1.3], [s * u, 14.6, t * 1.3], 0.058, dark)
      box(trolley + s * 2.86, 11.22, t * 0.8, 0.047, 3.74, 0.046, dark)
    }
    box(19 * s, 20, 0, 0.64, 0.61, 3.74, red)
    box(19 * s, 20.45, 0, 0.23, 0.35, 0.23, yellow)
    box(0, 14, s * 1.3, 57, 1.44, 0.68, red, 'steel')
    box(0, 13.36, s * 1.3, 57, 0.17, 0.99, dark)
    box(0, 14.7, s * 1.3, 57, 0.16, 0.96, white)
    box(0, 15.5, s * 1.6, 57, 0.05, 0.05, dark)
    for (let j = -28; j <= 28; j += 2) box(j, 15.12, s * 1.6, 0.049, 0.8, 0.049, dark)
    label(0, 14, s * 1.66, 8.7, 1.12, 'BREAKWATER', white, s < 0 ? Math.PI : 0)
    label(s * 15, 14, s * 1.66, 2.7, 1, mark, white, s < 0 ? Math.PI : 0)
  }
  for (let i = -27; i <= 27; i += 3) box(i, 14, 0, 0.31, 0.54, 2.6, red)
  box(trolley, 13.12, 0, 7, 0.68, 3.74, yellow)
  box(trolley, 9.21, 0, 6.6, 0.35, 2.1, yellow)
  for (const s of sides) {
    box(trolley + s * 3, 9, 0, 0.53, 0.39, 2.65, dark)
    box(trolley + 2, 11.75 + s * 0.93, 1.85, 2.4, 0.28, 2.08, yellow)
    for (const t of sides)
      box(trolley + 2 + s * 1.07, 11.75, 1.85 + t * 0.91, 0.1, 1.88, 0.1, yellow)
  }
  box(trolley + 2, 11.75, 1.85, 2.12, 1.7, 1.82, glass)
}

function perimeter(k, span, h, side, paint, mark) {
  const { box, label } = k
  const sill = side ? 3.96 : h
  box(0, sill / 2, 0, span, sill, 0.6, side ? 0xb8b7ad : paint, side ? 'cast' : 'steel')
  box(0, 0.23, 0.3, span, 0.46, 0.036, steel, 'cast')
  box(0, sill - 0.07, 0.31, span, 0.13, 0.065, yellow)
  box(0, h, 0, span, 0.12, 0.68, dark)
  if (side) {
    box(0, (sill + h) / 2, 0.22, span, h - sill, 0.04, 0x8cdadd, 'glass')
    for (let i = -span / 2; i <= span / 2; i += 2)
      box(i, (sill + h) / 2, 0.22, 0.1, h - sill, 0.15, dark)
    for (let i = -28; i <= 28; i += 8) {
      box(i, 2, 0.3, 0.45, 4, 0.075, steel)
      box(i, 2.2, 0.345, 0.74, 0.93, 0.055, dark)
      label(i, 2.2, 0.376, 0.58, 0.69, mark)
    }
    return
  }
  label(0, 2.3, 0.31, 5.55, 1.22, 'CUSTOMS')
  for (const s of sides) {
    box(s * 11, 1.81, 0.31, 6.53, 3.62, 0.036, dark)
    box(s * 11, 1.65, 0.34, 5.89, 3.3, 0.038, zinc, 'steel')
    for (let j = 1; j < 18; j++) box(s * 11, j * 0.18, 0.36, 5.89, 0.02, 0.02, steel)
    for (const t of sides) box(s * 11 + t * 3.09, 1, 0.34, 0.27, 2, 0.043, yellow)
    label(s * 17, 2.22, 0.316, 3.5, 2.89, mark)
    box(s * 11, 6, -4.6, 17.75, 4, 8.3, 0xd4d1bf, 'steel')
    box(s * 11, 6.11, -0.44, 17.21, 1.26, 0.099, glass)
    for (let i = -8; i <= 8; i++) box(s * 11 + i, 6.11, -0.39, 0.082, 1.28, 0.12, zinc)
    box(s * 11, 8.05, -4.6, 18, 0.23, 9.58, dark)
    box(s * 11, 8.93, -5.61, 6.12, 1.94, 3.15, steel)
    box(s * 11, 9.86, -5.61, 6.5, 0.21, 3.4, paint)
  }
}

export function breakwaterScenery(k, map) {
  const { box, label, local } = k
  for (const b of map.boxes) {
    const { x, y, z, w, d, h, material } = b
    const paint = material === 'clay' ? 0xc94e30 : 0x207391
    if (w > map.width || d === map.depth) {
      const side = d === map.depth
      const turn = side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0
      local(x, y, z, turn, () =>
        perimeter(k, side ? d : w, h, side, paint, (side ? x : z) > 0 ? '01' : '02'),
      )
    } else if (material === 'pale') {
      timberCrate(k, x, y, z, w, h, d)
    } else if (material === 'stone') {
      box(x, y + (h - 0.23) / 2, z, w, h - 0.23, d, 0xc3beb0, 'cast')
      box(x, y + 0.16, z, w + 0.034, 0.32, d + 0.034, steel, 'cast')
      box(x, y + h - 0.12, z, w + 0.039, 0.24, d + 0.039, dark, 'steel')
      for (let j = 0; j < 4; j++)
        local(x, y, z, j * half, () => {
          const width = j % 2 ? d : w
          const f = (j % 2 ? w : d) / 2
          for (let u = -width / 2 + 0.15; u < width / 2 - 0.1; u += 0.34)
            box(u, h - 0.12, f + 0.027, 0.153, 0.201, 0.019, yellow, 'grain', 0, 0, -0.46)
          if (width >= 3) label(0, 1.2, f + 0.008, 1.56, 0.44, 'QUAY', dark)
        })
    } else {
      local(x, y, z, w > d ? 0 : half, () => {
        cargo(k, Math.max(w, d), 2.85, paint, 'MARIS')
        if (h > 4) local(0, 2.85, 0, 0, () => cargo(k, d, 2.85, 0x374d5d, 'PACIFIC'))
      })
    }
  }
  for (const s of sides) {
    local(0, 0, s * 10.8, s < 0 ? 0 : Math.PI, () => gantry(k, -10, s < 0 ? '01' : '02'))
    // Faded tire tracks and painted stop bars mark the road past the stacks.
    for (const u of [-0.88, 0.88]) {
      box(7.6 * s + u, 0.003, 0, 0.072, 0.003, 57, yellow)
      box(7.6 * s + u * 0.66, 0.003, 0, 0.197, 0.003, 56, 0x9c9d95, 'slab')
    }
    for (let j = -28; j <= 28; j += 2) box(7.6 * s, 0.003, j, 0.085, 0.003, 1.1, white)
    local(0, 0, 0, s < 0 ? Math.PI : 0, () => {
      for (let j = 0; j < 13; j++)
        box(-4.96 + 0.65 * j, 0.008, 17.5, 0.31, 0.004, 1.12, yellow, 'grain', 0.42)
      label(-2.5, 0.01, 19, 3.52, 0.9, 'KEEP CLEAR', white, 0, -half)
      label(-3.5, 0.01, 25.89, 3.16, 1.75, s > 0 ? '01' : '02', white, 0, -half)
      for (const x of [-13, 13]) {
        box(x, 0.005, 25, 5.5, 0.004, 0.14, white)
        box(x, 0.005, 29, 5.5, 0.004, 0.14, white)
      }
      for (const x of [-1.5, 1.5]) box(x, 0.009, 0.94, 0.09, 0.004, 1.12, yellow)
      box(0, 0.009, 1.46, 3, 0.004, 0.09, yellow)
    })
  }
}
