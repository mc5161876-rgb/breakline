import * as T from './three.js'
import { coverHeight } from './structures.js'
import { latches } from './land-cover.js'
import { machinery } from './engine-room.js'
import { marineEngine } from './marine-engine.js'

const { floor, ceiling, end, halfBeam, stair, run, stairHalf, hatch, lip, depth } = machinery
const pi = Math.PI,
  half = pi / 2,
  sides = [-1, 1]
const pearl = 0xfdf7e5,
  enamel = 0xa9c4c9,
  steel = 0x78939f,
  chrome = 0xc3ccd0,
  dark = 0x132938,
  ink = 0x081923,
  marine = 0x22677a,
  gold = 0xd29042,
  copper = 0xb46937,
  yellow = 0xffbb51
const lamp = new T.Color(5.2, 3.7, 2.16),
  white = new T.Color(3.5, 4.4, 4.7),
  aqua = new T.Color(0.9, 4.2, 3.9),
  orange = new T.Color(5.4, 2.2, 0.61)

// A legible pipeline diagram for the displays in the two switch galleries.
// This joins the yacht's charts in their existing print atlas.
export function plantDisplay(c) {
  c.fillStyle = '#041f2b'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#0e3641'
  for (let i = 0; i < 26; i++) for (let j = 0; j < 13; j++) c.strokeRect(i * 20, j * 20, 20, 20)
  c.font = 'bold 21px monospace'
  c.fillStyle = '#dbfbfa'
  c.fillText('S09   /   PROPULSION', 22, 32)
  c.fillStyle = '#68fff4'
  c.fillText('RUN', 432, 32)
  c.lineWidth = 4
  c.strokeStyle = '#629498'
  c.strokeRect(44, 99, 424, 65)
  c.textAlign = 'center'
  for (let i = 0; i < 2; i++) {
    const x = 148 + 216 * i
    c.fillStyle = '#0c4550'
    c.strokeStyle = '#80fff0'
    c.fillRect(x - 78, 68, 156, 120)
    c.strokeRect(x - 78, 68, 156, 120)
    c.fillStyle = '#cefff1'
    c.fillText('SHAFT  0' + (i + 1), x, 98)
    for (let j = 0; j < 8; j++) {
      const h = 28 + 9 * Math.sin(i + j * 4)
      c.fillStyle = '#1e7076'
      c.fillRect(x - 61 + j * 16, 112, 11, 55)
      c.fillStyle = j === 3 + i ? '#ffce81' : '#75f8eb'
      c.fillRect(x - 61 + j * 16, 167 - h, 11, h)
    }
    c.fillStyle = '#ffe5ac'
    c.fillText(1456 + i * 2 + ' RPM', x, 230)
  }
}

// Long guards are solid at waist level. Their brushed inserts echo the
// smoked glass around the lounge without implying a shoot-through gap.
function guard(k, b) {
  const along = b.d > b.w,
    w = along ? b.d : b.w,
    d = along ? b.w : b.d
  const { local, box, pipe } = k
  local(b.x, b.y, b.z, along ? half : 0, () => {
    box(0, b.h / 2, 0, w, b.h, d * 0.68, marine, 'steel')
    for (const y of [0.06, b.h - 0.086]) box(0, y, 0, w + 0.012, 0.1, d, pearl, 'steel')
    for (let i = 0, n = Math.ceil(w / 1.42); i <= n; i++)
      box((w - 0.066) * (i / n - 0.5), b.h / 2, 0, 0.066, b.h, d, chrome, 'steel')
    pipe([-w / 2, b.h - 0.017, 0], [w / 2, b.h - 0.017, 0], 0.043, gold, 'steel')
    for (const s of sides) {
      box(0, b.h - 0.2, s * d * 0.37, w - 0.11, 0.03, 0.011, lamp, 'far')
      if (w > 2.48 && (!along || Math.sign(b.x) !== s)) {
        box(0, b.h * 0.46, s * d * 0.49, 1.94, 0.38, 0.021, dark, 'steel')
        k.label(
          0,
          b.h * 0.46,
          s * (d * 0.51 + 0.014),
          1.68,
          0.25,
          'ENGINE ROOM',
          pearl,
          s > 0 ? 0 : pi,
        )
      }
    }
  })
}

