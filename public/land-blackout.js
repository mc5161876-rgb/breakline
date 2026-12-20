import { coverRail } from './land-cover.js'
import { coverHeight } from './structures.js'
import { observationWindows, operatingTheatre } from './ward-horror.js'
import { wardSigns } from './blackout-signs.js'
import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'
import { timberCrate } from './works-detail.js'

const pi = Math.PI,
  half = pi / 2,
  sides = [-1, 1]
const mint = 0x7eae9e,
  putty = 0xb3b6a7,
  tile = 0xd0d7c7,
  teal = 0x225557,
  black = 0x132124,
  red = 0xa22f26,
  chrome = 0x9bb3b6
const cold = new T.Color(3.1, 4.3, 4.6),
  alert = new T.Color(5, 0.24, 0.06)
const disc = new T.CylinderGeometry(1, 1, 1, 24)
const hazardRing = new T.RingGeometry(0.78, 1, 32)
const patch = new T.CircleGeometry(1, 9)

function emblem({ box }, x, y, z, r, c) {
  box(x, y, z, r, 0.32 * r, 0.02, c)
  box(x, y, z + 0.001, 0.32 * r, r, 0.02, c)
}
function board({ box, label }, x, y, z, w, name, tint = teal) {
  box(x, y, z, w, 0.62, 0.06, tint, 'steel')
  label(x, y, z + 0.034, w - 0.15, 0.43, name, cold)
}
// The universal biohazard shape drawn as overlapping crescents.
function isolation(k) {
  const yellow = 0xe5b74c
  k.box(0, 1.18, 0.262, 0.53, 0.53, 0.02, yellow, 'steel', 0, 0, pi * 0.25)
  k.add(hazardRing, 0, 1.18, 0.277, 0.127, 0.127, 1, black)
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * pi) / 3,
      u = Math.sin(a),
      v = Math.cos(a)
    k.add(patch, 0.105 * u, 1.18 + 0.105 * v, 0.279, 0.127, 0.127, 1, black)
    k.add(patch, 0.157 * u, 1.18 + 0.157 * v, 0.281, 0.084, 0.084, 1, yellow)
  }
  k.add(patch, 0, 1.18, 0.284, 0.033, 0.033, 1, yellow)
  k.box(0, 0.605, 0.114, 1.49, 0.264, 0.028, black, 'steel')
  k.label(0, 0.605, 0.135, 1.378, 0.207, 'QUARANTINE', yellow)
}
// Inset disused double doors. The wired portholes are opaque to match cover.
function doors(k, open) {
  const { box, add } = k
  box(0, 1.39, 0.04, 3.24, 2.78, 0.06, black, 'steel')
  for (const s of sides) {
    box(0.77 * s, 1.33, 0.078, 1.515, 2.64, 0.05, open ? teal : 0x466865, 'steel')
    box(0.77 * s, 0.23, 0.108, 1.49, 0.37, 0.022, chrome, 'steel')
    for (const [r, z, c] of [
      [0.338, 0.11, chrome],
      [0.294, 0.12, black],
      [0.24, 0.125, 0x233337],
    ])
      add(disc, 0.6 * s, 1.84, z, r, 0.017, r, c, 'steel', 0, half)
    box(0.76 * s, 1.06, 0.118, 1.19, 0.073, 0.084, black, 'steel')
    box(0.19 * s, 1.04, 0.162, 0.045, 0.52, 0.045, chrome, 'steel')
  }
  if (!open) doorsTape(k)
}
function doorsTape(k) {
  const { box } = k
  isolation(k)
  for (const s of sides) {
    box(0, 1.18, 0.225, 3.5, 0.18, 0.032, 0xd5a441, 'grain', 0, 0, s * 0.28)
    for (let i = -6; i <= 6; i++)
      box(
        i * 0.25,
        1.18 + s * i * 0.072,
        0.244,
        0.115,
        0.183,
        0.006,
        black,
        'grain',
        0,
        0,
        s * 0.28,
      )
  }
}
function partition(k, b) {
  const { x, z, h, w, d, material: m } = b,
    { box, local, rand, add } = k
  box(x, h / 2, z, w, h, d, putty, 'cast')
  box(x, 0.86, z, w + 0.013, 1.72, d + 0.013, m === 'pillar' ? teal : mint, 'cast')
  box(x, 1.7, z, w + 0.04, 0.074, d + 0.04, teal, 'steel')
  box(x, 0.94, z, w + 0.055, 0.12, d + 0.055, 0x526b63, 'steel')
  box(x, 0.09, z, w + 0.031, 0.18, d + 0.031, black, 'cast')
  for (const s of sides) {
    const long = w > d,
      span = long ? w : d
    if (span < 1.5 || (Math.abs(x) > 18 && x * s > 0) || (Math.abs(z) > 24 && z * s > 0)) continue
    local(
      x + (long ? 0 : (s * w) / 2),
      0,
      z + (long ? (s * d) / 2 : 0),
      long ? (s === 1 ? 0 : pi) : s * half,
      () => {
        // Islands of flaking paint and damp trails beneath failed ceiling seams.
        for (let i = 0; i < span * 0.48; i++) {
          const a = (rand() - 0.5) * (span - 0.9),
            t = rand()
          for (let j = 0; j < 9; j++) {
            const dry = j > 4,
              px = a + (rand() - 0.5) * 0.56
            add(
              patch,
              px,
              dry ? 0.1 + rand() * 1.46 : 4.97 - rand() * 0.4,
              0.011 + j * 0.0005,
              0.025 + rand() * 0.13,
              rand() * (dry ? 0.118 : 0.44) + 0.023,
              1,
              dry ? (t > 0.5 ? 0x717a65 : 0x9da899) : 0x878775,
              'grain',
              0,
              0,
              rand(),
            )
            if (!dry) {
              const len = rand() * 1.46
              box(px, 5.02 - len / 2, 0.004, 0.012 + rand() * 0.022, len, 0.002, 0x8b8777)
            }
          }
        }
        if (m === 'triage') {
          const outward = s * z > 0
          if (outward) {
            k.box(0, 0.435, 0.073, 3.18, 0.87, 0.112, teal, 'steel')
            k.local(0, -0.39, 0.035, 0, () => doorsTape(k))
          } else doors(k, true)
          board(
            k,
            0,
            3.18,
            0.114,
            3.35,
            outward ? (z > 0 ? 'EMERGENCY' : 'QUARANTINE') : z > 0 ? 'WARD   04' : 'WARD   06',
            outward ? red : teal,
          )
          if (!outward || z > 0)
            for (const t of sides) emblem(k, t * 2.22, 3.18, 0.045, 0.68, outward ? alert : tile)
          box(0, 3.63, 0.14, 1.2, 0.09, 0.14, outward ? alert : cold, 'far')
          // Folded evacuation bulletins and empty fire-hose cases.
          for (const t of sides) {
            const a = t * 3.15
            box(a, 1.99, 0.045, 1.23, 1.61, 0.064, chrome, 'steel')
            box(a, 1.99, 0.08, 1.144, 1.54, 0.024, black)
            if (t > 0) {
              box(a, 2.42, 0.11, 0.917, 0.23, 0.04, red, 'steel')
              k.label(a, 2.42, 0.135, 0.814, 0.156, 'FIRE HOSE', tile)
              add(disc, a, 1.85, 0.121, 0.411, 0.07, 0.411, red, 'steel', 0, half)
              add(disc, a, 1.85, 0.167, 0.116, 0.04, 0.116, black, 'steel', 0, half)
              k.pipe([a - 0.391, 1.85, 0.144], [a - 0.326, 1.31, 0.144], 0.049, red)
            } else
              for (let i = 0; i < 6; i++) {
                const px = a - 0.293 + 0.567 * (i % 2),
                  py = 2.48 - 0.481 * Math.floor(i / 2)
                box(px, py, 0.107, 0.36, 0.437, 0.012, tile, 'grain', 0, 0, (i - 2.5) * 0.07)
                for (let n = 0; n < 5; n++)
                  box(
                    px,
                    py + 0.107 - 0.041 * n,
                    0.12,
                    0.253,
                    0.021,
                    0.008,
                    n === 0 ? teal : 0x818982,
                  )
              }
          }
        } else if (m === 'north' || m === 'south') {
          doors(k, false)
          board(k, 0, 3.18, 0.11, 1.7, 'EXIT', 0x1e614c)
          for (const t of [-14, -9, -5, 5, 9, 14]) {
            box(t, 2.23, 0.05, 3.25, 1.77, 0.075, black, 'steel')
            for (let i = -3; i <= 3; i++)
              box(
                t + i * 0.44,
                2.23,
                0.098,
                0.402,
                1.6,
                0.026,
                i === -1 ? 0x485651 : 0x243839,
                'steel',
              )
            for (let i = 0; i < 5; i++)
              box(
                t,
                2.98 - i * 0.18,
                0.14,
                3.28,
                0.12,
                0.03,
                chrome,
                'steel',
                -0.01,
                0.45,
                i === 4 ? t * 0.009 : 0,
              )
          }
        } else if (span > 4.5 && span < 8) {
          board(k, 0, 2.67, 0.09, 3.03, x < 0 ? 'SURGERY' : 'MORGUE', x < 0 ? teal : red)
          box(0, 1.55, 0.048, 2.9, 1.38, 0.07, black, 'steel')
          for (let i = -5; i <= 5; i++)
            box(
              0,
              1.55 + i * 0.109,
              0.113,
              2.78,
              0.083,
              0.036,
              0x647671,
              'steel',
              0,
              0.3,
              i === 0 ? 0.061 : 0,
            )
        }
      },
    )
  }
}

