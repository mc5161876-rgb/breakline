import * as T from './three.js'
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
const patch = new T.CircleGeometry(1, 9)

function emblem({ box }, x, y, z, r, c) {
  box(x, y, z, r, 0.32 * r, 0.02, c)
  box(x, y, z + 0.001, 0.32 * r, r, 0.02, c)
}
function board({ box, label }, x, y, z, w, name, tint = teal) {
  box(x, y, z, w, 0.62, 0.06, tint, 'steel')
  label(x, y, z + 0.034, w - 0.15, 0.43, name, cold)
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
  if (!open)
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
          doors(k, !outward)
          board(
            k,
            0,
            3.18,
            0.114,
            3.35,
            outward ? 'EMERGENCY' : z > 0 ? 'WARD   04' : 'WARD   06',
            outward ? red : teal,
          )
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
  for (const x of [-12, 7.7, -7.7, 13]) {
    pipe([x, 4.85, -24], [x, 4.85, 24], 0.102, 0x594643, 'steel')
    for (let z = -22; z < 24; z += 4) {
      box(x, 5.02, z, 0.062, 0.46, 0.055, black, 'steel')
      pipe([x, 4.85, z - 0.056], [x, 4.85, z + 0.056], 0.132, black, 'steel')
    }
  }
  for (let i = 0; i < 27; i++) {
    const x = Math.floor(rand() * 34) - 16.5,
      z = Math.floor(rand() * 46) - 22.5
    box(x, 5.235, z, 0.964, 0.034, 0.963, black)
    if (i % 3) box(x + 0.006, 4.89, z, 0.931, 0.048, 0.91, putty, 'cast', 0, 0.65, 0.067)
    else
      for (const s of sides)
        pipe([x + s * 0.15, 5.23, z], [x + 0.21 * s, 3.87 + rand(), z + 0.14], 0.017, black)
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
  for (const s of sides)
    for (const a of [-6.03, 6.03, -13, 13]) {
      local(a, 0, 12.7 * s, s > 0 ? 0 : pi, () => {
        board(
          k,
          0,
          3.35,
          0.07,
          2.39,
          Math.abs(a) > 10 ? (a < 0 ? 'SURGERY' : 'MORGUE') : 'TRAUMA   +',
          a > 10 ? red : teal,
        )
        for (const t of sides) pipe([t * 0.93, 3.66, 0.07], [t * 0.93, 5.25, 0.07], 0.022, chrome)
      })
    }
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

export function blackoutScenery(k, map) {
  room(k, map)
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material: m } = b
    if (m === 'ceiling') continue
    if (m === 'pale') timberCrate(k, x, y, z, w, h, d)
    else if (m === 'locker' || m === 'morgue') storage(k, b)
    else if (m === 'bed') bed(k, b)
    else if (m === 'table') {
      k.box(x, 0.163, z, w * 0.94, 0.198, d * 0.84, chrome, 'steel')
      k.box(x, 0.55, z, w * 0.69, 0.74, d * 0.756, 0x4b605c, 'steel')
      for (const a of sides) {
        k.box(x + a * 0.42, 0.55, z, 0.069, 0.53, d * 0.53, chrome, 'steel')
        k.pipe(
          [x + a * 0.631, 0.849, z - 0.931],
          [x + a * 0.631, 0.849, z + 0.931],
          0.035,
          chrome,
          'steel',
        )
        for (const t of sides) {
          k.pipe(
            [x + a * 0.45, 0.849, z + t * 0.84],
            [x + a * 0.631, 0.849, z + t * 0.84],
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
      k.box(x, 0.96, z, w, 0.165, d, black, 'steel')
      for (let j = -1; j <= 1; j++)
        k.box(x, 1.073, z + j * 0.95, w - 0.08, 0.114, 0.91, teal, 'cast')
    } else partition(k, b)
  }
}
