import * as T from './three.js'
import { timberCrate } from './works-detail.js'

const right = Math.PI / 2
const coal = 0x342f30,
  steel = 0x4e5657,
  zinc = 0x9c9f96,
  iron = 0x793f28
const clay = 0xc94921,
  amber = 0xffa62a,
  ivory = 0xffedcb,
  teal = 0x13777c
const cement = 0xc7a57e
const signs = [-1, 1]

// The two grey support plinths continue through the deck into the
// distillation columns. The contact faces remain square at player height.
function column({ local, box, label, pipe }, { x, y, z, w, h, d }, tint, name) {
  local(x, y, z, 0, () => {
    box(0, 1.39, 0, w, 2.78, d, tint, 'steel')
    box(0, 0.19, 0, w + 0.05, 0.38, d + 0.05, coal, 'steel')
    box(0, 2.67, 0, w + 0.05, 0.22, d + 0.05, steel, 'steel')
    pipe([0, 2.76, 0], [0, h, 0], 1.18, amber, 'steel')
    for (const level of [2.84, 3.05, 4.93, 5.15, 7.33, 7.68])
      pipe([0, level - 0.05, 0], [0, level + 0.05, 0], 1.23, level === 5.15 ? ivory : iron, 'steel')
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, i * right, () => {
        const f = d / 2
        for (const side of signs) {
          box(side * 1.11, 1.48, f, 0.12, 2.24, 0.065, iron, 'steel')
          for (const a of [0.52, 1.48, 2.45])
            box(side * 1.11, a, f + 0.04, 0.061, 0.061, 0.035, zinc)
        }
        box(0, 2.29, f, 1.88, 0.32, 0.05, coal, 'steel')
        for (let n = -4; n <= 4; n++)
          box(n * 0.2, 2.29, f + 0.028, 0.101, 0.282, 0.009, amber, 'grain', 0, 0, -0.5)
        if (i % 2 === 0) {
          label(0, 1.44, f + 0.007, 1.6, 1.06, name)
          label(0, 0.7, f + 0.007, 1.33, 0.24, 'PRESSURE')
        } else {
          box(0, 1.23, f, 1.6, 1.34, 0.06, coal, 'steel')
          for (let j = 0; j < 9; j++)
            box(0, 0.67 + j * 0.14, f + 0.04, 1.55, 0.051, 0.075, steel, 'steel', 0, -0.3)
        }
        const outer = 1.235
        for (const side of signs) {
          pipe([side * 0.58, 2.7, 1.105], [side * 0.58, h, 1.105], 0.07, coal)
          pipe([side * 0.58, h, 1.105], [side * 0.58, h, 0.68], 0.07, coal)
          box(side * 1.18, h - 0.38, outer, 0.095, 0.9, 0.095, iron, 'steel')
        }
        if (i % 2 === 0) {
          box(0, 4.05, 1.15, 1.71, 1.13, 0.135, coal, 'steel')
          label(0, 4.05, 1.22, 1.56, 0.59, 'FLARE')
        } else {
          for (const side of signs) box(side * 0.36, 5.26, 1.19, 0.06, 5.1, 0.065, coal, 'steel')
          for (let j = 0; j < 16; j++) box(0, 2.91 + j * 0.309, 1.19, 0.76, 0.044, 0.062, zinc)
        }
        for (const level of [h - 0.66, h - 0.18])
          box(0, level, outer, 2.45, 0.072, 0.063, iron, 'steel')
      })
    box(0, h - 0.89, 0, 2.63, 0.11, 2.63, steel, 'steel')
    pipe([0, h, 0], [0, h + 0.092, 0], 1.02, coal, 'steel')
  })
}

function span({ box, local, label, pipe }, b) {
  const { w, h, d, y } = b
  box(0, y + h / 2, 0, w, h, d, steel, 'steel')
  for (let x = -9; x <= 9; x++) {
    box(x, y + 0.072, 0, 0.085, 0.154, d + 0.06, coal, 'steel')
    box(x, y + h + 0.001, 0, 0.022, 0.004, d, coal)
  }
  for (const s of signs)
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      const f = d / 2
      box(0, y + 0.21, f, w, 0.34, 0.08, iron, 'steel')
      box(0, y + 0.406, f, w, 0.102, 0.104, amber, 'steel')
      box(0, y + 0.212, f + 0.045, 4.5, 0.4, 0.032, coal, 'steel')
      label(0, y + 0.215, f + 0.064, 3.5, 0.3, 'TRANSFER  /  04', ivory)
      for (let i = -18; i <= 18; i++) {
        if (Math.abs(i) >= 5)
          box(i * 0.5, y + 0.21, f + 0.046, 0.17, 0.3, 0.01, amber, 'grain', 0, 0, -0.5)
        box(i * 0.5, y + h + 0.008, f - 0.17, 0.26, 0.007, 0.14, amber, 'grain', 0.39)
      }
      for (const x of [-2, 2]) box(x, y + h + 0.009, 0.72, 0.062, 0.008, 1.3, ivory)
      box(0, y + h + 0.009, 1.45, 4, 0.008, 0.06, ivory)
      // Overhead lines are suspended above the entry, under the deck.
      for (const [z, r, tint] of [
        [0.66, 0.095, iron],
        [0.98, 0.15, clay],
        [1.28, 0.07, amber],
      ]) {
        pipe([-9.5, y - 0.18, z], [9.5, y - 0.18, z], r, tint, 'steel')
        for (let i = -8; i <= 8; i += 4)
          pipe([i - 0.065, y - 0.18, z], [i + 0.065, y - 0.18, z], r + 0.045, steel, 'steel')
      }
    })
}