function storage(k, b) {
  const { box, local, rand, label } = k
  const { x, z, w, d, h } = b,
    morgue = b.material === 'morgue'
  const length = Math.max(w, d),
    depth = Math.min(w, d),
    n = Math.round(length / (morgue ? 1.25 : 0.57))
  box(x, h / 2, z, w, h, d, 0x253333, 'steel')
  for (const s of sides) {
    if (morgue && s === 1) continue
    local(x, 0, z, w > d ? (s === 1 ? 0 : pi) : s * half, () => {
      const f = depth / 2,
        r = length / n
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) * r - length / 2
        if (morgue) {
          for (let j = 0; j < 4; j++) {
            const y = 0.48 + j * 0.85
            box(a, y, f + 0.019, r - 0.048, 0.802, 0.04, 0x6c7b7a, 'steel')
            box(a, y, f + 0.046, r - 0.14, 0.689, 0.022, 0x98a2a0, 'steel')
            box(a, y + 0.14, f + 0.067, 0.38, 0.116, 0.018, black, 'steel')
            label(a, y + 0.14, f + 0.081, 0.28, 0.088, ['A–01', 'A–02', 'A–03', 'A–04'][j], tile)
            box(a, y - 0.08, f + 0.096, 0.35, 0.055, 0.076, black, 'steel')
            for (const s of sides)
              box(a + r * 0.425, y + s * 0.23, f + 0.068, 0.11, 0.068, 0.065, chrome, 'steel')
          }
        } else {
          box(
            a,
            h / 2,
            f + 0.016,
            r - 0.035,
            h - 0.095,
            0.04,
            rand() > 0.5 ? 0x556f6a : 0x768881,
            'steel',
          )
          for (let j = 0; j < 4; j++)
            box(a, h - 0.25 - j * 0.056, f + 0.047, r * 0.63, 0.029, 0.017, black)
          box(a - 0.16, 1.14, f + 0.057, 0.04, 0.24, 0.074, black, 'steel')
          box(a, h - 0.57, f + 0.058, 0.19, 0.087, 0.02, tile)
        }
      }
      if (morgue) box(0, 3.52, f + 0.104, 2.82, 0.085, 0.088, alert, 'far')
    })
  }
}
// Hospital gurneys tipped onto their sides. The brake, casters and crossed
// lifting mechanism are exposed on one side, the split vinyl on the other.
function bed(k, b) {
  const { box, local, pipe, add } = k,
    l = Math.max(b.w, b.d)
  local(b.x, 0, b.z, b.w > b.d ? 0 : half, () => {
    // The steel storage compartment fills the cover behind the rails.
    // Its lip and top match the volume that stops bullets and grenades.
    box(0, 0.66, -0.09, l - 0.16, 1.28, 0.63, 0x46545b, 'steel')
    box(0, 1.285, -0.06, l - 0.15, 0.07, 0.86, chrome, 'steel')
    for (const side of sides) {
      box(side * l * 0.225, 0.69, -0.409, l * 0.43, 0.91, 0.035, teal, 'steel')
      box(side * l * 0.225, 0.91, -0.453, 0.29, 0.044, 0.08, chrome, 'steel')
    }
    box(0, 0.665, 0.291, l - 0.16, 1.2, 0.165, teal, 'steel')
    box(0, 0.665, 0.44, l - 0.29, 1.103, 0.198, 0x94aaa6, 'cast')
    box(-l * 0.27, 0.68, 0.54, 0.53, 0.91, 0.075, putty, 'cast', 0, 0, 0.063)
    for (const s of sides) {
      pipe(
        [-l * 0.41, 0.66 + s * 0.56, 0.196],
        [l * 0.41, 0.66 + s * 0.56, 0.196],
        0.044,
        chrome,
        'steel',
      )
      box(0, 0.66 + s * 0.415, -0.32, l - 0.37, 0.062, 0.077, chrome, 'steel')
      for (const t of sides) {
        pipe(
          [l * 0.31 * t, 0.66 + s * 0.41, -0.32],
          [-l * 0.31 * t, 0.66 + s * 0.41, 0.22],
          0.038,
          chrome,
          'steel',
        )
        box(l * 0.4 * t, 0.66 + s * 0.415, -0.405, 0.058, 0.055, 0.194, black, 'steel')
        add(disc, l * 0.4 * t, 0.66 + s * 0.415, -0.475, 0.109, 0.068, 0.109, black, 'steel')
      }
      box(s * (l / 2 - 0.044), 0.66, 0.043, 0.088, 1.32, 0.793, 0x8b9f98, 'steel')
      box(s * (l / 2 - 0.035), 0.65, -0.055, 0.084, 0.54, 0.185, black)
    }
    emblem(k, 0.49, 0.72, 0.549, 0.45, red)
  })
}

