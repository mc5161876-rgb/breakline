import { coverRail } from './land-cover.js'
import * as T from './three.js'
import { reserve } from './arena-posters.js'
import { vaultFrame, vaultPanels } from './vault-panels.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2
const iron = 0x233444,
  blue = 0x234566,
  copper = 0x974933,
  green = 0x146861
const cream = 0xf4edd6,
  marble = 0xd3c6a8,
  gold = 0xf8bf57,
  brass = 0xae7639,
  oak = 0x75432b
const gunmetal = 0x526779,
  chrome = 0xabbac0
const lit = new T.Color(4, 3.1, 1.83)
const sides = [-1, 1]
const disk = new T.CylinderGeometry(1, 1, 1, 64)
const ring = new T.RingGeometry(0.94, 1, 64)
const trim = new T.RingGeometry(0.98, 1, 64)
const bolt = new T.CylinderGeometry(1, 1, 1, 6)

// Work in the door's own coordinates, facing +Z. The lock is made of
// concentric bands, with radial deadbolts and a raised six-spoke handwheel.
function lock({ box, add, label }) {
  function plate(r, z, c, depth = 0.019) {
    add(disk, 0, 0, z, r, depth, r, c, 'steel', 0, half)
  }
  function rim(r, z, c) {
    add(ring, 0, 0, z, r, r, 1, c, 'steel')
  }
  plate(2.76, 0.016, iron, 0.052)
  rim(2.74, 0.046, gold)
  plate(2.53, 0.052, gunmetal)
  rim(2.35, 0.064, chrome)
  plate(2.19, 0.075, iron)
  plate(2.01, 0.091, 0x617382)
  plate(1.66, 0.112, blue)
  rim(1.65, 0.126, brass)
  rim(1.48, 0.127, gold)
  plate(0.81, 0.141, iron, 0.052)
  rim(0.79, 0.171, chrome)
  plate(0.34, 0.181, gold, 0.039)
  plate(0.22, 0.207, iron)
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    const x = Math.sin(a),
      y = Math.cos(a)
    add(bolt, x * 2.44, y * 2.44, 0.067, 0.044, 0.028, 0.044, gold, 'steel', 0, half)
    if (i % 3 === 0) {
      box(x * 1.985, y * 1.985, 0.113, 0.19, 0.46, 0.057, chrome, 'steel', 0, 0, -a)
      box(x * 1.88, y * 1.88, 0.153, 0.22, 0.093, 0.03, iron, 'steel', 0, 0, -a)
      if (i % 6 === 0) box(x * 0.65, y * 0.65, 0.176, 0.085, 0.82, 0.044, gold, 'steel', 0, 0, -a)
    }
    box(x * 1.36, y * 1.36, 0.134, 0.026, i % 3 ? 0.072 : 0.17, 0.016, cream, 'steel', 0, 0, -a)
  }
  rim(1.09, 0.207, gold)
  for (const s of sides) {
    box(2.58, s * 1.06, 0.097, 1, 0.46, 0.14, iron, 'steel')
    box(2.87, s * 1.06, 0.153, 0.35, 0.72, 0.096, chrome, 'steel')
    box(2.87, s * 1.06, 0.198, 0.37, 0.1, 0.024, brass, 'steel')
    for (let i = 0; i < 4; i++)
      box(s * (3.24 + 0.21 * i), 0, 0.02, 0.09, 5.29 - i * 0.42, 0.07, gold, 'steel')
  }
  label(0, 0, 0.221, 0.24, 0.19, 'V', cream)
}