// Corrugated compressor housings with replaceable radiator banks.
function compressor({ box, local, label }, b, tint) {
  const { x, z, w, h, d, y } = b
  local(x, y, z, 0, () => {
    box(0, h / 2, 0, w, h, d, tint, 'steel')
    box(0, h - 0.105, 0, w + 0.092, 0.21, d + 0.092, coal, 'steel')
    box(0, 0.18, 0, w + 0.04, 0.36, d + 0.04, steel, 'steel')
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, i * right, () => {
        const width = i % 2 ? d : w
        const f = (i % 2 ? w : d) / 2
        for (let u = -width / 2 + 0.09; u < width / 2; u += 0.21)
          box(u, h / 2 + 0.076, f, 0.057, h - 0.57, 0.042, tint, 'steel')
        for (const sign of signs)
          box(sign * (width / 2 - 0.067), h / 2, f, 0.119, h - 0.27, 0.092, iron, 'steel')
        const n = width > 3 ? 2 : 1
        for (let j = 0; j < n; j++) {
          const center = ((j - (n - 1) / 2) * width) / n
          const length = width / n - 0.47
          box(center, h * 0.58, f + 0.025, length, h * 0.52, 0.04, coal, 'steel')
          if (j === 0 && n === 2) {
            label(center, h * 0.62, f + 0.052, length * 0.83, 0.65, 'FLARE')
            label(center, h * 0.442, f + 0.052, length * 0.7, 0.214, 'COMPRESSION', amber)
          } else {
            for (let l = 0; l < 10; l++)
              box(
                center,
                h * (0.358 + l * 0.049),
                f + 0.063,
                length - 0.102,
                0.045,
                0.075,
                zinc,
                'steel',
                0,
                -0.35,
              )
          }
          box(center - 0.28, h * 0.245, f + 0.034, 0.49, 0.16, 0.022, amber)
          label(center - 0.28, h * 0.245, f + 0.047, 0.39, 0.1, '440 V', coal)
        }
      })
  })
}

function boundary({ box, pipe, label, local }, b, side, tint) {
  const { x, z, w, d, h } = b
  const span = side ? d : w
  const turn = side ? -right * Math.sign(x) : z > 0 ? Math.PI : 0
  local(x, 0, z, turn, () => {
    box(0, h / 2, 0, span, h, 0.6, cement, 'cast')
    box(0, 0.5, 0.31, span, 1, 0.04, iron, 'cast')
    box(0, h - 0.074, 0, span, 0.148, 0.73, iron, 'steel')
    box(0, h - 1, 0.3, span, 1.36, 0.034, tint, 'steel')
    const n = Math.round(span / 4)
    for (let i = 1; i < n; i++) {
      const u = span * (i / n - 0.5)
      box(u, h / 2, 0.322, 0.218, h, 0.065, steel, 'steel')
      for (const level of [1.08, h - 1.8]) box(u, level, 0.36, 0.26, 0.23, 0.043, zinc, 'steel')
    }
    if (side) {
      for (const u of [-12, 0, 12]) label(u, h - 1, 0.322, 2.9, 0.661, 'PIPELINE')
    } else {
      box(0, 1.88, 0.324, 6.06, 3.76, 0.081, coal, 'steel')
      for (let i = 0; i < 19; i++) box(0, 0.11 + i * 0.18, 0.368, 5.7, 0.16, 0.033, steel, 'steel')
      for (const u of signs) {
        box(2.94 * u, 1.61, 0.37, 0.12, 3.22, 0.065, amber, 'steel')
        label(u * 7.1, h - 1, 0.325, 1.83, 0.94, tint === teal ? '02' : '01')
      }
    }
    for (const [y, r, color] of [
      [h + 0.36, 0.185, zinc],
      [h + 0.81, 0.23, iron],
    ]) {
      pipe([-span / 2, y, -0.6], [span / 2, y, -0.6], r, color, 'steel')
      for (let x = -span / 2 + 1; x < span / 2; x += 4) {
        pipe([x - 0.06, y, -0.6], [x + 0.06, y, -0.6], r + 0.06, coal, 'steel')
        box(x, y - 0.285, -0.6, 0.091, 0.61, 0.08, steel)
      }
    }
  })
}