function surgicalLamp(k, x, y, z) {
  const { pipe, add, local } = k
  local(x, 0, z, 0, () => {
    pipe([0, 5.25, 0], [0, y + 0.83, 0], 0.095, chrome, 'steel')
    for (const s of sides) {
      pipe([0, y + 0.86, 0], [s * 0.84, y + 0.55, s * 0.19], 0.071, teal, 'steel')
      pipe([s * 0.84, y + 0.55, s * 0.19], [s * 0.84, y, s * 0.19], 0.046, chrome, 'steel')
      add(disc, s * 0.84, y, s * 0.19, 0.62, 0.22, 0.62, teal, 'steel', 0, 0.09, s * 0.21)
      add(disc, s * 0.84, y - 0.049, s * 0.19, 0.56, 0.209, 0.56, black, 'steel', 0, 0.09, s * 0.21)
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4,
          u = Math.cos(a) * 0.365,
          v = Math.sin(a) * 0.365
        add(
          disc,
          s * 0.84 + u,
          y - 0.177 + s * u * 0.21 - v * 0.09,
          s * 0.19 + v,
          0.106,
          0.035,
          0.106,
          cold,
          'far',
          0,
          0.09,
          s * 0.21,
        )
      }
    }
  })
}

function room(k, map) {
  const { box, pipe, rand, local } = k
  box(0, -0.084, 0, 36, 0.16, 48, 0x87908a, 'slab')
  // Worn tile grout, wayfinding strips, and triangular fractures.
  for (let x = -17.25; x < 18; x += 0.75) box(x, -0.002, 0, 0.012, 0.004, 48, 0x494f4b)
  for (let z = -23.25; z < 24; z += 0.75) box(0, -0.003, z, 36, 0.004, 0.012, 0x494f4b)
  for (const s of sides) {
    box(6 * s, 0.001, 0, 0.137, 0.004, 47, s > 0 ? red : teal)
    box(6 * s + 0.16, 0.001, 0, 0.049, 0.004, 47, s > 0 ? red : teal)
    box(0, 0.001, s * 14, 30, 0.005, 0.12, teal)
    for (const z of [-18, -8.5, 8.5, 18]) {
      local(6 * s, 0, z, 0, () => {
        box(0, 5.09, 0, 0.82, 0.13, 2.86, black, 'steel')
        for (const t of sides) box(t * 0.188, 5.001, 0, 0.116, 0.088, 2.64, cold, 'far')
      })
    }
  }
  for (let i = 0; i < 67; i++) {
    const x = (rand() - 0.5) * 34,
      z = (rand() - 0.5) * 46
    local(x, 0, z, rand() * pi, () => {
      for (let j = 0; j < 7; j++) {
        const size = 0.034 + rand() * 0.191
        box(
          rand() - 0.5,
          0.008 + rand() * 0.008,
          rand() - 0.5,
          size,
          0.007,
          size * 0.71,
          j < 2 ? tile : 0x636960,
          'grain',
          rand() * pi,
        )
      }
      for (let j = -2; j < 3; j++)
        box(
          j * 0.205,
          0.004,
          (j % 2) * 0.093,
          0.24,
          0.003,
          0.018,
          0x414943,
          'grain',
          j % 2 ? 0.43 : -0.43,
        )
    })
  }
  box(0, 5.31, 0, map.width, 0.12, map.depth, 0x646e68, 'cast')
  for (let z = -23; z <= 23; z++) box(0, 5.226, z, 36, 0.05, 0.035, black)
  for (let x = -17; x <= 17; x++) box(x, 5.23, 0, 0.037, 0.04, 48, black)
  for (const x of [-12, 7.7, -8.428, 13]) {
    pipe([x, 4.85, -24], [x, 4.85, 24], 0.102, 0x594643, 'steel')
    for (let z = -22; z < 24; z += 4) {
      box(x, 5.02, z, 0.062, 0.46, 0.055, black, 'steel')
      pipe([x, 4.85, z - 0.056], [x, 4.85, z + 0.056], 0.132, black, 'steel')
    }
  }
  for (let i = 0; i < 49; i++) {
    const x = Math.floor(rand() * 34) - 16.5,
      z = Math.floor(rand() * 46) - 22.5
    box(x, 5.235, z, 0.964, 0.034, 0.963, black)
    const aboveGallery = x >= -12 && x <= -6 && Math.abs(z) < 10
    if (i % 3)
      box(
        x + 0.006,
        aboveGallery ? 5.164 : 4.89,
        z,
        0.931,
        0.048,
        0.91,
        putty,
        'cast',
        0,
        aboveGallery ? 0.071 : 0.65,
        0.067,
      )
    else
      for (const s of sides) {
        const end = 3.87 + rand()
        pipe(
          [x + s * 0.15, 5.23, z],
          [x + 0.21 * s, aboveGallery ? 5.048 : end, z + 0.14],
          0.017,
          black,
        )
      }
  }
  box(13, 5.07, -3.4, 1.94, 0.16, 0.47, cold, 'far')
  // Power lines sag in the open lintels above player and crate headroom.
  for (const z of [-12, 12, -2, 5.6])
    for (const side of sides) {
      const axle = Math.abs(z) === 12 ? side * 6.03 : side * 12.7
      for (let j = 0; j < 3; j++) {
        const linePoint = (u) => [
          axle + u * 1.7,
          5.22 - (1 - u * u) * (1.48 - 0.18 * j),
          z + 0.104 * j + u * 0.073,
        ]
        for (let i = -6; i < 6; i++)
          pipe(linePoint(i / 6), linePoint((i + 1) / 6), 0.024, j === 2 ? 0x572c20 : black)
      }
    }
  wardSigns(k)
  // A flat-line monitor under the stalled operating lamps.
  local(-17.99, 0, -1.52, half, () => {
    box(0, 2, 0.06, 3.2, 2, 0.115, black, 'steel')
    box(0, 2, 0.13, 3.06, 1.86, 0.067, 0x152c2e)
    for (let i = -4; i <= 4; i++) box(0, 2 + i * 0.185, 0.168, 3.02, 0.012, 0.005, 0x26554c)
    for (let i = -7; i <= 7; i++) box(i * 0.187, 2, 0.168, 0.012, 1.81, 0.005, 0x26554c)
    k.label(-1.03, 2.62, 0.177, 0.654, 0.25, 'ECG', cold)
    k.label(0.97, 2.52, 0.177, 0.78, 0.47, '000', alert)
    box(0, 1.79, 0.178, 2.88, 0.028, 0.014, new T.Color(0.3, 2.6, 1.1), 'far')
    box(-0.59, 1.9, 0.178, 0.028, 0.22, 0.014, new T.Color(0.3, 2.6, 1.1), 'far')
    for (const t of sides) {
      box(0, 2 + t * 1.25, 0.039, 5.84, 0.18, 0.12, chrome, 'steel')
      for (let i = -3; i < 4; i++)
        box(i * 0.762, 2 + t * 1.25, 0.11, 0.24, 0.132, 0.044, i % 2 ? black : red, 'steel')
    }
  })
  surgicalLamp(k, 0, 4.1, 0)
  surgicalLamp(k, -13, 3.75, -0.85)
}