function entry(k, aft) {
  const { local, box, pipe, label } = k
  const destination = aft ? 'POOL' : 'BOW'
  // Two hollow arrowheads point down into the stairwell. The glow
  // continues on alternate tread noses and the warm brass handrail.
  for (const sign of sides) {
    for (const z of [end + run + 0.29, end + run + 0.6])
      box(stair + 0.187 * sign, 0.015, z, 0.463, 0.02, 0.082, yellow, 'steel', -0.5 * sign)
    const x = stair + sign * (stairHalf - 0.071)
    pipe([x, floor + 1.02, end], [x, 1, end + run], 0.039, gold, 'steel')
    for (let i = 0; i < 6; i++) {
      const d = i / 5
      pipe(
        [x, floor * (1 - d) + 0.08, end + run * d],
        [x, floor * (1 - d) + 1.02, end + run * d],
        0.032,
        chrome,
        'steel',
      )
    }
    box(x, 0.016, end + run + 0.426, 0.088, 0.021, 0.85, yellow, 'steel')
  }
  box(stair, 0.011, end + run + 1.08, 2.23, 0.018, 0.509, dark, 'steel')
  label(stair, 0.023, end + run + 1.08, 1.99, 0.344, 'ENGINE ROOM', pearl, 0, -half)
  local(stair, 0, end, pi, () => {
    box(0, -0.113, 0.028, 2.39, 0.216, 0.08, dark, 'steel')
    label(0, -0.105, 0.078, 1.046, 0.197, destination, white)
    for (const s of sides) box(s * 0.879, -0.13, 0.078, 0.43, 0.049, 0.043, orange, 'far')
  })
  local(hatch, 0, lip, 0, () => {
    box(0, -0.12, 0.032, 1.62, 0.205, 0.065, dark, 'steel')
    label(0, -0.12, 0.072, 0.97, 0.179, destination, white)
    box(0, 0.012, depth + 0.21, 1.55, 0.018, 0.359, dark, 'steel')
    label(0, 0.026, depth + 0.21, 1.38, 0.246, 'ENGINE ROOM', pearl, 0, -half)
  })
}

function panel(k, b, display) {
  const { box, local } = k
  const aft = b.z > 0
  const low = b.material === 'workbench',
    h = b.h,
    w = b.w,
    d = b.d
  const count = low ? 3 : 4
  local(b.x, b.y, b.z, aft ? pi : 0, () => {
    box(0, h / 2, 0, w - 0.023, h, d - 0.08, dark, 'steel')
    for (const s of sides) {
      box((w / 2 - 0.045) * s, h / 2, 0, 0.09, h, d, marine, 'steel')
      box(0, h - 0.044, 0, w, 0.088, d + 0.032, low ? chrome : steel, 'steel')
      if (!low && Math.abs(b.z) > end - 1.55 && s < 0) continue
      local(0, 0, s * (d / 2 - 0.051), s === 1 ? 0 : pi, () => {
        if (low) local(0, h, 0.093, 0, () => latches(box, w, 0, marine, yellow))
        const pitch = (w - 0.204) / count
        const screen = !low && (s > 0 || Math.abs(b.z) > end - 1.55)
        for (let i = 0; i < count; i++) {
          const x = pitch * (i - (count - 1) / 2)
          box(x, h / 2, 0, pitch - 0.027, h - 0.25, 0.077, low ? marine : enamel, 'steel')
          if (low) {
            for (let j = 0; j < 3; j++) {
              box(
                x,
                0.315 + j * 0.317,
                0.055,
                pitch - 0.087,
                0.273,
                0.051,
                j === 2 ? steel : marine,
                'steel',
              )
              box(x, 0.36 + j * 0.317, 0.083, pitch - 0.197, 0.042, 0.032, dark, 'steel')
            }
          } else {
            box(x, 0.618, 0.049, pitch - 0.101, 0.776, 0.055, steel, 'steel')
            for (let j = 0; j < 4; j++)
              box(x, 0.417 + j * 0.092, 0.083, pitch - 0.23, 0.031, 0.017, dark)
            if (!screen || ![1, 2].includes(i)) {
              box(x, 1.556, 0.059, pitch - 0.183, 0.76, 0.065, dark, 'steel')
              for (let j = 0; j < 3; j++) {
                box(x - 0.081, 1.34 + j * 0.209, 0.101, 0.18, 0.045, 0.021, chrome, 'steel')
                box(
                  x + 0.124,
                  1.34 + j * 0.209,
                  0.101,
                  0.057,
                  0.057,
                  0.022,
                  j === 1 ? orange : aqua,
                  'far',
                )
              }
            }
            box(x, 2.38, 0.064, pitch - 0.165, 0.083, 0.056, dark, 'steel')
            box(x, 2.38, 0.094, pitch - 0.226, 0.033, 0.012, i === 1 ? lamp : white, 'far')
          }
        }
        if (screen) {
          box(0, 1.586, 0.054, 1.92 * pitch, 1.05, 0.104, ink, 'steel')
          display('plant', 0, 1.586, 0.116, pitch * 1.79, 0.914)
        }
        box(0, 0.134, 0.057, w - 0.1, 0.064, 0.048, gold, 'steel')
      })
    }
    if (low) {
      box(0, h + 0.008, 0, w - 0.164, 0.021, d - 0.103, dark, 'steel')
      for (const s of sides) {
        box(s * (w / 2 - 0.153), h + 0.021, 0, 0.082, 0.01, d - 0.119, yellow)
        box(0, h + 0.021, s * (d / 2 - 0.104), w - 0.314, 0.009, 0.045, steel)
      }
    }
  })
}