// Inset brass tracery and walnut dado repeat in both security wings.
function finishWall({ box, label }, w, tint, title) {
  box(0, 0.78, 0.011, w, 1.56, 0.033, oak, 'oak')
  box(0, 0.152, 0.034, w, 0.304, 0.051, iron, 'cast')
  box(0, 1.55, 0.035, w, 0.103, 0.074, brass, 'steel')
  box(0, 5.66, 0.011, w, 1.48, 0.04, tint, 'cast')
  box(0, 4.92, 0.034, w, 0.1, 0.058, gold, 'steel')
  const bays = Math.max(1, Math.round(w / 2.4))
  for (let j = 0; j < bays; j++) {
    const x = w * ((j + 0.5) / bays - 0.5)
    box(x, 0.886, 0.032, w / bays - 0.118, 0.98, 0.031, 0x915534, 'oak')
    if (j > 0) box(x - w / (2 * bays), 3.25, 0.016, 0.04, 3.22, 0.046, brass, 'steel')
  }
  if (!title) return
  const span = Math.min(7, w - 0.33)
  box(0, 3.28, 0.037, span, 2.64, 0.08, tint, 'steel')
  for (const t of sides) {
    box(0, 3.28 + t * 1.15, 0.083, span - 0.22, 0.031, 0.018, gold)
    box(t * (span * 0.5 - 0.13), 3.28, 0.083, 0.031, 2.32, 0.018, gold)
  }
  label(0, 3.64, 0.09, span * 0.76, 0.82, title, cream)
  label(0, 2.65, 0.09, span * 0.57, 0.34, 'PRIVATE  RESERVE', gold)
}

// The two recessed records counters have solid jambs and a brass lip.
// Keep trim clear of the opening, including the raised walnut wainscot.
function recordsWindow(k, b, opening) {
  const { box, local, label } = k
  const { x, z, d, w } = b
  const { y: sill, d: span } = opening
  const head = sill + opening.h
  const jamb = (d - span) / 2
  const tint = z > 0 ? copper : blue
  for (const part of vaultFrame(b))
    box(part.x, part.y + part.h / 2, part.z, part.w, part.h, part.d, marble, 'cast')
  for (const s of sides) {
    local(x + (s * w) / 2, 0, z, s * half, () => {
      for (const t of sides) {
        local((t * (span + jamb)) / 2, 0, 0, 0, () => finishWall(k, jamb, tint))
        const u = (t * (span + 0.14)) / 2
        box(u, (sill + head) / 2, 0.043, 0.14, head - sill, 0.086, iron, 'steel')
        box(u, (sill + head) / 2, 0.094, 0.047, head - sill, 0.022, brass, 'steel')
        box(u, (4.92 + head) / 2, 0.016, 0.038, 4.92 - head, 0.05, brass, 'steel')
        box((t * span) / 4, 0.64, 0.038, span / 2 - 0.08, 0.55, 0.035, 0x915534, 'oak')
        // Mortised track, set into the sides of the opening.
        box(
          t * (span / 2 + 0.016),
          (sill + head) / 2,
          -0.17,
          0.04,
          head - sill,
          0.32,
          brass,
          'steel',
        )
      }
      box(0, 0.5, 0.01, span, 1, 0.033, oak, 'oak')
      box(0, 0.152, 0.034, span, 0.304, 0.051, iron, 'cast')
      box(0, sill - 0.05, -0.084, span + 0.39, 0.1, 0.45, iron, 'steel')
      box(0, sill - 0.031, 0.148, span + 0.4, 0.036, 0.02, gold, 'steel')
      box(0, head + 0.22, 0.034, span + 0.28, 0.44, 0.09, tint, 'steel')
      box(0, head + 0.012, 0.053, span + 0.32, 0.024, 0.11, brass, 'steel')
      box(0, head + 0.438, 0.053, span + 0.32, 0.024, 0.11, gold, 'steel')
      label(0, head + 0.226, 0.082, 1.61, 0.244, 'ARCHIVE   /   0' + (b.panel + 1), cream)
      box(0, 5.66, 0.011, span, 1.48, 0.04, tint, 'cast')
      box(0, 4.92, 0.034, span, 0.1, 0.058, gold, 'steel')
    })
  }
}