// Both sides of the theatre fascia are visible. Directional warning bars
// and grille blades keep the active windows distinct from solid wall bays.
function gallery(k) {
  const { box, add, pipe, local } = k
  const warning = 0xefaa44
  for (const s of sides) {
    local(-6.21, 0, 0, s * half, () => {
      const f = 0.134
      for (const [a, b] of [
        [-9.14, -2.72],
        [-0.34, 9.14],
      ])
        box((-(a + b) * s) / 2, 2.648, f, b - a, 0.227, 0.058, teal, 'steel')
      box(0, 5.061, f, 18.28, 0.11, 0.049, mint, 'steel')
      for (const [lo, hi, sill, top] of [
        [-7.7, -4.26, 3.28, 4.77],
        [-2.72, -0.34, 2.53, 4.86],
        [1.41, 4.92, 3.18, 4.77],
        [6.01, 7.72, 3.36, 4.77],
      ]) {
        const x = (-(lo + hi) * s) / 2,
          w = hi - lo
        const tape = sill === 2.53
        for (const t of sides)
          box(
            x + (t * (w + 0.062)) / 2,
            (sill + top) / 2,
            f,
            0.071,
            top - sill,
            0.101,
            black,
            'steel',
          )
        box(x, top + 0.045, f, w + 0.14, 0.097, 0.108, teal, 'steel')
        if (!tape) box(x, sill - 0.046, f, w + 0.14, 0.087, 0.146, chrome, 'steel')
        else
          for (let i = -4; i <= 4; i++)
            box(
              x + i * 0.234,
              top + 0.042,
              f + 0.066,
              0.113,
              0.084,
              0.015,
              warning,
              'steel',
              0,
              0,
              -0.54,
            )
      }
      board(k, -0.536 * s, 4.28, 0.169, 1.53, 'SURGERY')
      emblem(k, -0.536 * s, 3.51, 0.174, 0.552, teal)
      for (const a of [-8.45, -3.5, 5.46, 8.45]) {
        const x = -a * s
        box(x, 4.03, 0.149, 0.741, 1.16, 0.053, teal, 'steel')
        box(x, 4.03, 0.18, 0.676, 1.08, 0.032, black, 'steel')
        for (let i = -5; i <= 5; i++)
          box(x, 4.035 + i * 0.09, 0.203, 0.63, 0.049, 0.047, chrome, 'steel', 0, 0.48)
        box(x, 3.17, 0.148, 0.573, 0.237, 0.057, black, 'steel')
        for (let i = 0; i < 3; i++)
          box(
            x + (i - 1) * 0.147,
            3.17,
            0.188,
            0.075,
            0.125,
            0.031,
            i === 1 ? (a > 0 ? alert : cold) : putty,
            i === 1 ? 'far' : 'steel',
          )
      }
    })
  }
  // Filter cartridges and an extraction fan above each trauma entrance.
  for (const s of sides) {
    local(-6.05, 0, 12 * s, s > 0 ? pi : 0, () => {
      box(0, 2.412, 0.31, 3.11, 0.284, 0.075, teal, 'steel')
      for (let i = -5; i <= 5; i++)
        box(i * 0.264, 2.414, 0.355, 0.143, 0.19, 0.027, warning, 'steel', 0, 0, -0.43)
      box(0, 3.81, 0.319, 2.82, 1.88, 0.078, chrome, 'steel')
      box(0, 3.81, 0.37, 2.69, 1.77, 0.052, black, 'steel')
      for (const t of sides) {
        const x = t * 0.67
        add(hazardRing, x, 3.81, 0.41, 0.57, 0.57, 1, mint, 'steel')
        for (let i = 0; i < 6; i++) {
          const a = (i * pi) / 3
          box(
            x + Math.sin(a) * 0.237,
            3.81 + Math.cos(a) * 0.237,
            0.423,
            0.142,
            0.4,
            0.036,
            putty,
            'steel',
            0,
            0.23,
            -a + 0.26,
          )
        }
        add(disc, x, 3.81, 0.464, 0.143, 0.086, 0.143, teal, 'steel', 0, half)
        for (let i = -4; i <= 4; i++)
          box(x + i * 0.132, 3.81, 0.525, 0.016, 1.58, 0.021, chrome, 'steel')
      }
      pipe([-1.4, 3.81, 0.557], [1.4, 3.81, 0.557], 0.019, chrome, 'steel')
    })
  }
  // Under-deck work lights mark the lower route. No additional dynamic
  // lights are needed, even when the whole gallery is in the camera frustum.
  for (const z of [-8, -4, 0, 4, 8]) {
    box(-7.35, 2.219, z, 1.64, 0.099, 0.32, black, 'steel')
    box(-7.35, 2.163, z, 1.55, 0.024, 0.188, cold, 'far')
  }
  for (const [z, width] of [
    [-7.08, 1.92],
    [3.42, 2.8],
  ]) {
    local(-11.7, 2.53, z, -half, () => {
      box(0, -0.137, 0.029, width, 0.168, 0.077, teal, 'steel')
      for (const s of sides) box(s * (width / 2 - 0.24), -0.139, 0.075, 0.29, 0.064, 0.034, warning)
      for (const s of sides)
        pipe([s * 0.789, -0.25, -0.1], [s * 0.789, -0.025, -0.48], 0.031, chrome)
    })
  }
}