// Panels meet the walls, rather than adding a parallel invisible wall in
// front of the real one. The dark plinth, shadow gaps and riveted belts
// make the bulkheads easy to read at eye level.
function lining(k, width, side) {
  const { box } = k
  const n = Math.ceil(width / 1.64),
    pitch = width / n
  box(0, 0.446, 0.016, width, 0.872, 0.032, marine, 'steel')
  box(0, 0.104, 0.046, width, 0.142, 0.045, ink, 'steel')
  box(0, 0.896, 0.037, width, 0.075, 0.047, gold, 'steel')
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch
    box(x, 1.882, 0.014, pitch - 0.023, 1.894, 0.037, pearl, 'steel')
    box(x, 2.24, 0.038, pitch - 0.036, 0.132, 0.015, side ? marine : steel, 'steel')
    if (i % 3 === 1) {
      box(x, 2.481, 0.074, pitch * 0.74, 0.169, 0.124, dark, 'steel')
      box(x, 2.481, 0.144, pitch * 0.68, 0.094, 0.031, side ? white : lamp, 'far')
    }
  }
}

function compartment(k, aft) {
  const { local, box, pipe, label } = k
  const accent = aft ? orange : aqua
  local(halfBeam, floor, 0, -half, () => lining(k, 2 * end, true))
  const n = stair + stairHalf,
    width = halfBeam - n
  local(n + width / 2, floor, end, pi, () => lining(k, width, false))
  local(-halfBeam / 2 + (stair - stairHalf) / 2, floor, end, pi, () =>
    lining(k, halfBeam + stair - stairHalf, false),
  )
  // Feed and return pipes terminate above the matching engine bank. Use
  // different stripe counts as well as colours to distinguish the two rooms.
  for (const s of sides) {
    const x = 5.48 + 0.23 * s
    pipe([x, -0.473, 0], [x, -0.473, end], 0.106, s > 0 ? copper : steel, 'steel')
    for (let i = 0; i < 6; i++) {
      const z = 0.6 + i * 2.08
      pipe([x, -0.473, z], [x, -0.473, z + 0.096], 0.14, chrome, 'steel')
    }
    pipe([x, -0.473, 0], [x, -0.473, -end], 0.106, s > 0 ? copper : steel, 'steel')
    for (let i = 0; i < 6; i++) {
      const z = -0.6 - i * 2.08
      pipe([x, -0.473, z - 0.096], [x, -0.473, z], 0.14, chrome, 'steel')
    }
    const bankX = -2.55 + s * 0.48
    // Keep the intake behind the ladder rather than over the hatch.
    pipe([bankX, -0.502, 3.32], [bankX, -0.502, -5.97], 0.148, enamel, 'steel')
    for (const z of [3.32, -5.97]) {
      const q = z > 0 ? -1 : 1
      pipe([bankX, -0.502, z], [bankX, -0.502, z + 0.14 * q], 0.18, chrome, 'steel')
      pipe([bankX, -0.502, z], [bankX, -0.209, z], 0.133, steel, 'steel')
      box(bankX, -0.244, z, 0.45, 0.055, 0.46, dark, 'steel')
    }
    for (const z of [-4.91, -1.58, 1.65]) {
      pipe([bankX, -0.502, z], [bankX, -0.502, z + 0.085], 0.167, steel, 'steel')
      box(bankX, -0.37, z, 0.06, 0.295, 0.075, dark, 'steel')
    }
    pipe([bankX, -0.924, 2.42], [bankX, -0.442, 2.42], 0.134, copper, 'steel')
    pipe([bankX, -0.869, 2.42], [bankX, -0.78, 2.42], 0.173, chrome, 'steel')
  }
  for (const z of [1.85, 5.51, 9.82]) {
    box(0, -0.292, z, 21.1, 0.145, 0.103, steel, 'steel')
    for (const x of [-8.42, -4.611, 0, 4.611, 8.42]) {
      box(x, -0.42, z, 0.342, 0.135, 1.798, dark, 'steel')
      box(x, -0.488, z, 0.292, 0.042, 1.691, Math.abs(x) > 6 ? lamp : white, 'far')
    }
  }
  // A crew member descending the steps sees the destination of the
  // opposite exit on the bulkhead and a bright line to the cross aisle.
  local(3.535, floor, lip - 0.26, pi, () => {
    box(0, 1.61, 0.027, 2.14, 1.12, 0.056, dark, 'steel')
    label(0, 1.674, 0.061, 1.67, 0.571, aft ? 'POOL' : 'BOW', pearl)
    for (const s of sides) {
      box(s * 0.501, 1.203, 0.066, 0.928, 0.056, 0.029, accent, 'far')
      for (let i = 0; i < (aft ? 1 : 2); i++)
        box(
          0.109 * s,
          0.406 + i * 0.158,
          0.044,
          0.286,
          0.074,
          0.021,
          gold,
          'steel',
          0,
          0,
          -s * 0.46,
        )
    }
  })
  for (const x of [2.33, 4.74, 7.54]) {
    box(x, -1.671, lip - 0.13, 0.128, 2.904, 0.294, chrome, 'steel')
  }
  for (const y of [floor + coverHeight - 0.03, floor + 2.492]) {
    box(6.125, y, lip - 0.13, 2.61, 0.064, 0.303, marine, 'steel')
    box(6.125, y, lip - 0.282, 2.51, 0.019, 0.014, accent, 'far')
  }
  for (const side of sides)
    local(6.125, floor + coverHeight, lip - 0.13, side < 0 ? pi : 0, () =>
      latches(box, 2.59, 0.153, marine, yellow),
    )
  for (const x of [-7.2, -3.6, 0, 3.6, 7.2]) {
    box(x, floor + 0.008, 4.338, 0.081, 0.018, 8.676, steel, 'steel')
    box(x, floor + 0.008, 10.27, 0.081, 0.018, 3.09, steel, 'steel')
  }
  for (const z of [2.16, 4.34, 6.5, 8.72, 10.87])
    box(0, floor + 0.006, z, halfBeam * 2, 0.017, 0.044, steel, 'steel')
  for (const x of [-4.16, -0.98, 4.16, 0.98]) {
    box(x, floor + 0.019, 2.68, 0.079, 0.012, 5.36, 0xffe2a0, 'steel')
  }
  box(0, floor + 0.016, 5.36, 8.41, 0.012, 0.075, 0xffe2a0, 'steel')
  for (const s of sides) {
    box(stair + s * 1.124, floor + 0.017, 9.987, 0.08, 0.016, 3.675, yellow, 'steel')
    box(hatch + s * 0.851, floor + 0.016, 7.488, 0.072, 0.015, 2.13, yellow, 'steel')
  }
  for (const z of [6.24, 6.69]) {
    for (const s of sides)
      box(s * 0.287, floor + 0.026, z, 0.683, 0.012, 0.101, pearl, 'steel', 0.48 * s)
  }
  label(0, floor + 0.027, 7.322, 1.48, 0.523, aft ? 'BOW' : 'POOL', pearl, 0, -half)
}