function structure(k, b) {
  if (b.panel != null) return recordsWindow(k, b, vaultPanels[b.panel])
  const { box, local } = k
  const { x, y, z, w, d, h, material: m } = b
  const tint = z > 0 ? copper : blue
  box(x, y + h / 2, z, w, h, d, m === 'safe' ? green : marble, 'cast')
  if (m === 'safe') local(x - w / 2, h / 2, z, -half, () => lock(k))
  const title =
    m === 'lobby'
      ? z > 0
        ? 'EXCHANGE'
        : 'TREASURY'
      : m === 'north' || m === 'south'
        ? 'VAULT'
        : null
  for (let i = 0; i < 4; i++) {
    const span = i % 2 ? d : w,
      f = (i % 2 ? w : d) / 2
    if (span < 1 || (m === 'safe' && i === 3)) continue
    if (
      (m === 'north' && i === 2) ||
      (m === 'south' && i === 0) ||
      (Math.abs(x) > 15 && i % 2 && Math.sign(x) === (i === 1 ? 1 : -1))
    )
      continue
    local(x, 0, z, i * half, () => local(0, 0, f, 0, () => finishWall(k, span, tint, title)))
  }
}

function furnishing({ box, label, local, add }, b) {
  const { x, y, z, w, h, d, material: m } = b
  const paper = m === 'archive'
  box(x, y + (h - 0.13) / 2, z, w, h - 0.13, d, iron, 'steel')
  box(x, 0.16, z, w + 0.066, 0.32, d + 0.066, iron, 'steel')
  box(x, h - 0.103, z, w + 0.09, 0.206, d + 0.09, m === 'desk' ? cream : brass, 'cast')
  for (let i = 0; i < 4; i++) {
    const span = i % 2 ? d : w,
      f = (i % 2 ? w : d) / 2
    local(x, 0, z, i * half, () => {
      if (m === 'pillar') {
        box(0, 3.12, f, 1.08, 5.5, 0.044, green, 'cast')
        for (const s of sides)
          for (const a of [0.4, 0.495])
            box(s * a, 3.18, f + 0.025, 0.026, 5.64, 0.031, gold, 'steel')
        box(0, 3.35, f + 0.04, 0.34, 1.38, 0.078, lit, 'far')
        for (const s of sides) box(0, 3.35 + 0.7 * s, f + 0.043, 0.4, 0.1, 0.09, gold, 'steel')
      } else if (m === 'desk') {
        for (let j = 0; j < 8; j++)
          box(span * ((j + 0.5) / 8 - 0.5), 0.73, f, span / 8 - 0.016, 0.83, 0.06, oak, 'oak')
        add(ring, 0, 0.73, f + 0.047, 0.32, 0.32, 1, gold)
        label(0, 0.75, f + 0.049, 0.34, 0.28, 'V', cream)
      } else {
        const rows = Math.max(3, Math.round((h - 0.5) / 0.54)),
          cols = Math.ceil(span / (paper ? 0.87 : 0.58))
        const cw = (span - 0.12) / cols,
          ch = (h - 0.53) / rows
        for (let a = 0; a < cols; a++)
          for (let j = 0; j < rows; j++) {
            const u = (a + 0.5 - cols / 2) * cw,
              v = 0.32 + ch * (j + 0.5)
            box(u, v, f + 0.006, cw - 0.018, ch - 0.022, 0.04, paper ? oak : gunmetal, 'steel')
            box(u, v + 0.076, f + 0.029, 0.176, 0.073, 0.014, paper ? cream : gold)
            box(u, v - 0.047, f + 0.041, 0.139, 0.05, 0.054, iron, 'steel')
          }
      }
    })
  }
}