export function blackoutScenery(k, map, scene) {
  if (scene) {
    quarantine(scene)
    observationWindows(k, scene)
  }
  curtains(k)
  room(k, map)
  gallery(k)
  operatingTheatre(k, scene)
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material: m } = b
    if (m === 'ceiling') continue
    if (m === 'pale') timberCrate(k, x, y, z, w, h, d)
    else if (m === 'locker' || m === 'morgue') storage(k, b)
    else if (m === 'bed') {
      bed(k, b)
      if (b.h === coverHeight) coverRail(k, b, 'gurney')
    } else if (m === 'table') {
      k.box(x, 0.163, z, w * 0.94, 0.198, d * 0.84, chrome, 'steel')
      k.box(x, 0.436, z, w * 0.69, 0.472, d * 0.756, 0x4b605c, 'steel')
      for (const a of sides) {
        k.box(x + a * 0.42, 0.439, z, 0.069, 0.384, d * 0.53, chrome, 'steel')
        k.pipe(
          [x + a * 0.631, 0.641, z - 0.931],
          [x + a * 0.631, 0.641, z + 0.931],
          0.035,
          chrome,
          'steel',
        )
        for (const t of sides) {
          k.pipe(
            [x + a * 0.45, 0.641, z + t * 0.84],
            [x + a * 0.631, 0.641, z + t * 0.84],
            0.029,
            chrome,
            'steel',
          )
          k.add(
            disc,
            x + a * 0.58,
            0.095,
            z + t * 1.01,
            0.092,
            0.075,
            0.092,
            black,
            'steel',
            0,
            0,
            half,
          )
        }
      }
      k.box(x, 0.649, z, w - 0.099, 0.119, d, black, 'steel')
      for (let j = -1; j <= 1; j++)
        k.box(x, 0.721, z + j * 0.95, w - 0.14, 0.031, 0.91, teal, 'cast')
    } else partition(k, b)
  }
}

