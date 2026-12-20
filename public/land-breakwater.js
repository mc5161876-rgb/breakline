import { printAtlas } from './land-prints.js'
import { gantryLevel, basketLevel } from './breakwater.js'
import { Color } from './three.js'
import { radar } from './ship-art.js'
import { timberCrate } from './works-detail.js'

const quayTop = 3.1
const strip = new Color(1.63, 2.13, 2.42)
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

// The broad girders, trolley, spreader and controls are solids. The two
// cable fans sit on the outside flanges and clear every ladder approach.
function gantry({ box, pipe, label, local }, mark) {
  const red = 0xe05a30
  for (const s of sides) {
    for (const t of sides) {
      const base = [s * 25, 1, t * 5.2]
      const head = [s * 24, 14, t * 1.55],
        crown = [s * 19, 21.85, t * 1.74]
      pipe(base, head, 0.6, red)
      pipe(base, [s * 24, 14, -t * 1.55], 0.25, dark)
      pipe(head, crown, 0.28, red)
      pipe([s * 16.45, 14.02, t * 1.71], crown, 0.28, red)
      const end = t > 0 ? s * 3.63 : s > 0 ? -4.02 : 1.47
      for (const u of [end, s * 28]) pipe(crown, [u, 14.58, t * 1.74], 0.056, dark)
      pipe([s * 19, 20.81, t * 1.74], [s * 10.71, 14, t * 1.71], 0.056, dark)
      box(10 + s * 2.86, 11.02, t * 0.8, 0.047, 3.29, 0.046, dark)
    }
    box(19 * s, 21.85, 0, 0.64, 0.61, 4.12, red)
    box(19 * s, 22.3, 0, 0.23, 0.35, 0.23, yellow)
    // Outside the wall the girder continues to a counterweight.
    box(25.16 * s, 14.025, 0, 6.68, 1.43, 3.6, red, 'steel')
    box(24.85 * s, 15.43, 0, 5.52, 1.391, 2.56, dark, 'steel')
    box(24.85 * s, 16.083, 0, 5.55, 0.172, 2.64, red, 'steel')
    for (let j = -3; j <= 3; j++)
      box(22.081 * s, 15.44, 0.312 * j, 0.046, 1.024, 0.135, yellow, 'steel', 0, -0.28)
    for (const z of [-1.604, 1.604]) {
      box(25.16 * s, 14.75, z, 6.68, 0.134, 0.393, white)
      box(25.16 * s, 15.54, z, 6.68, 0.047, 0.047, dark)
      for (let j = 22; j <= 28; j += 2) box(j * s, 15.14, z, 0.047, 0.8, 0.047, dark)
    }
    box(0, 13.37, s * 1.8, 57, 0.16, 0.095, dark)
    box(0, 14.665, s * 1.8, 57, 0.11, 0.096, white)
    label(0, 14, s * 1.855, 8.55, 1.02, 'BREAKWATER', white, s < 0 ? Math.PI : 0)
    label(s * 15, 14, s * 1.855, 2.66, 0.99, mark, white, s < 0 ? Math.PI : 0)
    for (let j = -27; j < 28; j += 2) {
      box(j, 14, s * 1.816, 0.057, 1.166, 0.057, red, 'steel')
      box(j, 13.57, s * 1.851, 0.153, 0.041, 0.018, dark)
    }
    box(10 + s * 3, 9.12, 0, 0.53, 0.29, 2.65, dark)
    for (const z of [-1, 1]) box(10 + s * 3, 8.97, z, 0.22, 0.29, 0.24, yellow)
  }
  for (const z of [-1, 1]) {
    local(10, 9.2, z * 1.05, z > 0 ? 0 : Math.PI, () => {
      for (let i = -9; i <= 9; i++)
        box(0.293 * i, 0, 0.026, 0.144, 0.264, 0.026, dark, 'steel', 0, 0, -0.391)
    })
  }
  // Operator's pod tucked under the trolley, clear of the quay ladder.
  for (const x of [6.93, 9.07])
    for (const z of [-2.884, -0.802]) box(x, 11.65, z, 0.106, 1.889, 0.102, yellow)
  for (const z of [-2.884, -0.802]) {
    box(8, 11.65, z, 2.09, 1.63, 0.079, glass)
    box(8, 11.65, z, 0.11, 1.63, 0.113, zinc)
    box(8, 10.78, z, 2.45, 0.18, 0.144, yellow)
  }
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

// A schematic of the two gantries and the actual connecting passage.
// The route diagram contains no live players or other match information.
function portPlan(c) {
  c.fillStyle = '#102e39'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#153c42'
  c.fillRect(12, 12, 488, 231)
  c.fillStyle = '#ecedde'
  c.font = 'bold 18px monospace'
  c.fillText('BREAKWATER    /    SERVICE PLAN', 28, 39)
  c.fillStyle = '#0f2830'
  c.fillRect(24, 52, 464, 181)
  c.strokeStyle = '#295a69'
  for (let x = 0; x < 19; x++) {
    c.beginPath()
    c.moveTo(30 + x * 25, 53)
    c.lineTo(30 + x * 25, 231)
    c.stroke()
  }
  c.lineWidth = 7
  c.strokeStyle = '#efae50'
  c.beginPath()
  c.moveTo(173, 71)
  c.lineTo(173, 212)
  c.moveTo(333, 71)
  c.lineTo(333, 212)
  c.stroke()
  c.strokeStyle = '#88eae2'
  c.beginPath()
  c.moveTo(173, 114)
  c.lineTo(333, 114)
  c.stroke()
  c.font = 'bold 14px monospace'
  for (const [x, y, w, h, text] of [
    [54, 80, 92, 39, 'OFFICE'],
    [364, 168, 91, 37, 'OFFICE'],
    [225, 99, 57, 27, 'OPS'],
    [52, 178, 69, 27, '01'],
    [396, 78, 69, 27, '02'],
  ]) {
    c.fillStyle = '#2f6264'
    c.fillRect(x, y, w, h)
    c.fillStyle = '#daf6e8'
    c.textAlign = 'center'
    c.fillText(text, x + w / 2, y + h / 2 + 5)
  }
  c.fillStyle = '#a5d8d8'
  c.fillText('LIFT   14.8 M', 253, 208)
  c.strokeStyle = '#f5f5dc'
  c.lineWidth = 3
  for (const x of [173, 333])
    for (const y of [77, 151, 205]) {
      c.fillStyle = '#ba4e24'
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
}
function gate(c, number, area, background) {
  c.fillStyle = background
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#f9eacf'
  c.font = '900 161px Arial'
  c.fillText(number, 15, 190, 192)
  c.fillRect(225, 29, 4, 199)
  c.font = '700 36px Arial'
  c.fillText(area, 254, 102, 220)
  c.font = 'bold 23px monospace'
  c.fillText('CRANE ABOVE', 254, 162)
  c.fillStyle = '#fcc944'
  c.fillRect(253, 183, 207, 15)
}
function apron(k, display, s) {
  const { box, pipe, local, label } = k
  const signal = s === 1 ? 0xe3653b : 0x387fc2
  const lamps = (x, y, z, w, turn = 0) =>
    local(x, y, z, turn, () => {
      box(0, 0, 0, w, 0.091, 0.313, dark, 'steel')
      for (const a of sides) box(0, -0.057, a * 0.066, w - 0.15, 0.031, 0.082, strip, 'far')
    })
  // Under the shelter, each route gets its own number, symbol and edge.
  for (const u of [-7.4, -3.3, 1.5, 6.88]) {
    lamps(u, 3.307, 29.67, 2.48, half)
    if (Math.abs(u) > 5) lamps(u, 3.307, 24.63, 3.5, half)
  }
  for (const t of sides) {
    const x = t === 1 ? 2.53 : -6.01
    pipe([x, 3.297, 21.94], [x, 3.297, 31.74], 0.065, signal, 'steel')
    pipe([x + 0.174, 3.298, 21.94], [x + 0.174, 3.298, 31.74], 0.049, dark, 'steel')
  }
  for (const x of [-7.47, 7.63]) {
    box(x, 3.18, 21.665, 1.62, 0.751, 0.073, dark, 'steel')
    display(s === 1 ? 'inspection' : 'dispatch', x, 3.18, 21.625, 1.49, 0.706, Math.PI)
  }
  routeLights(k, display, s)
  for (const x of [-12.05, -6.42, 6.68, 9.38]) {
    for (let n = 0; n < 4; n++)
      box(x, 0.51 + n * 0.241, 23.58, 0.41, 0.118, 0.394, n % 2 ? dark : yellow)
    box(x, 2.92, 23.58, 0.39, 0.18, 0.41, steel, 'steel')
    box(x, 2.91, 23.58, 0.41, 0.052, 0.42, strip, 'far')
  }
  for (const x of [-13.75, -10.36]) {
    for (const a of sides) box(x + 0.987 * a, 0.018, 23.92, 0.047, 0.012, 1.42, yellow)
    for (let j = 0; j < 2; j++)
      for (const a of sides)
        box(
          x + 0.234 * a,
          0.021,
          23.78 + 0.32 * j,
          0.552,
          0.017,
          0.08,
          j ? white : yellow,
          'grain',
          -0.51 * a,
        )
  }
  lamps(-10.42, 2.672, 19.9, 3.34, half)
  lamps(-10.42, 2.672, 12.38, 2.27, half)
  lamps(-13.69, 2.672, 12.38, 2.27, half)
  lamps(-10.47, 6.031, 15.37, 3.76, half)
  lamps(-10.47, 6.031, 20.42, 3.76, half)
  lamps(-13.75, 6.031, 16.82, 5.09, half)
  for (const t of sides) {
    pipe(
      [-13.75 + t * 0.98, 1.06, 21.52],
      [-13.75 + t * 0.98, 3.989, 17.02],
      0.047,
      yellow,
      'steel',
    )
    for (let j = 0; j < 5; j++) {
      const x = -13.75 + t * 0.98,
        z = 21.52 - j * 1.125,
        y = 1.06 + j * 0.732
      pipe([x, y - 0.782, z], [x, y, z], 0.025, dark, 'steel')
    }
  }
  for (let i = 0; i < 7; i++) {
    box(
      -15.417,
      1.475,
      10.14 + 0.293 * i,
      0.023,
      0.571,
      0.109,
      i % 2 ? yellow : dark,
      'grain',
      half,
      0,
      0.47,
    )
  }
  // The belt sits under the edge of an inspection hood. Both the X-ray
  // parcel and the paperwork fit on the desk, below an opponent's face.
  local(-10.33, 1.11, 14.02, 0, () => {
    for (let n = -6; n <= 6; n++)
      pipe(
        [n * 0.177, 0.038, -0.491],
        [n * 0.177, 0.038, 0.491],
        0.052,
        n % 2 ? steel : zinc,
        'steel',
      )
    box(0.27, 0.181, 0, 0.637, 0.189, 0.53, 0xc79660)
    box(0.27, 0.184, 0, 0.071, 0.197, 0.539, 0xd9c4a2)
    box(0.436, 0.278, 0.125, 0.19, 0.009, 0.21, 0xf3ecc9)
    for (let j = 0; j < 6; j++) box(0.436, 0.284, 0.068 + 0.016 * j, 0.154, 0.006, 0.006, dark)
    box(-0.72, 0.196, -0.12, 0.454, 0.206, 0.374, 0x465974, 'steel')
    box(-0.72, 0.201, -0.12, 0.135, 0.212, 0.378, yellow)
  })
  local(-15.405, 4.94, 20.44, half, () => {
    box(0, 0, 0.045, 3.05, 1.78, 0.095, steel, 'steel')
    display('chart', 0, 0, 0.096, 2.98, 1.697)
    box(0, -0.895, 0.107, 2.96, 0.069, 0.083, yellow, 'steel')
  })
  local(-15.403, 1.62, 14.92, half, () => {
    box(0, 0, 0.052, 2.35, 1.279, 0.109, dark, 'steel')
    display(s === 1 ? 'inspection' : 'dispatch', 0, 0, 0.111, 2.24, 1.17)
    for (const t of sides) {
      box(t * 1.426, 0, 0.096, 0.145, 1.41, 0.165, steel, 'steel')
      box(t * 1.426, 0, 0.19, 0.083, 1.21, 0.033, strip, 'far')
    }
  })
  // External lip at the loading hatch with a recessed double gasket.
  for (const z of [15.22, 17.68]) {
    box(-8.614, 1.269, z, 0.131, 2.54, 0.123, dark, 'steel')
    for (let j = 0; j < 6; j++) box(-8.539, 0.222 + j * 0.292, z, 0.031, 0.114, 0.121, yellow)
  }
  box(-8.633, 2.67, 16.45, 0.095, 0.192, 2.48, dark, 'steel')
  box(-8.58, 2.67, 16.45, 0.029, 0.075, 2.36, strip, 'far')
  // Paint the actual destinations beside each climb.
  local(20.43, quayTop, 8.106, Math.PI, () => {
    box(0, 0.011, 0, 1.51, 0.016, 1.29, dark)
    label(0, 0.025, -0.284, 1.06, 0.4, 'QUAY', white, 0, -half)
    for (const t of sides)
      box(t * 0.185, 0.021, 0.184, 0.412, 0.017, 0.092, yellow, 'grain', -0.49 * t)
  })
  for (const [x, z, turn, y] of [
    [20.43, 9, Math.PI, quayTop],
    [-13.78, 12.6, 0, 6.49],
    [3.65, 9, Math.PI, 5.7],
  ]) {
    local(x, y, z, turn, () => {
      for (let j = 0; j < 13.21 - y; j += 1.92) {
        for (const a of sides) {
          box(a * 0.482, 0.531 + j, 0.068, 0.122, 0.673, 0.048, yellow)
          box(a * 0.482, 0.713 + j, 0.097, 0.107, 0.109, 0.016, dark)
          box(a * 0.482, 0.439 + j, 0.097, 0.107, 0.109, 0.016, dark)
        }
      }
    })
  }
  // Twin survey lamps high above the Customs landing.
  box(-14.58, 6.36, 12.037, 1.516, 0.224, 0.127, dark, 'steel')
  for (const t of sides) box(-14.58 + t * 0.343, 6.36, 11.958, 0.55, 0.144, 0.033, strip, 'far')
  desk(k, display, -10.31, 4.24, 16.96, s === 1 ? Math.PI : 0)
}

function routeSign(c, caption, left) {
  c.fillStyle = '#152633'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#fff0d5'
  c.textAlign = 'center'
  c.font = '900 119px Arial'
  c.fillText(caption, left ? 316 : 196, 170, 330)
  c.save()
  c.translate(left ? 142 : 370, 128)
  c.scale(left ? -1 : 1, 1)
  c.fillStyle = '#ffc847'
  c.beginPath()
  c.moveTo(0, -24)
  for (const [x, y] of [
    [55, -24],
    [55, -83],
    [128, 0],
    [55, 83],
    [55, 24],
    [0, 24],
  ])
    c.lineTo(x, y)
  c.fill()
  c.restore()
}
function glazing(c) {
  c.fillStyle = '#192d35'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#ffc752'
  c.lineWidth = 9
  c.strokeRect(9, 9, 494, 238)
  c.beginPath()
  c.moveTo(102, 42)
  c.lineTo(170, 64)
  c.quadraticCurveTo(170, 186, 102, 214)
  c.quadraticCurveTo(34, 186, 34, 64)
  c.closePath()
  c.stroke()
  c.fillStyle = '#fff4d3'
  c.font = 'bold 62px Arial'
  c.fillText('ARMORED', 191, 116, 289)
  c.fillText('GLASS', 191, 192, 260)
}

function routeLights(k, display, s) {
  const { box } = k
  // The shield is visible on approach as well as directly overhead.
  box(-2.01, 3.442, 23.41, 8.59, 0.109, 0.263, dark, 'steel')
  box(-2.01, 3.363, 23.41, 1.671, 0.066, 0.552, yellow)
  display('armored', -2.01, 3.325, 23.41, 1.603, 0.512, 0, half)
  for (const [x, name, w] of [
    [-5.37, 'customs', 2.24],
    [-0.145, 'quay', 2.16],
  ]) {
    for (const a of sides) box(x + a * w * 0.365, 3.298, 22.817, 0.058, 0.398, 0.058, zinc, 'steel')
    box(x, 2.992, 22.815, w + 0.135, 0.749, 0.121, dark, 'steel')
    box(x, 3.372, 22.89, w + 0.135, 0.071, 0.074, strip, 'far')
    display(name, x, 2.992, 22.883, w, 0.651)
  }
  box(-1.14, 1.518, 16.358, 4.774, 1.98, 0.109, dark, 'steel')
  display(s === 1 ? 'inspection' : 'dispatch', -1.14, 1.519, 16.419, 4.641, 1.852)
  for (const a of sides) {
    box(-1.14 + a * 2.401, 1.518, 16.383, 0.094, 2.166, 0.117, zinc, 'steel')
    for (let i = 0; i < 3; i++)
      box(-1.14 + a * 2.401, 0.887 + i * 0.62, 16.449, 0.114, 0.198, 0.022, yellow)
  }
  // Remind the player which way to turn after cresting the crane ladders.
  for (const [x, z, turn] of [
    [-13.78, 9.245, 0],
    [20.43, 12.355, Math.PI],
    [3.65, 12.355, Math.PI],
  ]) {
    k.local(x, gantryLevel, z, turn, () => {
      for (const t of x === 3.65 ? sides : [1])
        for (const a of sides) {
          const start = x === 3.65 ? 0.28 : -0.23
          for (let i = 0; i < 2; i++)
            box(
              (start + i * 0.388) * t,
              0.414 + a * 0.098,
              0.015,
              0.134,
              0.342,
              0.051,
              dark,
              'steel',
              0,
              0,
              0.736 * a * t,
            )
        }
    })
  }
  k.local(-9.41, 6.523, 12.941, -1.23, () => {
    for (const a of sides) {
      for (const v of [0, 0.376])
        box(a * 0.212, 0.009, v, 0.495, 0.011, 0.093, yellow, 'grain', -a * 0.547)
    }
  })
  // From the hatch, the next ladder sits outside the player's view.
  // Mark the turn on the machinery ahead, leaving the jump to the left.
  box(-9.991, 7.101, 19.514, 1.572, 0.718, 0.078, dark, 'steel')
  display('gantry', -9.991, 7.101, 19.469, 1.511, 0.637, Math.PI)
  for (const a of sides)
    for (const x of [-10.01, -10.47])
      box(x, 6.519, 15.23 + a * 0.19, 0.126, 0.016, 0.529, white, 'grain', a * 0.668)
  display(s === 1 ? 'inspection' : 'dispatch', -3.73, 6.18, 12.273, 1.623, 0.597, Math.PI)
  hoist(k)
}

// A suspended work cage over the central truck lane, including the
// sheathed hoist lines, hangers and chequered edges of the loading gate.
function hoist({ box, pipe }) {
  for (const x of [-5.86, -0.44])
    for (const z of [9.28, 12.4]) {
      box(x, 8.62, z, 0.251, 0.247, 0.252, dark, 'steel')
      box(x, 12.802, z, 0.346, 0.179, 0.342, yellow)
      for (const t of sides)
        pipe([x + t * 0.061, 8.692, z], [x + t * 0.106, 12.87, z], 0.027, dark, 'steel')
      box(x, 7.25, z, 0.252, 0.183, 0.252, dark, 'steel')
      box(x, 7.989, z, 0.251, 0.142, 0.251, strip, 'far')
    }
  for (const z of [9.17, 12.51]) {
    box(-3.15, 5.543, z, 5.68, 0.321, 0.052, dark, 'steel')
    for (let i = 0; i < 18; i++)
      box(-5.715 + 0.301 * i, 5.545, z, 0.177, 0.31, 0.069, yellow, 'grain', 0, 0, -0.387)
  }
  box(-3.15, basketLevel + 0.984, 12.395, 5.72, 0.147, 0.296, yellow, 'steel')
  box(-3.15, basketLevel + 0.836, 12.512, 5.46, 0.039, 0.043, strip, 'far')
  for (const a of sides) {
    box(-3.15, 8.28, 10.84 + a * 1.51, 4.95, 0.085, 0.109, strip, 'far')
    for (let i = 0; i < 4; i++)
      box(-5.622 + i * 0.329, 5.756, 10.84 + a * 0.62, 0.155, 0.014, 1.069, white, 'grain', 0.354)
  }
}

function desk({ local, box, pipe }, display, x, y, z, turn) {
  local(x, y, z, turn, () => {
    for (const side of sides) {
      local(0.43 * side, 0, -0.152, -0.11 * side, () => {
        box(0, 0.039, 0, 0.316, 0.078, 0.18, zinc, 'steel')
        box(0, 0.109, 0, 0.067, 0.162, 0.067, steel, 'steel')
        box(0, 0.204, 0, 0.774, 0.376, 0.061, dark, 'steel', 0, -0.286)
        display(side > 0 ? 'radar' : 'chart', 0, 0.214, 0.033, 0.719, 0.33, 0, -0.286)
      })
      box(0.397 * side, 0.028, 0.294, 0.596, 0.056, 0.187, dark, 'steel')
      for (let j = 0; j < 3; j++)
        box(0.397 * side, 0.06, 0.246 + j * 0.05, 0.502, 0.015, 0.026, j ? zinc : yellow)
    }
    pipe([0.891, 0.052, 0.341], [0.891, 0.207, 0.341], 0.055, white)
    pipe([0.891, 0.205, 0.341], [0.891, 0.217, 0.341], 0.058, dark)
  })
}

function cabin(k, display) {
  const { box, local, pipe, label } = k
  desk(k, display, -9.59, 15.96, 0, half)
  for (const s of sides) {
    local(-7.6, gantryLevel, 0, s === 1 ? 0 : Math.PI, () => {
      box(0, 2.857, 3.046, 3.19, 0.378, 0.1, dark, 'steel')
      label(0, 2.854, 3.1, 2.85, 0.318, 'BREAKWATER', white)
      for (const t of sides) {
        box(t * 1.225, 2.685, 1.36, 0.214, 0.14, 2.04, steel, 'steel')
        box(t * 1.225, 2.602, 1.36, 0.111, 0.053, 1.97, strip, 'far')
        box(t * 1.294, 1.34, 2.961, 0.168, 2.63, 0.101, yellow, 'steel')
        box(t * 1.294, 1.34, 3.025, 0.043, 2.26, 0.035, strip, 'far')
        pipe([t * 1.13, -0.276, 2.8], [t * 1.13, -0.276, 9], 0.153, steel, 'steel')
      }
      box(0, 0.017, 4.8, 1.76, 0.018, 2.02, dark)
      label(0, 0.031, 4.8, 1.29, 1.23, s === 1 ? '02' : '01', white, 0, -half)
    })
  }
}

// Fill the old empty end of the pier. A coastal pilot boat identifies
// starboard while the other quay has a moored work platform.
function outerBerth({ box, pipe, local, label }) {
  for (const s of sides) {
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      box(0, 0.336, 52.87, 46.09, 2.31, 41.045, 0x6f7a7e, 'far')
      for (const t of sides) {
        box(22.72 * t, 1.62, 52.32, 0.53, 0.29, 39.62, yellow, 'far')
        box(10.96 * t, 2.53, 36.95, 17.75, 3.021, 8.367, 0xacb9b5, 'far')
        for (let j = 0; j < 8; j++)
          box(23 * t, 1.161, 35.82 + j * 5, 0.31, 0.71, 0.737, dark, 'far')
      }
      for (let i = -4; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          const u = (i + 5) * 7 + (j + 1) * 5
          if (u % 9 < 3) continue
          const h = 2.67 * (1 + (u % 3))
          const color = [0x914528, 0x345765, 0x66767b, 0x304b70][u % 4]
          box(i * 4.63, 1.51 + h / 2, 45.45 + j * 7.95, 2.61, h, 6.8, color, 'far')
          for (let v = 0; v < (u % 3) + 1; v++)
            box(i * 4.63, 1.55 + 2.67 * v, 45.45 + j * 7.95, 2.67, 0.121, 6.88, dark, 'far')
        }
    })
  }
  local(33.74, 0, 4.4, 0.26, () => {
    box(0, 1.54, 0, 4.93, 2.02, 12.38, 0xac4525, 'far')
    box(0, 2.32, 0, 5.18, 0.49, 12.74, dark, 'far')
    for (const s of sides) {
      box(s * 1.243, 2.26, 6.77, 2.39, 0.57, 2.3, dark, 'far', 0.66 * s)
      for (let j = 0; j < 5; j++)
        box(s * 2.623, 1.938, -4.49 + j * 2.099, 0.324, 0.853, 0.627, dark, 'far')
    }
    box(0, 3.18, 2.71, 3.71, 1.83, 4.42, white, 'far')
    box(0, 4.81, 2.55, 3.871, 1.831, 4.213, white, 'far')
    box(0, 5.01, 2.55, 3.91, 0.969, 4.272, glass, 'far')
    for (const s of sides)
      for (let i = -2; i <= 2; i++)
        box(s * 1.98, 5.01, 2.52 + i * 0.89, 0.08, 1.17, 0.105, white, 'far')
    box(0, 5.89, 2.55, 4.32, 0.29, 4.65, 0xa84a29, 'far')
    pipe([0, 6.03, 2.22], [0, 8.94, 2.22], 0.105, white, 'far')
    box(0, 8.53, 2.22, 2.14, 0.127, 0.18, white, 'far')
    box(0, 8.94, 2.22, 0.2, 0.27, 0.2, yellow, 'far')
    for (const s of sides) {
      box(s * 1.32, 3.817, -0.78, 0.65, 2.58, 0.89, steel, 'far', 0, 0.17)
      box(s * 1.32, 4.996, -0.57, 0.665, 0.62, 0.932, dark, 'far', 0, 0.17)
    }
    label(-1.874, 3.23, 2.62, 3.18, 0.79, 'MARIS', dark, -half)
  })
  local(-33.22, 0, -2.5, 0, () => {
    box(0, 1.329, 0, 9.87, 1.67, 26.2, steel, 'far')
    box(0, 2.196, 0, 9.963, 0.171, 26.273, yellow, 'far')
    for (const x of [-3, 0, 3])
      for (const z of [-8.3, -1.28, 5.74]) {
        box(x, 3.548, z, 2.52, 2.57, 6.33, z > 0 ? 0x496b7c : 0x863e29, 'far')
        for (let j = -8; j <= 8; j++)
          box(x + j * 0.144, 3.54, z + 3.169, 0.079, 2.37, 0.077, steel, 'far')
      }
  })
}

