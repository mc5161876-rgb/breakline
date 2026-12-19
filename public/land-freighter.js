import * as T from './three.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2,
  sides = [-1, 1],
  ink = 0x20313b,
  navy = 0x203d52,
  paper = 0xfff6d9,
  white = 0xeee9d9,
  zinc = 0x9eaeb2,
  amber = 0xf6af27,
  rust = 0xac472f,
  orange = 0xee5521
const buoy = new T.TorusGeometry(0.33, 0.092, 8, 24)
const disc = new T.CylinderGeometry(1, 1, 1, 18)
const globe = new T.SphereGeometry(1, 14, 9)
const loads = [
  ['KINTARO', 0xc4412a],
  ['SOLENT', 0x176783],
  ['OCEANIC', 0x137169],
  ['PORTLINE', 0x283e62],
  ['ALTAMAR', 0x9a442d],
]

// A continuous folded steel skin avoids open cracks between individual ribs.
function corrugation(n) {
  const p = [],
    idx = []
  for (let i = 0; i < n; i++) {
    for (const [dx, z] of [
      [0, 0],
      [0.38, 0],
      [0.54, 0.064],
      [0.84, 0.064],
      [1, 0],
    ]) {
      const x = (i + dx) / n - 0.5,
        j = p.length / 3
      p.push(x, -0.5, z, x, 0.5, z)
      if (dx) idx.push(j - 2, j, j - 1, j, j + 1, j - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function container(k, w, load, skin) {
  const { box, add, local, label } = k,
    [name, paint] = load,
    end = w / 2
  box(0, 1.31, 0, w - 0.13, 2.6, 2.326, paint, 'steel')
  add(skin, 0, 2.607, 0, w - 0.22, 2.28, 0.21, paint, 'steel', 0, -half)
  for (const s of sides)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      add(skin, 0, 1.31, 1.165, w - 0.24, 2.39, 1, paint, 'steel')
      for (const y of [0.073, 2.547]) {
        box(0, y, 1.18, w, 0.126, 0.13, paint, 'steel')
        for (const a of sides) {
          box(a * (end - 0.075), y, 1.166, 0.15, 0.146, 0.158, ink, 'steel')
          box(a * (end - 0.075), y, 1.248, 0.08, 0.05, 0.008, zinc)
          box(a * (end - 0.4), y, 1.25, 0.34, 0.062, 0.01, amber)
        }
      }
      box(0, 1.54, 1.229, 3.65, 0.92, 0.012, paint, 'steel')
      label(0.34, 1.57, 1.242, 2.76, 0.68, name, paper)
      for (let j = 0; j < 3; j++)
        box(
          -1.64 + 0.16 * j,
          1.57,
          1.245,
          0.113,
          0.56,
          0.014,
          j === 2 ? paper : amber,
          'grain',
          0,
          0,
          -0.31,
        )
      box(end - 0.87, 2.21, 1.231, 1.19, 0.33, 0.018, ink)
      label(end - 0.87, 2.21, 1.243, 1, 0.21, 'FCRU 621054', paper)
      box(end - 0.45, 0.47, 1.24, 0.32, 0.32, 0.018, amber, 'grain', 0, 0, 0.785)
      label(end - 0.45, 0.47, 1.252, 0.19, 0.16, 'III', ink)
      // Door gaskets, pressed panels, rotating latch bars and customs seals.
      local(end, 0, 0, half, () => {
        box(0, 1.31, -0.052, 2.44, 2.56, 0.061, ink)
        for (const a of sides) {
          box(a * 0.568, 1.31, -0.03, 1.09, 2.34, 0.036, paint, 'steel')
          box(a * 1.174, 1.31, -0.055, 0.126, 2.39, 0.13, paint, 'steel')
          for (const y of [0.36, 1.32, 2.26]) {
            box(a * 0.59, y, -0.004, 0.92, 0.23, 0.027, paint, 'steel')
            box(a * 1.096, y, 0.018, 0.228, 0.128, 0.046, zinc, 'steel')
            box(a * 1.15, y, 0.044, 0.07, 0.17, 0.048, ink)
          }
          for (const d of [0.154, 0.906]) {
            box(a * d, 1.31, 0.044, 0.055, 2.36, 0.051, zinc, 'steel')
            for (const y of [0.27, 1.13, 2.3]) box(a * d, y, 0.059, 0.11, 0.085, 0.063, ink)
            box(
              a * (d + 0.146 * (d > 0.5 ? -1 : 1)),
              0.89,
              0.099,
              0.34,
              0.068,
              0.064,
              zinc,
              'steel',
            )
          }
        }
        for (const y of [0.078, 2.54]) box(0, y, -0.016, 2.22, 0.136, 0.076, paint, 'steel')
        label(0.515, 1.89, 0.002, 0.52, 0.18, '22 G1', paper)
        label(0.515, 1.63, 0.002, 0.58, 0.15, '30 480 KG', paper)
        box(-0.53, 1.71, 0.012, 0.411, 0.239, 0.033, amber)
        for (let i = 0; i < 7; i++)
          box(-0.68 + i * 0.05, 1.71, 0.034, 0.017 + 0.012 * (i % 2), 0.14, 0.012, ink)
      })
    })
}

function guard(k, length, life) {
  const { box, add } = k
  box(0, 0.13, 0, length, 0.26, 0.6, navy, 'steel')
  box(0, 0.27, 0.249, length, 0.062, 0.093, amber)
  for (const y of [0.59, 0.95, 1.293]) box(0, y, 0.203, length, 0.088, 0.095, white, 'steel')
  // Outboard lifeline above eye level. A running jump off a crate can
  // clear the waist rail, but it cannot clear this upper cable.
  if (life) box(0, 1.92, 0, length, 0.04, 0.045, ink, 'steel')
  const n = Math.ceil(length / 1.95)
  for (let i = 0; i <= n; i++) {
    const x = length * (i / n - 0.5)
    box(x, 0.72, 0.19, 0.082, 1.16, 0.11, white, 'steel')
    box(x, 0.28, 0.17, 0.14, 0.29, 0.18, zinc, 'steel')
    if (life) k.pipe([x, 1.235, 0.19], [x, 1.925, 0], 0.027, zinc, 'steel')
    if (life && i % 6 === 2) {
      add(buoy, x, 0.846, 0.299, 1, 1, 1, orange)
      for (const s of sides) {
        box(x + s * 0.33, 0.846, 0.31, 0.18, 0.117, 0.17, paper)
        box(x, 0.846 + s * 0.33, 0.31, 0.117, 0.18, 0.17, paper)
      }
    }
  }
}

function deck(k) {
  const { box, local, pipe, label, add } = k
  box(0, -2, 0, 29.2, 3.96, 55.2, navy, 'steel')
  // Painted hatch covers with anti-slip channels, tie-down sockets and safe walkways.
  for (let row = -4; row <= 4; row++) {
    const z = row * 6
    for (let j = -2; j <= 2; j++) {
      const x = 5.6 * j
      box(x, -0.06, z, 5.58, 0.12, 5.977, (j + row) % 2 ? 0x567875 : 0x5d7773, 'steel')
      for (const s of sides) {
        box(x, 0.003, z + s * 2.912, 5.49, 0.008, 0.042, 0x344b50, 'steel')
        for (const a of sides) {
          const u = x + a * 2.57,
            v = z + s * 2.73
          box(u, 0.009, v, 0.201, 0.018, 0.145, zinc, 'steel')
          box(u, 0.02, v, 0.093, 0.012, 0.078, ink)
        }
      }
    }
    for (const s of sides) {
      box(s * 11.54, 0.005, z, 0.099, 0.013, 5.93, amber)
      box(s * 11.72, 0.005, z, 0.042, 0.013, 5.93, paper)
      box(s * 13.55, 0.005, z, 0.088, 0.013, 5.92, paper)
      for (let i = 0; i < 5; i++) box(s * 3.34, 0.005, z - 2.3 + i * 1.2, 0.089, 0.011, 0.75, white)
      label(s * 12.57, 0.014, z, 1.32, 0.41, 'KEEP CLEAR', paper, s > 0 ? 0 : Math.PI, -half)
    }
  }
  for (const s of sides) {
    local(0, 0, 24.95 * s, s > 0 ? 0 : Math.PI, () => {
      box(0, 0.006, 0.56, 10.5, 0.013, 0.09, amber)
      label(0, 0.015, -0.57, 3.38, 0.91, s > 0 ? 'AFT  06' : 'FWD  01', paper, 0, -half)
      for (const a of sides)
        for (let j = 0; j < 6; j++)
          box(a * (2.46 + j * 0.45), 0.009, -0.55, 0.21, 0.014, 0.92, amber, 'grain', 0.41)
    })
  }
  // Rounded foredeck beyond the playing rails, hawse posts and jackstaff.
  add(disc, 0, -2, -27.3, 14.36, 3.76, 7.67, navy, 'steel')
  add(disc, 0, -0.08, -27.3, 14.35, 0.15, 7.66, 0x48716f, 'steel')
  for (const a of sides)
    for (const i of [4, 8]) {
      add(disc, a * i, 0.5, -31, 0.48, 0.98, 0.48, ink, 'steel')
      add(disc, a * i, 1, -31, 0.575, 0.1, 0.575, zinc, 'steel')
    }
  pipe([0, 0, -34], [0, 4.26, -34], 0.083, white)
  for (const s of sides) pipe([s * 3.7, 0.08, -33], [0, 3.45, -34], 0.034, ink)
  box(0, 4.25, -34, 0.22, 0.31, 0.22, new T.Color(4, 1, 0.14), 'far')
}

function locker(k, w, h, d) {
  const { box, label, local } = k
  box(0, h / 2, 0, w, h, d, 0x788b90, 'steel')
  for (const s of sides)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const z = d / 2
      for (const a of sides) {
        box(a * w * 0.272, h / 2, z, w * 0.415, h - 0.21, 0.07, ink)
        box(a * w * 0.272, h / 2, z + 0.027, w * 0.402, h - 0.25, 0.052, white, 'steel')
        for (let j = 0; j < 7; j++)
          box(a * w * 0.272, 1.28 + j * 0.085, z + 0.071, w * 0.31, 0.041, 0.051, navy)
        box(a * 0.345, 0.89, z + 0.065, 0.057, 0.26, 0.069, ink)
      }
      box(0, 0.24, z + 0.088, w - 0.08, 0.12, 0.04, amber)
      label(0.82, 0.82, z + 0.063, 0.56, 0.2, '440 V', ink)
    })
}
// Two offset luffing cranes reach over the holds, their suspended blocks
// high enough to leave a clear line between the tall container stacks.
function crane(k) {
  const { box, pipe, add, local } = k
  box(0, 4.75, 0, 2.32, 9.5, 2.5, amber, 'steel')
  for (const y of [0.12, 0.86, 4.96, 8.9]) box(0, y, 0, 2.4, 0.2, 2.57, ink, 'steel')
  for (const a of sides) {
    box(a * 0.32, 4.84, 1.34, 0.054, 9.35, 0.074, ink)
    box(a * 1.15, 4.84, 0, 0.084, 9.24, 0.41, orange)
  }
  for (let j = 0; j < 25; j++) box(0, 0.32 + j * 0.38, 1.347, 0.67, 0.049, 0.057, zinc)
  for (let j = 0; j < 6; j++)
    box(-1.171, 1.42, 0.92 - j * 0.38, 0.043, 0.77, 0.17, ink, 'steel', 0, -0.43)
  add(disc, 0, 9.95, 0, 1.24, 0.9, 1.24, ink, 'steel')
  local(0, 0, 0, -0.38, () => {
    box(0.77, 11.42, 0, 5.7, 2.2, 3.2, amber, 'steel')
    box(0.17, 10.52, 0, 6.89, 0.31, 3.64, orange, 'steel')
    box(-2.71, 11.54, 0, 1.16, 1.78, 2.94, navy, 'steel')
    box(-2.74, 12.56, 0, 1.46, 0.23, 3.16, amber, 'steel')
    for (const a of sides) {
      for (let j = 0; j < 10; j++) box(1.76 + j * 0.15, 11.63, a * 1.605, 0.072, 0.89, 0.08, ink)
      pipe([2.86, 12.35, 1.26 * a], [0.63, 16.9, 0.75 * a], 0.176, orange)
      pipe([-0.89, 12.35, 1.26 * a], [0.63, 16.9, 0.75 * a], 0.154, orange)
      pipe([0.63, 16.9, 0.75 * a], [-16.92, 13.94, 0.75 * a], 0.052, ink)
      for (const top of [0, 1])
        pipe([-1, 11.33 + top, 0.91 * a], [-17, 13 + top, 0.61 * a], 0.145, amber, 'steel')
      for (let j = 0; j < 16; j++)
        pipe(
          [-1 - j, 11.33 + j * 0.104 + (j % 2), a * (0.91 - j * 0.018)],
          [-2 - j, 11.43 + j * 0.104 + (1 - (j % 2)), a * (0.89 - j * 0.018)],
          0.068,
          orange,
        )
      pipe([-16.55, 13, 0.55 * a], [-16.55, 7.91, 0.55 * a], 0.038, ink)
    }
    box(0.63, 16.89, 0, 0.44, 0.44, 1.89, orange)
    box(-16.81, 13.46, 0, 1.14, 1.18, 1.46, amber, 'steel')
    box(-16.55, 7.91, 0, 0.65, 0.82, 1.38, amber, 'steel')
    add(buoy, -16.55, 7.24, 0, 1, 1.09, 1, ink, 'steel')
  })
}