// Each tile is painted once, then projected over the matching surface.
// Marks are a single non-shadowing batch, released with the landscape.
function quarantine(scene) {
  const c = canvas(1024),
    random = seeded(5124)
  function stroke(points, tint, width) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.strokeStyle = tint
    c.lineWidth = width
    c.stroke()
  }
  function hand(tint) {
    c.fillStyle = tint
    c.beginPath()
    c.moveTo(199, 365)
    c.bezierCurveTo(180, 288, 109, 276, 109, 237)
    c.bezierCurveTo(114, 206, 158, 258, 181, 263)
    c.lineTo(177, 199)
    c.lineTo(309, 185)
    c.bezierCurveTo(343, 232, 285, 328, 296, 360)
    c.closePath()
    c.fill()
    for (const [x, y, u, v, w] of [
      [198, 214, 143, 80, 34],
      [233, 215, 211, 42, 36],
      [266, 206, 284, 62, 32],
      [297, 207, 351, 112, 28],
    ]) {
      const mid = [x * 0.48 + u * 0.52 - 4, y * 0.48 + v * 0.52]
      stroke([[x, y], mid, [u, v]], tint, w * 0.87)
      stroke([[x, y], mid], tint, w)
    }
  }
  // A frosted porthole with a palm against the inside and fractured glass.
  c.save()
  c.beginPath()
  c.arc(256, 256, 246, 0, 2 * pi)
  c.clip()
  const fog = c.createRadialGradient(233, 126, 32, 239, 260, 297)
  fog.addColorStop(0, '#effff2')
  fog.addColorStop(0.66, '#92c9be')
  fog.addColorStop(1, '#395553')
  c.fillStyle = fog
  c.fillRect(0, 0, 512, 512)
  c.save()
  c.translate(12, 0)
  c.rotate(0.055)
  c.shadowBlur = 17
  c.shadowColor = '#15281e'
  hand('#142324')
  stroke(
    [
      [245, 330],
      [209, 513],
    ],
    '#152324',
    94,
  )
  c.restore()
  for (let i = 0; i < 12; i++) {
    const a = i * 0.53 + random() * 0.22,
      points = [[364, 298]]
    for (let j = 1; j <= 6; j++) {
      const d = j * (22 + random() * 22)
      points.push([364 + Math.sin(a) * d + 12 * random(), 298 + Math.cos(a) * d + 12 * random()])
    }
    stroke(points, '#152122', 3)
    stroke(
      points.map(([x, y]) => [x + 2, y + 2]),
      '#c9e5e4',
      1.7,
    )
  }
  for (let i = 0; i < 1800; i++)
    c.clearRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 4)
  c.restore()
  // Rusty streaks of different widths left by jammed wheels being dragged.
  c.save()
  c.translate(512, 0)
  for (let i = 0; i < 425; i++) {
    const u = random(),
      a = u < 0.42 ? 168 : u < 0.84 ? 354 : 243
    const x = a + 84 * (random() + random() - 1),
      y = 24 + random() * 307
    const len = (472 - y) * (0.25 + random() * 0.75)
    stroke(
      [
        [x, y],
        [x - 12, y + len * 0.52],
        [x + random() * 13, y + len],
      ],
      i % 3 ? '#3d211784' : '#60352570',
      1 + random() * 10,
    )
  }
  c.restore()
  // Partial hand impressions with fingertip streaks on the lower tilework.
  c.save()
  c.translate(0, 512)
  hand('#48291e')
  for (const x of [112, 143, 211, 284, 351]) {
    const y = x === 112 ? 245 : 120
    for (let i = 0; i < 8; i++)
      stroke(
        [
          [x + random() * 15, y],
          [x + random() * 8 + 24, 331 + 145 * random()],
        ],
        '#5438277c',
        1 + random() * 4,
      )
  }
  c.restore()
  c.save()
  c.translate(512, 512)
  const letters = {
    D: [
      [
        [0, 100],
        [4, 0],
        [41, 12],
        [57, 58],
        [45, 87],
        [0, 100],
      ],
    ],
    O: [
      [
        [19, 3],
        [2, 27],
        [2, 83],
        [27, 99],
        [51, 79],
        [55, 25],
        [31, 4],
        [16, 4],
      ],
    ],
    N: [
      [
        [0, 104],
        [3, 0],
        [54, 99],
        [54, 2],
      ],
    ],
    T: [
      [
        [0, 3],
        [60, 0],
      ],
      [
        [32, 2],
        [25, 105],
      ],
    ],
    P: [
      [
        [0, 103],
        [5, 0],
        [46, 8],
        [54, 47],
        [4, 56],
      ],
    ],
    E: [
      [
        [51, 0],
        [3, 1],
        [0, 103],
        [56, 92],
      ],
      [
        [3, 58],
        [45, 52],
      ],
    ],
  }
  for (const [line, word] of ['DONT', 'OPEN'].entries()) {
    c.save()
    c.translate(49, 72 + line * 188)
    c.rotate(-0.09)
    for (const char of word) {
      c.save()
      c.translate(0, random() * 29)
      c.rotate((random() - 0.5) * 0.27)
      for (const path of letters[char]) {
        stroke(path, '#39221c', 14)
        stroke(
          path.map(([x, y]) => [x + 12, y - 5]),
          '#583725bd',
          4,
        )
      }
      c.restore()
      c.translate(99, 0)
    }
    c.restore()
  }
  stroke(
    [
      [283, 126],
      [294, 78],
    ],
    '#39221c',
    10,
  )
  stroke(
    [
      [64, 447],
      [466, 387],
      [295, 428],
    ],
    '#402419',
    12,
  )
  c.restore()
  // Thin out the edges and break up the paint at close range.
  for (let i = 0; i < 31500; i++) {
    const x = random() * 1024,
      y = random() * 1024
    if (x > 512 || y > 512) c.clearRect(x, y, random() * 3, random() * 9)
  }
  const vertices = [],
    uv = [],
    indices = []
  function mark(slot, x, y, z, w, h, turn = 0, floor = false, tilt = 0) {
    const co = Math.cos(turn),
      si = Math.sin(turn),
      n = vertices.length / 3
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const u = (a * Math.abs(w) * Math.cos(tilt) - b * h * Math.sin(tilt)) / 2
      const v = (a * Math.abs(w) * Math.sin(tilt) + b * h * Math.cos(tilt)) / 2
      vertices.push(
        x + u * co - (floor ? v * si : 0),
        y + (floor ? 0 : v),
        z - u * si - (floor ? v * co : 0),
      )
      uv.push(
        ((slot % 2) + 0.5 + (w < 0 ? -a : a) * 0.496) * 0.5,
        1 - (Math.floor(slot / 2) + 0.5 - b * 0.496) * 0.5,
      )
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (const s of sides) {
    const angle = s === 1 ? 0 : pi
    for (const a of sides) {
      mark(0, s * a * 0.6, 1.84, s * 23.86, -a * 0.5, 0.5, angle + pi, false, a * 0.24)
      mark(2, s * a * 1.99, 1.93, s * 12.311, -a * 0.56, 0.71, angle, false, a * 0.35)
      mark(2, s * a * 0.86, 1.81, s * 23.86, 0.72, 0.83, angle + pi, false, -a * 0.45)
    }
    mark(2, -s * 2.08, 2.21, s * 11.686, 0.63, 0.92, angle + pi, false, -0.52)
    mark(3, s * 9.39, 2.42, s * 12.313, 2.6, 1.73, angle)
    mark(1, s * 0.32, 0.007, s * 14.28, 1.77, 4.8, angle, true)
    mark(1, s * 2.68, 0.008, s * 16.72, 1.77, 6.14, angle - half, true)
    mark(2, s * 1.38, 0.009, s * 14.54, 0.47, 0.67, angle + 0.65, true)
  }
  mark(1, 10.65, 0.008, -3.91, 2.09, 8.32, -half, true)
  mark(1, 14.24, 0.0085, -2.06, 2.07, 4.95, pi - 0.36, true)
  mark(2, 15.794, 1.89, -0.33, 0.66, 0.93, -half, false, -0.45)
  mark(2, 15.794, 1.57, 0.37, 0.74, 0.86, -half, false, 0.36)
  mark(3, -15.83, 2.56, -6.31, 3.15, 2.35)
  mark(2, -14.41, 1.61, -6.31, 0.72, 0.92, 0, false, -0.25)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map: texture(c),
      transparent: true,
      depthWrite: false,
      roughness: 0.88,
    }),
  )
  mesh.name = 'landscape • quarantine'
  mesh.receiveShadow = true
  scene.add(mesh)
}