export function breakwaterScenery(k, map) {
  const screens = printAtlas(k, {
    radar,
    chart: portPlan,
    inspection: (c) => gate(c, '01', 'INSPECTION', '#77301c'),
    dispatch: (c) => gate(c, '02', 'DISPATCH', '#104768'),
    armored: glazing,
    customs: (c) => routeSign(c, 'CUSTOMS', true),
    quay: (c) => routeSign(c, 'QUAY', false),
    gantry: (c) => routeSign(c, 'GANTRY', false),
  })
  outerBerth(k)
  cabin(k, screens.display)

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
    local(0, 0, s * 10.8, s > 0 ? 0 : Math.PI, () => gantry(k, s < 0 ? '01' : '02'))
    // Faded tire tracks and painted stop bars mark the road past the stacks.
    for (const u of [-0.88, 0.88]) {
      box(7.6 * s + u, 0.003, 0, 0.072, 0.003, 57, yellow)
      box(7.6 * s + u * 0.66, 0.003, 0, 0.197, 0.003, 56, 0x9c9d95, 'slab')
    }
    for (let j = -28; j <= 28; j += 2) box(7.6 * s, 0.003, j, 0.085, 0.003, 1.1, white)
    local(0, 0, 0, s < 0 ? Math.PI : 0, () => {
      apron(k, screens.display, s)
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
  screens.finish()
}