export function engineScenery(k, map, display) {
  const { box, local } = k
  box(0, floor - 0.12, 0, halfBeam * 2, 0.24, end * 2, 0x465c65, 'steel')
  for (const b of map.boxes) {
    if (!b.lower) continue
    const { x, y, z, w, d, h, material } = b
    if (material === 'hull') {
      // Leave the top millimetres to the inlaid timber deck.
      box(x, y + (h - 0.014) / 2, z, w, h - 0.014, d, y === floor ? enamel : 0x70889b, 'steel')
    } else if (material === 'coaming') guard(k, b)
    else if (material === 'tread') {
      const cap = y + h,
        side = Math.sign(z)
      box(x, y + (h - 0.055) / 2, z, w, h - 0.055, d, marine, 'steel')
      box(x, cap - 0.028, z, w, 0.056, d, chrome, 'steel')
      box(x, cap - 0.024, z - side * d * 0.5, 2.03, 0.038, 0.025, lamp, 'far')
      box(x, cap + 0.003, z - side * (d / 2 - 0.044), 2.246, 0.009, 0.051, gold, 'steel')
    } else if (material === 'workbench' || material === 'switchboard') panel(k, b, display)
    else if (material === 'diesel') marineEngine(k, b, z > 0 ? 1 : 2)
    else box(x, y + h / 2, z, w, h, d, material === 'sill' ? steel : marine, 'steel')
  }
  for (const s of sides)
    local(0, 0, 0, s < 0 ? pi : 0, () => {
      entry(k, s > 0)
      compartment(k, s > 0)
    })
}