function hall({ box, add, label, local, poster }, map) {
  const { width, depth } = map
  // Backlit brass frames in the vestibules and the safe-deposit wing.
  for (const [x, z, angle] of [
    [8.61, 11.576, 0],
    [-8.9, -11.576, Math.PI],
    [14.915, 0, -half],
    [14.915, 9.78, -half],
    [14.915, -9.78, -half],
  ]) {
    local(x, 3.06, z, angle, () => {
      box(0, 0, 0, 1.84, 2.47, 0.077, iron, 'steel')
      box(0, 0, 0.045, 1.79, 2.42, 0.045, brass, 'steel')
      poster(0, 0, 0.07, 1.736, 2.364, reserve)
      box(0, 1.286, 0.068, 1.51, 0.112, 0.195, brass, 'steel')
      box(0, 1.226, 0.125, 1.4, 0.033, 0.079, lit, 'far')
    })
  }
  box(0, -0.075, 0, width, 0.15, depth, cream, 'slab')
  for (const s of sides) {
    // Colour and typography both identify the wing.
    box(s * 11.75, 0.003, 0, 5.85, 0.005, 43, s === 1 ? green : blue, 'slab')
    for (const t of sides) {
      box(s * (11.75 + 2.66 * t), 0.007, 0, 0.059, 0.005, 42.6, gold)
      box(s * (4.22 + 0.1 * t), 0.003, 0, 0.062, 0.005, 21, brass)
    }
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      box(0, 0.003, 15.42, 8, 0.005, 2.12, s === 1 ? copper : blue, 'slab')
      label(0, 0.009, 15.42, 4.8, 0.85, s === 1 ? 'EXCHANGE' : 'TREASURY', cream, 0, -half)
      for (const t of sides)
        label(
          t * 11.72,
          0.01,
          14.8,
          4.95,
          0.62,
          t * s > 0 ? 'DEPOSITS' : 'ARCHIVE',
          cream,
          0,
          -half,
        )
    })
  }
  for (const r of [1.75, 2.25, 2.41]) add(trim, 0, 0.006, 0, r, r, 1, brass, 'grain', 0, -half)
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    box(
      Math.sin(a) * 2,
      0.004,
      Math.cos(a) * 2,
      0.086,
      0.007,
      i % 4 ? 0.169 : 0.346,
      green,
      'grain',
      a,
    )
  }
  // Coffered ceiling with recessed warm-white panels. The ceiling itself
  // remains continuous, even above the ornamented light over the seal.
  box(0, 6.46, 0, width, 0.12, depth, 0x646865, 'cast')
  for (let x = -14; x <= 14; x += 4) box(x, 6.26, 0, 0.22, 0.28, depth, marble, 'cast')
  for (let z = -20; z <= 20; z += 4) box(0, 6.23, z, width, 0.31, 0.22, marble, 'cast')
  for (let x = -12; x <= 12; x += 4)
    for (let z = -18; z <= 18; z += 4) {
      if (Math.abs(x) < 3 && Math.abs(z) < 3) continue
      box(x, 6.285, z, 2.93, 0.136, 1.78, iron, 'steel')
      box(x, 6.18, z, 2.72, 0.092, 1.58, lit, 'far')
      for (const t of [-1, 0, 1]) box(x + t * 0.69, 6.132, z, 0.036, 0.012, 1.58, brass)
    }
  for (const r of [1.55, 2.65]) {
    const y = 4.32 + 0.35 * r
    add(disk, 0, y, 0, r, 0.19, r, brass, 'steel')
    add(disk, 0, y - 0.097, 0, r - 0.088, 0.058, r - 0.088, lit, 'far')
    add(disk, 0, y - 0.12, 0, r - 0.28, 0.05, r - 0.28, iron, 'steel')
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      box(
        Math.sin(a) * r * 0.91,
        (6.4 + y) / 2,
        Math.cos(a) * r * 0.91,
        0.042,
        6.4 - y,
        0.042,
        brass,
      )
    }
  }
}

export function vaultScenery(k, map) {
  hall(k, map)
  for (const b of map.boxes) {
    if (b.material === 'ceiling') continue
    if (b.material === 'pale') timberCrate(k, b.x, b.y, b.z, b.w, b.h, b.d)
    else if (['deposit', 'archive', 'desk', 'pillar'].includes(b.material)) {
      furnishing(k, b)
      if (b.material === 'desk') coverRail(k, b, 'counter')
    } else structure(k, b)
  }
}