// The perimeter breaks into larger refinery silhouettes beyond the fence.
function skyline({ add, box, pipe, local, label }) {
  const tank = new T.CylinderGeometry(0.5, 0.5, 1, 24)
  const lid = new T.CylinderGeometry(0.23, 0.5, 1, 24)
  for (const s of signs)
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      for (const [x, z, h, d] of [
        [-10, -25, 10, 7.4],
        [-1, -31, 7, 10],
        [23, 1, 11, 8.8],
      ]) {
        add(tank, x, h / 2, z, d, h, d, ivory, 'steel')
        add(lid, x, h + 0.59, z, d, 1.18, d, zinc, 'steel')
        for (const level of [h - 0.53, h - 2.8])
          add(tank, x, level, z, d + 0.09, 0.41, d + 0.09, clay, 'steel')
        add(tank, x, h + 0.03, z, d + 0.34, 0.13, d + 0.34, steel, 'steel')
        for (let j = 0; j < 16; j++) {
          const p = (j * Math.PI) / 8
          const x0 = x + Math.sin(p) * d * 0.49,
            z0 = z + Math.cos(p) * d * 0.49
          const x1 = x + Math.sin(p + Math.PI / 8) * d * 0.49,
            z1 = z + Math.cos(p + Math.PI / 8) * d * 0.49
          pipe([x0, h, z0], [x0, h + 0.85, z0], 0.027, iron)
          pipe([x0, h + 0.85, z0], [x1, h + 0.85, z1], 0.036, iron)
        }
        label(x, h - 1.58, z + d / 2 + 0.02, 2.45, 0.91, 'FLARE', iron)
      }
      for (const [x, z, h, r] of [
        [13, -26, 15, 0.59],
        [16, -26, 19, 0.78],
        [19, -26, 13, 0.61],
        [32, 13, 23, 1.28],
        [-26, -12, 17, 0.93],
      ]) {
        pipe([x, 0, z], [x, h, z], r, iron, 'steel')
        for (let j = 0; j < 3; j++)
          pipe([x, h - 1.9 * j - 1.2, z], [x, h - 1.9 * j - 0.44, z], r + 0.023, ivory, 'steel')
        for (const level of [h - 6.4, h - 8.8])
          pipe([x, level, z], [x, level + 0.175, z], r + 0.44, steel, 'steel')
      }
      // A service gantry with triangular bracing and elevated pipe runs.
      for (let j = 0; j < 6; j++) {
        const x = -18 + j * 6
        for (const u of [-1, 1]) box(x, 3.5, -21 + u * 0.74, 0.19, 7, 0.21, iron, 'steel')
        box(x, 7, -21, 0.28, 0.32, 2.2, coal)
        if (j === 5) continue
        for (const u of signs) pipe([x + 3, 4, -20.26], [x + 3 + u * 3, 7, -20.26], 0.095, iron)
      }
      for (const z of [-21.57, -20.65])
        pipe([-21, 7.46, z], [18, 7.46, z], 0.31, z === -21.57 ? amber : clay, 'steel')
    })
}

export function flareScenery(k, map) {
  const { box, local, label } = k
  const top = map.deck.top
  skyline(k)
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material: m } = b
    const tint = m === 'blue' || (m !== 'clay' && z < 0) ? teal : clay
    if (w > map.width || d === map.depth) boundary(k, b, d === map.depth, tint)
    else if (m === 'bridge') span(k, b)
    else if (m === 'tower') column(k, b, tint, z > 0 ? 'A' : 'B')
    else if (m === 'pale') timberCrate(k, x, y, z, w, h, d)
    else if (m === 'parapet') {
      box(x, y + h / 2, z, w, h, d, tint, 'steel')
      box(x, y + h - 0.063, z, w, 0.126, d + 0.04, coal, 'steel')
      for (const t of [-1, 0, 1])
        box(x + t * (w / 2 - 0.09), y + h / 2, z, 0.135, h, d + 0.054, amber, 'steel')
    } else if (m === 'pier' || m === 'stone') {
      box(x, y + h / 2, z, w, h, d, cement, 'cast')
      box(x, y + 0.31, z, w + 0.04, 0.62, d + 0.04, iron, 'cast')
      box(x, y + h * 0.65, z, w + 0.02, 0.24, d + 0.02, amber)
      if (m === 'stone') box(x, y + h - 0.05, z, w + 0.034, 0.098, d + 0.034, steel, 'steel')
    } else compressor(k, b, tint)
  }
  for (const s of signs)
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      label(-2.4, 0.008, 14, 2.55, 1.3, s > 0 ? '01' : '02', ivory, 0, -right)
      for (let i = 0; i < 16; i++)
        box(-4.57 + i * 0.411, 0.005, 8.96, 0.17, 0.008, 0.6, amber, 'grain', 0.35)
      for (let i = 0; i < 7; i++) box(6.67, 0.005, 2 * i + 0.7, 0.08, 0.008, 1.18, ivory)
      for (let i = 0; i < 5; i++) box(11.95, top + 0.003, 2 * i - 4, 0.08, 0.008, 1.18, amber)
    })
}
