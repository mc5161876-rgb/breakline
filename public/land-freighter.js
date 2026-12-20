import { controlArt, accessMarks } from './land-load-control.js'
import { printAtlas } from './land-prints.js'
import * as T from './three.js'
import { shipLadders, radar } from './ship-art.js'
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
function container(k, w, load, skin, ladder) {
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
      // Leave the ladder stripe legible on both tiers of a stack.
      const marked = ladder.side === s
      const offset = marked ? (ladder.x * s > 0 ? -1 : 1) * 1.52 : 0
      box(offset, 1.54, 1.229, marked ? 1.75 : 3.65, 0.92, 0.012, paint, 'steel')
      label(
        marked ? offset : 0.34,
        1.57,
        1.242,
        marked ? 1.66 : 2.76,
        marked ? 0.48 : 0.68,
        name,
        paper,
      )
      if (!marked)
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
          for (const d of ladder.ends.includes(s) ? [0.906] : [0.154, 0.906]) {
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
        if (ladder.ends.includes(s)) return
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
  box(0, -2, 0, 29.2, 3.96, 67.2, navy, 'steel')
  // Painted hatch covers with anti-slip channels, tie-down sockets and safe walkways.
  for (let row = -5; row <= 5; row++) {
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
  add(disc, 0, -2, -33.3, 14.36, 3.76, 4.54, navy, 'steel')
  add(disc, 0, -0.08, -33.3, 14.35, 0.15, 4.54, 0x48716f, 'steel')
  for (const a of sides)
    for (const i of [4, 8]) {
      add(disc, a * i, 0.5, -34.9, 0.48, 0.98, 0.48, ink, 'steel')
      add(disc, a * i, 1, -34.9, 0.575, 0.1, 0.575, zinc, 'steel')
    }
  pipe([0, 0, -36.9], [0, 4.26, -36.9], 0.083, white)
  for (const s of sides) pipe([s * 3.7, 0.08, -34.6], [0, 3.45, -36.9], 0.034, ink)
  box(0, 4.25, -36.9, 0.22, 0.31, 0.22, new T.Color(4, 1, 0.14), 'far')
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

const arcLamp = new T.Color(2.2, 2.68, 2.92)
const beacon = new T.Color(3.1, 0.39, 0.1)
const iron = 0x384e54
const sheave = new T.TorusGeometry(0.212, 0.041, 6, 14)

function caution(c) {
  c.fillStyle = '#f4c84e'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#101b22'
  c.lineWidth = 7
  c.strokeRect(11, 11, 490, 234)
  c.fillStyle = '#101b22'
  c.beginPath()
  c.moveTo(103, 43)
  c.lineTo(29, 202)
  c.lineTo(184, 202)
  c.closePath()
  c.fill()
  c.fillStyle = '#ffd459'
  c.font = 'bold 112px Arial'
  c.fillText('!', 87, 179)
  c.fillStyle = '#101b22'
  c.font = '900 63px Arial'
  c.fillText('DANGER', 211, 96)
  c.font = 'bold 28px Arial'
  c.fillText('SUSPENDED LOAD', 214, 148)
  c.fillRect(215, 162, 260, 3)
  c.font = 'bold 21px monospace'
  c.fillText('KEEP PASSAGE CLEAR', 218, 198)
}
function manifest(c) {
  c.fillStyle = '#10282d'
  c.fillRect(0, 0, 512, 256)
  c.font = 'bold 21px monospace'
  c.fillStyle = '#dfefdb'
  c.fillText('SILVER CAPE   /   HOLD PLAN', 26, 37)
  const rand = [2, 0, 2, 1, 0, 2, 1, 2, 0, 1, 0, 1, 2, 0, 1, 2, 1, 1]
  for (let x = 0; x < 9; x++)
    for (let y = 0; y < 6; y++) {
      c.fillStyle = ['#2f6a75', '#eb9b38', '#6ab2a4'][rand[(x + 2 * y) % 18]]
      c.fillRect(22 + x * 36, 63 + y * 26, 32, 22)
    }
  c.fillStyle = '#dfefdb'
  c.font = '16px monospace'
  for (const [i, txt] of ['DECK   06', 'LOADED 82%', 'DRAFT  14m', 'SAFE   YES'].entries())
    c.fillText(txt, 377, 84 + i * 41)
}
function designation(c, text, second, bg) {
  c.fillStyle = bg
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#fef8d6'
  c.lineWidth = 3
  c.strokeRect(11, 11, 490, 234)
  c.fillStyle = '#fef8d6'
  c.textAlign = 'center'
  c.font = '900 90px Arial'
  c.fillText(text, 256, 122, 411)
  c.font = 'bold 37px monospace'
  c.fillText(second, 256, 203, 445)
}
// A crew member facing into either hold has the gallery ladder on the
// left and a route to the nearer crane on the right. The same choice
// repeats on the long container roofs at the second landing.
function wayfinding(c, aft) {
  c.fillStyle = '#102532'
  c.fillRect(0, 0, 512, 256)
  c.textAlign = 'center'
  for (const s of sides) {
    c.save()
    c.translate(256, 128)
    c.fillStyle = '#f2edd6'
    c.font = '900 101px Arial'
    c.fillText(s === 1 ? 'CRANE' : aft ? 'BRIDGE' : 'ENGINE', 108 * s, 35, 158)
    c.scale(s, 1)
    c.fillStyle = '#ffbc37'
    c.beginPath()
    c.moveTo(200, -86)
    c.lineTo(224, -86)
    c.lineTo(248, 0)
    c.lineTo(224, 86)
    c.lineTo(200, 86)
    c.lineTo(223, 0)
    c.fill()
    c.restore()
  }
  c.fillStyle = '#5e8994'
  c.fillRect(254, 30, 4, 196)
}
function up(c) {
  c.fillStyle = '#112533'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#ffbc3f'
  for (const y of [72, 126]) {
    c.beginPath()
    c.moveTo(26, y + 65)
    c.lineTo(86, y)
    c.lineTo(146, y + 65)
    c.lineTo(107, y + 65)
    c.lineTo(86, y + 42)
    c.lineTo(65, y + 65)
    c.fill()
  }
  c.fillStyle = '#fefbec'
  c.font = '900 68px Arial'
  c.fillText('CLIMB', 170, 134)
  c.font = 'bold 30px monospace'
  c.fillText('9.5 m  /  JIB', 173, 190)
}

function base(k) {
  const { box, local, pipe, add } = k
  box(0, 4.75, 0, 2.32, 9.5, 2.5, amber, 'steel')
  for (const y of [0.12, 0.87, 4.98, 9.22]) box(0, y, 0, 2.38, 0.19, 2.55, ink, 'steel')
  for (const a of sides) {
    box(a * 1.14, 4.84, 0, 0.084, 9.24, 0.41, orange)
    for (let j = 0; j < 5; j++)
      box(a * 0.824, 1.63 + j * 1.44, 1.251, 0.055, 1.33, 0.053, iron, 'steel')
  }
  for (let j = 0; j < 6; j++)
    box(-1.171, 1.42, 0.92 - j * 0.38, 0.043, 0.77, 0.17, ink, 'steel', 0, -0.43)
  // The A-frame and cables clear the walk. The main lattice sits below
  // the solid tread, between the load and the access platform.
  for (const a of sides) {
    const v = a * 1.085
    pipe([1.07, 9.32, v], [0.17, 16.13, v], 0.15, orange, 'steel')
    pipe([-3.89, 12.31, v], [0.17, 16.13, v], 0.14, amber, 'steel')
    pipe([1.07, 9.47, v], [2.95, 12.74, v], 0.11, orange, 'steel')
    pipe([2.95, 12.74, v], [0.17, 16.13, v], 0.134, orange, 'steel')
    // Terminate the stays at the top edges of the wind shields. A cable
    // anchored below the deck crossed the aiming line at the end of the jib.
    const stay = (x, y, apex, r) => {
      pipe([0.17, apex, v], [x, y, a], r, ink, 'steel')
      box(x, y - 0.02, a, 0.22, 0.142, 0.16, iron, 'steel')
      pipe([x, y, a - 0.111], [x, y, a + 0.111], 0.047, zinc, 'steel')
    }
    stay(-16.93, a < 0 ? 10.24 : 9.97, 16.13, 0.028)
    stay(a < 0 ? -8.24 : -8.71, a < 0 ? 9.98 : 10.11, 16.34, 0.022)
    pipe([-0.33, 12.72, v], [-4.15, 12.21, v], 0.066, orange, 'steel')
    for (const y of [8.38, 9.16])
      pipe([-1.12, y, a * 0.926], [-17.31, y, a * 0.926], 0.082, amber, 'steel')
    for (let j = 0; j < 16; j++) {
      const y = j % 2 ? 9.16 : 8.38
      pipe([-1.18 - j, y, a * 0.926], [-2.18 - j, 17.54 - y, a * 0.926], 0.058, orange, 'steel')
    }
    pipe([-16.74, 9.17, a * 0.37], [-16.74, 5.86, a * 0.37], 0.031, ink, 'steel')
    pipe([-17.11, 9.17, a * 0.37], [-16.8, 5.86, a * 0.37], 0.028, iron, 'steel')
    add(disc, 2.46, 12.81, a * 1.22, 0.47, 0.17, 0.47, orange, 'steel', 0, half)
  }
  box(0.17, 16.17, 0, 0.53, 0.58, 2.71, orange, 'steel')
  box(0.17, 16.57, 0, 0.21, 0.27, 0.21, beacon, 'far')
  box(2.47, 12.53, 0, 1.65, 1.97, 2.77, amber, 'steel')
  for (let j = 0; j < 8; j++) box(2.48, 11.89 + j * 0.15, 1.41, 1.35, 0.068, 0.088, ink, 'steel')
  for (let i = 0; i < 4; i++)
    box(-17.03 + i * 0.22, 8.71, 0, 0.166, 0.91, 1.61, i % 2 ? ink : amber, 'steel')
  local(-16.74, 5.86, 0, 0, () => {
    add(buoy, 0, -0.67, 0, 0.81, 0.83, 0.76, ink, 'steel')
    add(disc, 0, -0.421, 0, 0.122, 0.55, 0.122, zinc, 'steel')
  })
}

function cranePart(k, b, display) {
  const { x, y, z, w, d, h, material: m } = b,
    { local, box, add } = k
  const s = Math.sign(z)
  local(x, y, z, s > 0 ? 0 : Math.PI, () => {
    if (m === 'crane') {
      base(k)
      box(-0.784, 2.34, 1.291, 0.643, 0.384, 0.076, ink)
      display('up', -0.784, 2.34, 1.333, 0.611, 0.338)
      box(0.814, 1.54, 1.291, 0.607, 0.362, 0.076, ink)
      display('caution', 0.814, 1.54, 1.333, 0.58, 0.33)
      box(0, 4.02, -1.261, 1.82, 0.83, 0.053, navy)
      display(s > 0 ? 'aft' : 'fwd', 0, 4.02, -1.293, 1.78, 0.797, Math.PI)
    } else if (m === 'hook') {
      box(0, h * 0.5, 0, w, h, d, amber, 'steel')
      for (let j = -1; j <= 1; j++)
        box(j * 0.218, h * 0.5, 0, 0.091, h * 0.84, d + 0.018, ink, 'steel', 0, 0, -0.23)
    } else if (m === 'hoistPost') {
      box(0, h * 0.5, 0, w, h, d, orange, 'steel')
      box(0, h * 0.27, 0, w + 0.022, 0.198, d + 0.026, ink)
    } else if (m === 'jib') {
      box(0, h * 0.5, 0, w, h, d, amber, 'steel')
      box(0, h - 0.044, 0, w, 0.091, d - 0.21, iron, 'steel')
      for (const a of sides) {
        box(0, h + 0.003, a * (d / 2 - 0.17), w, 0.015, 0.067, paper)
        for (let j = 0; j < 21; j++)
          box(
            -7.88 + j * 0.782,
            h + 0.005,
            a * 0.66,
            0.056,
            0.017,
            0.257,
            amber,
            'grain',
            -0.69 * a,
          )
      }
      for (let j = 0; j < 11; j++)
        box(-7.6 + j * 1.515, h * 0.42, 0, 0.124, 0.16, d + 0.032, orange, 'steel')
    } else if (m === 'cabRoof') {
      box(0, h * 0.5, 0, w, h, d, orange, 'steel')
      for (const a of sides) {
        box(0, 0.036, a * (d / 2 - 0.025), w, 0.116, 0.136, ink)
        box(0, -0.059, a * 0.598, w - 0.53, 0.119, 0.109, arcLamp, 'far')
      }
      add(disc, 0, h + 0.068, 0, 0.292, 0.143, 0.292, iron, 'steel')
      add(disc, 0, h + 0.203, 0, 0.207, 0.227, 0.207, beacon, 'far')
    } else {
      const turn = d > w ? half : 0
      local(0, 0, 0, turn, () => {
        const l = Math.max(w, d),
          t = Math.min(w, d)
        box(0, h * 0.5, 0, l, h, t, amber, 'steel')
        box(0, h - 0.067, 0, l, 0.117, t + 0.025, ink, 'steel')
        for (let i = 0; i < Math.floor(l / 0.409); i++) {
          box(
            -l / 2 + 0.183 + i * 0.409,
            0.32,
            0,
            0.119,
            0.433,
            t + 0.01,
            ink,
            'steel',
            0,
            0,
            -0.45,
          )
        }
        if (l > 2.98) {
          for (const a of sides) {
            box(0, h - 0.373, t * 0.53 * a, 1.089, 0.398, 0.041, ink)
            display(
              'caution',
              0,
              h - 0.373,
              a * (t * 0.53 + 0.023),
              1.036,
              0.356,
              a > 0 ? 0 : Math.PI,
            )
          }
        }
      })
    }
  })
}
function freighterWalk(k, b) {
  const { x, y, z, w, h, d, material: m } = b,
    { box, local } = k
  const a = Math.max(w, d),
    v = Math.min(w, d)
  local(x, y, z, d > w ? half : 0, () => {
    if (m === 'coaming') {
      box(0, h * 0.5, 0, a, h, v, navy, 'steel')
      box(0, h - 0.044, 0, a, 0.09, v + 0.033, amber, 'steel')
      const n = Math.max(1, Math.round(a / 1.52))
      for (let j = 0; j <= n; j++)
        box((a - 0.077) * (j / n - 0.5), h * 0.47, 0, 0.071, h * 0.93, v + 0.028, zinc, 'steel')
      return
    }
    box(0, h * 0.5, 0, a, h, v, m === 'bridgeRoof' ? white : 0x527778, 'steel')
    for (const s of sides) {
      box(0, h * 0.37, s * v * 0.5, a, 0.089, 0.02, iron, 'steel')
      box(0, h + 0.004, s * (v / 2 - 0.134), a, 0.012, 0.043, amber)
    }
    if (m === 'walkway') {
      for (let i = 0; i < Math.floor(a / 0.39); i++) {
        const x = -a * 0.5 + 0.253 + i * 0.39
        box(x, h + 0.002, 0, 0.037, 0.015, v - 0.59, iron, 'steel')
      }
      for (const s of sides)
        box(0, -0.033, s * (v / 2 - 0.31), a * 0.81, 0.071, 0.069, arcLamp, 'far')
    }
  })
}
function reefer(k, b) {
  const { x, y, z, w, h, d, material: m } = b,
    { box, local } = k
  const length = Math.max(w, d),
    t = Math.min(w, d)
  local(x, y, z, d > w ? half : 0, () => {
    if (m === 'reeferRoof') {
      box(0, h * 0.5, 0, length, h, t, orange, 'steel')
      box(0, 0.003, 0, length - 0.11, 0.035, t - 0.33, white, 'steel')
      for (const s of sides) {
        box(s * (length / 2 - 0.084), h * 0.41, 0, 0.18, h * 0.8, t + 0.02, ink)
        box(s * (length / 2 - 0.095), -0.057, 0, 0.109, 0.08, 1.97, arcLamp, 'far')
        box(s * (length / 2 - 0.052), -2.428, 0, 0.119, 0.026, 2.19, amber)
        box(0, -0.037, s * 0.914, length - 0.63, 0.063, 0.085, arcLamp, 'far')
      }
      for (const s of sides) box(0, -2.429, s * 0.911, length, 0.023, 0.061, white)
    } else {
      box(0, h * 0.5, 0, length, h, t - 0.045, 0x2e6484, 'steel')
      for (const s of sides) {
        for (let i = 0; i < Math.floor(length / 0.322); i++)
          box(
            -length * 0.5 + 0.166 + i * 0.322,
            h * 0.51,
            s * (t * 0.5 - 0.015),
            0.108,
            h - 0.24,
            0.036,
            0x3d7896,
            'steel',
          )
        for (const j of [0, 1])
          box(
            0,
            0.116 + (h - 0.232) * j,
            s * (t * 0.5 - 0.014),
            length,
            0.156,
            0.046,
            white,
            'steel',
          )
        box(s * (length / 2 - 0.062), h * 0.5, 0, 0.124, h, t + 0.028, amber, 'steel')
        for (let j = 0; j < 3; j++)
          box(s * (length / 2 - 0.062), 0.36 + j * 0.159, 0, 0.126, 0.081, t + 0.033, ink)
      }
    }
  })
}

function bulkhead(k, b) {
  const { x, y, z, w, d, h } = b,
    { box, local } = k
  const l = Math.max(w, d),
    t = Math.min(w, d)
  local(x, y, z, d > w ? half : 0, () => {
    box(0, h * 0.5, 0, l, h, t, white, 'steel')
    box(0, 0.166, 0, l, 0.264, t + 0.022, navy, 'steel')
    if (h > 0.89) {
      box(0, h - 0.155, 0, l, 0.204, t + 0.014, z > 0 ? navy : rust, 'steel')
      box(0, h - 0.28, 0, l, 0.038, t + 0.026, amber)
    }
    if (l > 1.12) {
      const n = Math.round(l / 1.72)
      for (let i = 0; i <= n; i++) {
        const u = (l - 0.12) * (i / n - 0.5)
        box(u, h * 0.5, 0, 0.104, h, t + 0.065, zinc, 'steel')
        box(u, h * 0.5, 0, 0.057, h, t + 0.087, white, 'steel')
      }
    }
  })
}
function equipment(k, b, display) {
  const { x, y, z, w, h, d, material: m } = b,
    { box, pipe, add, local } = k
  local(x, y, z, z > 0 ? Math.PI : 0, () => {
    if (m === 'manifest' || m === 'helm') {
      box(0, h * 0.48, 0, w, h * 0.96, d, iron, 'steel')
      box(0, h - 0.112, 0, w + 0.019, 0.089, d + 0.052, m === 'helm' ? amber : zinc, 'steel')
      box(0, h - 0.034, 0, w, 0.068, d, ink)
      const n = m === 'helm' ? 3 : 2
      for (let j = 0; j < n; j++) {
        const a = w * ((j + 0.5) / n - 0.5)
        display(
          m === 'helm' && j !== 1 ? 'radar' : 'manifest',
          a,
          h + 0.005,
          -d * 0.12,
          w / n - 0.11,
          d * 0.53,
          0,
          -half,
        )
        for (let u = 0; u < 7; u++)
          box(
            a + (u - 3) * 0.111,
            h + 0.015,
            d * 0.27,
            0.054,
            0.039,
            0.055,
            u === 6 ? beacon : u === 1 ? amber : zinc,
          )
        box(a, h * 0.436, d * 0.5, w / n - 0.103, h * 0.566, 0.047, navy, 'steel')
        for (let i = 0; i < 5; i++)
          box(a, h * 0.383 + i * 0.049, d * 0.5 + 0.031, w / n - 0.24, 0.018, 0.018, ink)
      }
    } else if (m === 'switchgear') {
      box(0, h * 0.5, 0, w, h, d, navy, 'steel')
      for (const a of sides) {
        box(a * w * 0.248, h * 0.504, 0, w * 0.471, h - 0.127, d + 0.058, zinc, 'steel')
        for (let j = 0; j < 7; j++)
          box(a * w * 0.248, h * 0.716 + j * 0.026, 0, w * 0.287, 0.018, d + 0.071, ink, 'steel')
        box(a * w * 0.109, h * 0.515, d / 2 + 0.066, 0.058, h * 0.198, 0.066, ink)
      }
      if (h > 1.45) display('caution', 0.307 * w, h * 0.452, d / 2 + 0.038, w * 0.31, 0.253)
      box(0, h - 0.061, 0, w + 0.015, 0.099, d + 0.06, orange, 'steel')
    } else {
      box(0, 0.198, 0, w, 0.396, d, iron, 'steel')
      box(0, h * 0.52, 0, w - 0.107, h - 0.399, d - 0.09, 0x275462, 'steel')
      box(0, h - 0.101, 0, w, 0.202, d, zinc, 'steel')
      for (const side of sides) {
        for (let i = 0; i < 8; i++)
          box(
            ((i - 3.5) * (w - 0.49)) / 8,
            h * 0.536,
            side * (d / 2 - 0.019),
            0.082,
            h - 0.83,
            0.069,
            ink,
            'steel',
          )
        pipe(
          [side * (w / 2 - 0.072), 0.16, 0],
          [side * (w / 2 - 0.072), h - 0.172, 0],
          0.11,
          orange,
          'steel',
        )
      }
      for (const side of sides) {
        add(disc, side * w * 0.216, h * 0.512, d / 2, 0.282, 0.118, 0.282, iron, 'steel', 0, half)
        add(sheave, side * w * 0.216, h * 0.512, d / 2 + 0.092, 1, 1, 1, orange, 'steel')
        box(side * w * 0.216, h * 0.512, d / 2 + 0.078, 0.441, 0.044, 0.06, orange)
        box(side * w * 0.216, h * 0.512, d / 2 + 0.078, 0.044, 0.441, 0.06, orange)
      }
    }
  })
}

function stations(k, display) {
  const { box, add, pipe, local, label } = k
  for (const s of sides) {
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const aft = s > 0
      // The colour, ID, stencilled arrowheads and equipment distinguish
      // launch ends. Raised equipment stays well above the practice lane.
      const placard = (u, y, z, w, h, name, front = false) => {
        const side = front ? -1 : 1
        box(u, y, z, w + 0.14, h + 0.14, 0.082, ink, 'steel')
        display(name, u, y, z + side * 0.043, w, h, front ? Math.PI : 0)
      }
      // Both destination lights stay below the top of the normal view.
      placard(0, 3.391, 26.127, 2.574, 1.133, aft ? 'aft' : 'fwd')
      const routes = aft ? 'aftRoute' : 'fwdRoute'
      // Mount the route panel on the steel bulkhead across the hold.
      // The entire ceiling beneath the hatch stays clear for jumps.
      placard(0, 1.533, 15.542, 5.632, 1.065, routes)
      for (const a of sides) {
        const x = 3.07 * a
        box(x, 1.544, 15.517, 0.312, 1.212, 0.065, zinc, 'steel')
        for (let j = 0; j < 3; j++)
          box(x, 1.183 + 0.349 * j, 15.557, 0.36, 0.18, 0.02, amber, 'grain', 0, 0, -0.38)
      }
      watchStation(k, display, aft)
      placard(0, 3.772, 25.751, 4.38, 1.81, aft ? 'aft' : 'fwd', true)
      placard(8.58, 1.81, 25.755, 1.36, 0.689, 'caution', true)
      for (const t of sides) {
        const x = t * 3.536
        for (let i = 0; i < 4; i++)
          box(x, 2.76 + i * 0.44, 26.119, 0.231, 0.212, 0.077, orange, 'steel')
        box(x, 1.263, 26.088, 0.108, 2.366, 0.137, amber)
        box(x, 1.274, 26.163, 0.062, 1.741, 0.029, arcLamp, 'far')
        for (let j = 0; j < 6; j++) {
          const dx = t * (0.67 + j * 0.676)
          pipe(
            [dx, 4.65, 26.09],
            [dx, 4.65, 32.65],
            j === 4 ? 0.094 : 0.054,
            j === 1 ? orange : iron,
            'steel',
          )
        }
        box(4.6 * t, 4.895, 29.26, 0.723, 0.218, 4.74, ink, 'steel')
        for (let i = 0; i < 3; i++)
          box(4.6 * t + 0.163 * (i - 1), 4.77, 29.26, 0.099, 0.036, 4.5, arcLamp, 'far')
        for (let i = 0; i < 3; i++) {
          const x = (i + 1) * 0.64 * t
          box(x, 0.016, 27.045, 0.23, 0.019, 0.891, amber, 'grain', 0.42 * t)
        }
      }
      for (let i = 0; i < 2; i++) box(0, 4.45, 27.3 + 3.8 * i, 8.67, 0.12, 0.148, zinc, 'steel')
      // Wall-mounted rings, cable trays and reels mark the alternate door.
      local(8.98, 1.78, 26.176, 0, () => {
        box(0, 0, -0.014, 1.34, 1.56, 0.095, navy, 'steel')
        add(buoy, 0, 0.09, 0.067, 1.27, 1.27, 1, orange)
        for (const t of sides) {
          box(t * 0.422, 0.09, 0.067, 0.217, 0.14, 0.199, paper)
          box(0, 0.09 + t * 0.417, 0.067, 0.14, 0.209, 0.199, paper)
        }
        box(0, -0.591, 0.075, 1.09, 0.072, 0.049, zinc)
      })
      for (const x of [4.28, 8.31]) {
        for (let i = 0; i < 3; i++)
          pipe(
            [x + 0.142 * i, 3.624, 26.12],
            [x + 0.142 * i, 3.624, 32.6],
            0.046,
            i === 1 ? amber : zinc,
            'steel',
          )
        box(x + 0.143, 3.585, 29.98, 0.54, 0.087, 0.108, iron, 'steel')
      }
      for (const t of sides) box(9.51, 4.923, 28.82 + t, 0.109, 0.172, 0.103, iron, 'steel')
      box(9.51, 4.79, 28.82, 0.214, 0.201, 2.61, iron, 'steel')
      box(9.51, 4.677, 28.82, 0.117, 0.034, 2.31, arcLamp, 'far')
      for (const t of sides) {
        const x = 5.96 + t * 0.86
        for (let j = 0; j < 3; j++)
          box(
            x,
            0.019,
            26.55 + j * 0.309,
            0.09,
            0.014,
            0.183,
            s > 0 ? paper : amber,
            'grain',
            0.19 * t,
          )
      }
      if (aft) {
        // A physical helm, twin engine throttles and a course repeater.
        local(0.024, 6.319, 28.453, Math.PI, () => {
          add(buoy, 0, 0, 0, 0.63, 0.63, 0.357, zinc, 'steel')
          for (let i = 0; i < 3; i++)
            box(0, 0, 0, 0.438, 0.032, 0.032, ink, 'steel', 0, 0, (i * Math.PI) / 3)
          add(disc, 0, 0, -0.024, 0.062, 0.133, 0.062, amber, 'steel', 0, half)
          for (const a of sides) {
            add(disc, a * 1.574, 0.184, -0.363, 0.094, 0.084, 0.094, zinc, 'steel')
            pipe([a * 1.574, 0.198, -0.363], [a * 1.574, 0.361, -0.272], 0.023, ink)
            add(
              disc,
              a * 1.574,
              0.368,
              -0.272,
              0.054,
              0.135,
              0.054,
              a === 1 ? orange : paper,
              'steel',
              0,
              0,
              half,
            )
          }
        })
        for (const t of sides) {
          box(-0.84 + 2.685 * t, 6.964, 32.561, 1.19, 0.981, 0.124, navy, 'steel')
          for (let j = -1; j <= 1; j++) {
            add(
              disc,
              -0.84 + 2.685 * t + j * 0.34,
              7.146,
              32.455,
              0.133,
              0.079,
              0.133,
              paper,
              'steel',
              0,
              half,
            )
            box(
              -0.84 + 2.685 * t + j * 0.34,
              7.146,
              32.405,
              0.156,
              0.023,
              0.013,
              ink,
              'steel',
              0,
              0,
              j * 0.29 + 0.689 * t,
            )
            box(
              -0.84 + 2.685 * t + j * 0.34,
              6.731,
              32.469,
              0.22,
              0.186,
              0.087,
              j === 1 ? orange : zinc,
            )
          }
        }
        placard(-0.42, 1.84, 32.563, 4.47, 1.89, 'manifest', true)
        placard(-0.84, 6.97, 32.55, 3.74, 1.69, 'radar', true)
        for (const a of sides) {
          box(-0.91 + 4.25 * a, 8.181, 29.5, 0.39, 0.18, 4.43, iron, 'steel')
          box(-0.91 + 4.25 * a, 8.074, 29.5, 0.19, 0.056, 4.29, arcLamp, 'far')
        }
        local(-1.2, 8.68, 29.87, 0, () => {
          // Slanted stacks, aft search radomes and antenna truss give the
          // wheelhouse its silhouette from the opposite end of the ship.
          box(0, 0.82, 0.53, 13.5, 1.64, 4.06, white, 'steel')
          box(0, 1.71, 0.53, 13.77, 0.21, 4.31, navy, 'steel')
          box(0, 0.84, -1.51, 10.16, 1.25, 0.12, navy, 'steel')
          label(0, 0.87, -1.578, 8.83, 0.891, 'SILVER  CAPE', paper, Math.PI)
          for (const t of sides) {
            const x = t * 4.81
            box(x, 3.53, 1.2, 2.47, 4.71, 2.36, rust, 'steel', 0, 0.152)
            box(x, 5.42, 1.49, 2.51, 1.06, 2.43, ink, 'steel', 0, 0.152)
            box(x, 3.88, 1.26, 2.49, 0.61, 2.41, white, 'steel', 0, 0.152)
            pipe([t * 3.1, 1.74, -0.63], [0, 7.13, -0.63], 0.112, white)
            pipe([t * 6.1, 1.82, -0.91], [t * 6.1, 6.417, -0.91], 0.045, ink)
            add(globe, t * 2.59, 2.73, -0.428, 0.943, 1.03, 0.943, paper)
            add(disc, t * 2.59, 2.13, -0.428, 0.751, 0.55, 0.751, navy, 'steel')
          }
          pipe([0, 1.72, -0.63], [0, 8.06, -0.63], 0.117, white, 'steel')
          for (const y of [4.12, 5.84, 7.26]) box(0, y, -0.63, 7.23 - y * 0.52, 0.112, 0.272, white)
          add(globe, 0, 8.14, -0.63, 0.153, 0.231, 0.153, beacon, 'far')
        })
      } else {
        placard(0, 1.84, 32.56, 4.1, 1.98, 'fwd', true)
        for (const x of [-3.55, 3.55]) {
          pipe([x, 1.1, 32.44], [x, 4.19, 32.44], 0.125, orange, 'steel')
          for (let j = 0; j < 3; j++)
            add(disc, x, 1.16 + j * 1.42, 32.44, 0.174, 0.091, 0.174, zinc, 'steel')
        }
        pipe([-0.47, 7.4, 30.22], [-0.47, 10.22, 30.22], 0.145, iron, 'steel')
        box(-0.47, 10.03, 30.22, 2.56, 0.176, 0.205, orange, 'steel')
        add(globe, -0.47, 10.43, 30.22, 0.21, 0.23, 0.21, beacon, 'far')
      }
    })
  }
}

function watchStation(k, display, aft) {
  const { local, box, add, pipe } = k
  // The recessed instruments sit on the solid cheeks of the hangar door.
  local(-4.74, 1.54, 26.162, 0, () => {
    const tone = aft ? navy : rust
    box(0, 0, 0, 1.942, 2.039, 0.107, tone, 'steel')
    for (const s of sides) {
      box(0.927 * s, 0, 0.071, 0.065, 2.112, 0.072, iron, 'steel')
      box(0, 0.957 * s, 0.076, 1.761, 0.052, 0.068, zinc, 'steel')
      for (const h of [-0.8, 0.8])
        add(disc, 0.871 * s, h, 0.104, 0.043, 0.046, 0.043, amber, 'steel', 0, half)
    }
    box(0, 1.027, 0.099, 1.58, 0.05, 0.093, arcLamp, 'far')
    if (aft) {
      box(0, 0.227, 0.097, 1.703, 1.112, 0.067, ink, 'steel')
      display('radar', 0, 0.234, 0.137, 1.563, 0.947)
      for (let j = 0; j < 5; j++) {
        const x = -0.642 + 0.323 * j
        box(x, -0.57, 0.081, 0.236, 0.29, 0.072, ink, 'steel')
        add(disc, x, -0.576, 0.114, 0.069, 0.046, 0.069, j === 2 ? amber : zinc, 'steel', 0, half)
        box(x, -0.51, 0.146, 0.033, 0.118, 0.027, white)
      }
    } else {
      // Paired pressure dials, valve spokes and return lines.
      for (const s of sides) {
        const x = 0.442 * s
        pipe([x, -1.397, 0.098], [x, 0.43, 0.098], 0.069, zinc, 'steel')
        for (const y of [-1.136, -0.57, 0.094])
          add(disc, x, y, 0.098, 0.109, 0.088, 0.109, iron, 'steel')
        add(disc, x, 0.443, 0.087, 0.31, 0.144, 0.31, ink, 'steel', 0, half)
        add(disc, x, 0.443, 0.169, 0.257, 0.029, 0.257, white, 'grain', 0, half)
        box(x, 0.443, 0.198, 0.044, 0.398, 0.016, ink, 'grain', 0, 0, s * 0.63)
        add(disc, x, -0.231, 0.154, 0.129, 0.127, 0.129, iron, 'steel', 0, half)
        add(sheave, x, -0.231, 0.231, 1.09, 1.09, 0.87, orange, 'steel')
        for (let i = 0; i < 3; i++)
          box(x, -0.231, 0.224, 0.432, 0.033, 0.035, amber, 'grain', 0, 0, (i * Math.PI) / 3)
      }
    }
  })
  local(4.262, 1.61, 26.167, 0, () => {
    box(0, 0, 0, 1.13, 1.378, 0.084, ink, 'steel')
    display(aft ? 'manifest' : 'caution', 0, 0.253, 0.049, 1.01, 0.638)
    for (let i = 0; i < 5; i++)
      box(0, -0.143 - 0.098 * i, 0.064, 0.902, 0.056, 0.072, zinc, 'steel')
  })
}

function landings(k, display) {
  const { box, local } = k
  for (const s of sides) {
    local(8.45 * s, 5.24, 20.585 * s, half * s, () => {
      // Set the directions left of the muzzle in the first-person view.
      display(s > 0 ? 'aftRoute' : 'fwdRoute', -0.754, 0.43, 0.028, 1.292, 0.348)
      for (let i = 0; i < 5; i++)
        box(0.19 + 0.238 * i, 0.4, 0.028, 0.122, 0.429, 0.022, amber, 'grain', 0, 0, -0.39)
      for (const t of sides)
        for (let i = 0; i < 2; i++)
          for (const a of sides)
            box(
              t * (0.54 + i * 0.437),
              0.036,
              0.887 + a * 0.21,
              0.125,
              0.017,
              0.496,
              paper,
              'grain',
              -a * t * 0.57,
            )
    })
  }
  for (let i = 0; i < 11; i++)
    box(8.91 + i * 0.294, 3.011, -6.979, 0.129, 0.557, 0.038, amber, 'grain', 0, 0, -0.39)
  // Identify the open forward roof from the ladder. The gallery route
  // runs to port, around the exposed pump.
  local(3.61, 5.81, -32.611, 0, () => {
    box(0, 0, 0, 2.14, 0.943, 0.057, ink, 'steel')
    display('fwd', 0, 0, 0.033, 2.01, 0.846)
    for (const x of [-1.53, -2.04, -2.55])
      for (const a of sides)
        box(x, a * 0.151, 0, 0.123, 0.457, 0.057, amber, 'grain', 0, 0, -a * 0.698)
  })
}

export function freighterScenery(k, map) {
  const { local } = k
  const screens = printAtlas(k, {
    radar,
    manifest,
    caution,
    up,
    aft: (c) => designation(c, 'AFT  06', 'SILVER CAPE', '#143a53'),
    fwd: (c) => designation(c, 'FWD  01', 'MACHINE BAY', '#9b3f26'),
    aftRoute: (c) => wayfinding(c, true),
    fwdRoute: (c) => wayfinding(c, false),
  })
  deck(k)
  const skins = new Map()
  let count = 0
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material } = b
    if (material === 'rail')
      local(x, 0, z, x ? -half * Math.sign(x) : z > 0 ? Math.PI : 0, () =>
        guard(k, Math.max(w, d), true),
      )
    else if (material === 'pale') timberCrate(k, x, 0, z, w, h, d)
    else if (material === 'locker') local(x, 0, z, 0, () => locker(k, w, h, d))
    else if (material === 'cargo') {
      const length = Math.max(w, d),
        n = Math.round(length / 0.325)
      if (!skins.has(n)) skins.set(n, corrugation(n))
      const mount = { ends: [] }
      for (const l of map.ladders) {
        if (l.top <= y || l.bottom >= y + h) continue
        const u = d > w ? z - l.z : l.x - x
        const v = d > w ? l.x - x : l.z - z
        if (Math.abs(u) < length / 2 && Math.abs(Math.abs(v) - 1.24) < 0.01)
          Object.assign(mount, { side: Math.sign(v), x: u })
        else if (Math.abs(v) < 1.24 && Math.abs(Math.abs(u) - length / 2) < 0.01)
          mount.ends.push(Math.sign(u))
      }
      for (let i = 0; i < Math.round(h / 2.62); i++)
        local(x, y + i * 2.62, z, d > w ? half : 0, () =>
          container(
            k,
            length,
            loads[(count++ + (z < -7 ? 2 : 0)) % loads.length],
            skins.get(n),
            mount,
          ),
        )
    } else if (material === 'loadControl') {
      if (b.detail === 'roof') count++ // Retain the surrounding cargo livery.
      controlArt(k, b, screens.display, arcLamp, sheave)
    } else if (material === 'reefer' || material === 'reeferRoof') reefer(k, b)
    else if (material === 'hullPanel') bulkhead(k, b)
    else if (['walkway', 'coaming', 'serviceLevel', 'bridgeRoof'].includes(material))
      freighterWalk(k, b)
    else if (['manifest', 'helm', 'switchgear', 'pump'].includes(material))
      equipment(k, b, screens.display)
    else cranePart(k, b, screens.display)
  }
  shipLadders(k, map)
  accessMarks(k, map)
  stations(k, screens.display)
  landings(k, screens.display)
  screens.finish()
}