function bridge(k) {
  const { box, local, label, add, pipe } = k
  local(0, 0, 28.4, Math.PI, () => {
    box(0, -2, -2.93, 29.2, 3.94, 6.12, navy, 'steel')
    box(0, 4.8, -2.76, 16, 9.6, 5.45, white, 'steel')
    box(0, 1.26, 0, 16, 2.53, 0.16, navy, 'steel')
    for (const y of [3.12, 6.2, 9.28]) {
      box(0, y, -2.64, 17.31, 0.24, 6.65, zinc, 'steel')
      box(0, y, 0.69, 17.4, 0.21, 0.08, navy)
      local(0, y, 0.59, 0, () => guard(k, 17.3, false))
      for (let i = -5; i <= 5; i++) {
        box(i * 1.37, y - 1.26, 0.013, 0.86, 0.96, 0.15, zinc)
        box(i * 1.37, y - 1.26, 0.102, 0.71, 0.82, 0.045, ink, 'steel')
        box(i * 1.37, y - 0.76, 0.126, 0.95, 0.068, 0.29, white)
      }
    }
    box(0, 10.79, -2.24, 21.28, 2.68, 6.51, white, 'steel')
    box(0, 11.17, 1.062, 21.31, 1.67, 0.27, 0x172f40, 'steel')
    for (let j = -9; j <= 9; j++) box(1.165 * j, 11.17, 1.225, 0.119, 1.72, 0.146, zinc)
    box(0, 12.18, -2.25, 22.42, 0.43, 7.94, white, 'steel')
    box(0, 12.03, 1.78, 22.44, 0.125, 0.097, orange)
    box(0, 7.82, 0.42, 8.98, 1.64, 0.22, navy, 'steel')
    label(0, 7.82, 0.539, 7.51, 1.13, 'SILVER  CAPE', paper)
    for (const s of sides) {
      box(12.44 * s, 5.21, -2.6, 2.15, 3.2, 2.84, orange, 'steel')
      for (const a of sides) box(12.44 * s + a * 0.85, 1.97, -2.6, 0.2, 3.94, 2.58, white)
      box(12.44 * s, 5.66, -1.17, 2.13, 0.44, 0.044, navy)
      box(5.39 * s, 14, -3.1, 2.64, 4.8, 2.93, rust, 'steel')
      box(5.39 * s, 16.23, -3.1, 2.69, 1.02, 3.01, ink)
      box(5.39 * s, 14.5, -1.62, 2.65, 0.57, 0.053, white)
      pipe([2.3 * s, 12.41, 0.04], [0, 18.54, 0.04], 0.112, white)
      pipe([8.4 * s, 12.35, 0], [8.4 * s, 16.84, 0], 0.045, ink)
      add(globe, 3.41 * s, 13.44, 0, 0.91, 1.02, 0.91, paper)
      box(3.41 * s, 12.76, 0, 0.94, 0.89, 0.94, white)
    }
    box(0, 16.2, 0, 0.29, 7.84, 0.31, white)
    for (const y of [15.26, 17.31, 19.14]) box(0, y, 0, 5.6, 0.177, 0.42, white)
    add(globe, 0, 20.12, 0, 0.168, 0.23, 0.168, new T.Color(4, 0.12, 0.011), 'far')
  })
}

export function freighterScenery(k, map) {
  const { local } = k
  deck(k)
  bridge(k)
  const skins = new Map()
  let count = 0
  for (const b of map.boxes) {
    const { x, z, w, h, d, material } = b
    if (material === 'rail')
      local(x, 0, z, x ? -half * Math.sign(x) : z > 0 ? Math.PI : 0, () =>
        guard(k, Math.max(w, d), true),
      )
    if (material === 'pale') timberCrate(k, x, 0, z, w, h, d)
    if (material === 'locker') local(x, 0, z, 0, () => locker(k, w, h, d))
    if (material === 'crane') local(x, 0, z, x > 0 ? 0 : Math.PI, () => crane(k))
    if (material === 'cargo') {
      const length = Math.max(w, d),
        n = Math.round(length / 0.325)
      if (!skins.has(n)) skins.set(n, corrugation(n))
      for (let i = 0; i < Math.round(h / 2.62); i++)
        local(x, i * 2.62, z, d > w ? half : 0, () =>
          container(k, length, loads[count++ % loads.length], skins.get(n)),
        )
    }
  }
}