// Pleated screens cling to solid walls. Their lower hems sag independently
// where a hook has pulled out, leaving sightlines across the room open.
function curtains(k) {
  const random = seeded(893)
  for (const [x, z, angle, w] of [
    [-17.83, -4.91, half, 2.65],
    [-9.39, -3.94, -half, 1.35],
    [-9.39, 10.87, -half, 1.49],
    [8.47, -10.95, -half, 1.42],
  ]) {
    const sheet = new T.PlaneGeometry(w, 3.61, 74, 12)
    const p = sheet.attributes.position
    for (let i = 0; i < 75; i++) {
      const fold = i * 0.83 + 0.27 * Math.sin(i * 0.36),
        rip = random() * 0.15
      for (let j = 0; j < 13; j++) {
        const n = i + j * 75,
          t = j / 12
        const sag = Math.exp(-((i - 58) ** 2) / 255)
        p.setXYZ(
          n,
          p.getX(n) + 0.064 * t * Math.cos(i * 0.24),
          p.getY(n) - 0.79 * sag * (1 - 0.48 * t) + t * rip,
          0.084 * Math.cos(fold + t * 0.46) + t * 0.028,
        )
      }
    }
    sheet.computeVertexNormals()
    k.local(x, 2.64, z, angle, () => {
      k.add(sheet, 0, 0, 0, 1, 1, 1, 0x94b5ac, 'cast')
      k.pipe([-w / 2, 1.94, 0], [w / 2, 1.94, 0], 0.035, chrome, 'steel')
      for (let i = 0; i < 75; i += 5) {
        if (i >= 48 && i < 68) continue
        k.pipe([p.getX(i), 1.94, 0], [p.getX(i), p.getY(i), p.getZ(i)], 0.013, black)
      }
      for (const s of sides) k.pipe([s * w * 0.42, 1.94, 0], [s * w * 0.42, 2.6, 0], 0.019, chrome)
    })
  }
}

// The light falls away before the eyes fade behind sealed glass. Nothing crosses a sightline or
// leaves the recess and it stays visible at t=0 with reduced motion enabled.
export function blackoutHaunting(group) {
  const sight = group.getObjectByName('landscape • isolation')
  if (!sight) return () => {}
  const pulse = sight.userData.vigil
  return (t) => {
    const phase = t % 17
    const still = t === 0
    const surge = Math.exp(-Math.pow((phase - 12.74) * 2.9, 2))
    const dim = Math.exp(-Math.pow((phase - 11.36) * 1.23, 4))
    pulse.value = still ? 1 : 0.91 + 0.087 * Math.sin(t * 2.6) + 0.34 * surge - 0.71 * dim
  }
}
