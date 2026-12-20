import * as T from './three.js'
import { printAtlas } from './land-prints.js'

const dark = 0x142525,
  enamel = 0x246060,
  trim = 0x739490,
  amber = 0xdf9f28
const lamp = new T.Color(2.72, 5.24, 5.75)
const warning = new T.Color(4.1, 1.65, 0.099)
const sides = [-1, 1],
  pi = Math.PI,
  half = pi / 2
const triangle = new T.CircleGeometry(1, 3, pi / 2)

function panel(c, name, icon, tint = '#103438') {
  c.fillStyle = tint
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#7b978c'
  c.lineWidth = 2
  c.strokeRect(8, 15, 496, 226)
  c.fillStyle = c.strokeStyle = '#d2f5e8'
  c.font = '900 145px Arial'
  c.fillText(name, 119, 181, 363)
  c.translate(63, 128)
  c.scale(1, 1.76)
  c.lineWidth = 9
  if (icon === 'ladder') {
    for (const x of [-24, 16]) c.fillRect(x, -39, 9, 82)
    for (const y of [-29, -9, 11, 31]) c.fillRect(-16, y, 32, 7)
  } else if (icon === 'cross') {
    c.fillRect(-42, -13, 84, 26)
    c.fillRect(-13, -42, 26, 84)
  } else if (icon === 'ice') {
    for (let i = 0; i < 6; i++) {
      c.rotate(pi / 3)
      c.fillRect(-3, -44, 6, 44)
      c.beginPath()
      c.moveTo(-13, -36)
      c.lineTo(0, -24)
      c.lineTo(13, -36)
      c.stroke()
    }
  } else if (icon === 'ecg') {
    c.beginPath()
    for (const [x, y] of [
      [-45, 3],
      [-26, 3],
      [-12, -39],
      [4, 32],
      [22, -11],
      [32, 3],
      [45, 3],
    ])
      c.lineTo(x, y)
    c.stroke()
  } else {
    c.fillRect(-31, -42, 62, 76)
    c.fillStyle = tint
    c.fillRect(-22, -31, 44, 66)
    c.fillStyle = '#ffdf8e'
    c.fillRect(7, -1, 10, 10)
  }
}

function ward(c, n) {
  c.fillStyle = '#112426'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = n === 4 ? '#cf4637' : '#f5b539'
  c.fillRect(8, 9, 234, 238)
  c.font = '900 209px Arial'
  c.fillStyle = n === 4 ? '#ffefe4' : '#182021'
  c.fillText('0' + n, 21, 201, 202)
  c.fillStyle = '#d1e5d7'
  c.font = 'bold 73px Arial'
  c.fillText('WARD', 259, 100, 229)
  c.fillRect(261, 127, 227, 7)
  c.font = 'bold 51px Arial'
  c.fillText(n === 4 ? 'ADMISSIONS' : 'ISOLATION', 261, 198, 223)
}

function triage(k, display, s) {
  const { box, add, local } = k
  const infected = s < 0,
    tone = infected ? warning : lamp
  const name = infected ? 'north' : 'south'
  local(0, 0, 12.28 * s, infected ? pi : 0, () => {
    // Separate landmarks above the doors even while the eye lights fail.
    box(0, 4.229, 0.052, 2.43, 1.034, 0.105, dark, 'steel')
    display(name, 0, 4.229, 0.113, 2.312, 0.949)
    if (infected) {
      for (let i = 0; i < 4; i++)
        box(0, 2.862 - i * 0.102, 0.208, 3.247, 0.121, 0.092, trim, 'steel', 0, 0.274)
      box(0, 2.49, 0.219, 3.344, 0.075, 0.123, enamel, 'steel')
      for (let i = -6; i <= 6; i++)
        box(i * 0.25, 2.493, 0.283, 0.118, 0.071, 0.019, amber, 'steel', 0, 0, -0.313)
    }
    for (const t of sides) {
      box(t * 4.349, 2.592, 0.036, 0.171, 5.1, 0.065, infected ? amber : enamel, 'steel')
      box(t * 4.349, 2.246, 0.086, 0.049, 2.794, 0.053, tone, 'far')
      if (infected) {
        for (let i = 0; i < 7; i++)
          box(
            t * 4.349,
            1.19 + i * 0.353,
            0.125,
            0.158,
            0.068,
            0.038,
            dark,
            'steel',
            0,
            0,
            0.324 * t,
          )
        // A steel cage over the glass. Leave the face and hands visible.
        for (const x of [1.26, 0.742]) box(x * t, 1.855, 0.198, 0.048, 2.093, 0.052, trim, 'steel')
        for (const y of [1.077, 2.67]) box(1.106 * t, y, 0.19, 0.813, 0.057, 0.071, enamel, 'steel')
        add(triangle, t * 2.21, 3.062, 0.075, 0.512, 0.545, 1, warning, 'far')
        box(t * 2.21, 3.13, 0.084, 0.063, 0.213, 0.016, dark, 'steel')
        box(t * 2.21, 2.95, 0.084, 0.064, 0.066, 0.016, dark, 'steel')
      } else {
        // Twin side ducts terminate at the filter box on either side.
        for (const x of [2.68, 2.962]) box(x * t, 4.495, 0.066, 0.119, 1.395, 0.146, trim, 'steel')
        box(3.01 * t, 3.571, 0.081, 1.251, 0.622, 0.14, dark, 'steel')
        for (let j = 0; j < 4; j++)
          box(3.01 * t, 3.369 + j * 0.127, 0.15, 1.132, 0.044, 0.066, trim, 'steel', 0, -0.24)
      }
    }
  })
  // Repeat the matching door number on the duct beside each observation
  // window. A player at either ladder sees their current wing immediately.
  for (const face of sides)
    local(-7.48, 5.01, 4.7 * s, face < 0 ? pi : 0, () => {
      box(0, 0, 0.109, 1.32, 0.472, 0.026, dark, 'steel')
      display(name, 0, 0, 0.129, 1.229, 0.421)
      for (const t of sides) box(0.881 * t, 0, 0.124, 0.336, 0.042, 0.047, tone, 'far')
    })
}

function mortuary({ box, local }, display) {
  for (const [z, sill, top, lo, hi] of [
    [-9.67, 1.06, 2.39, -11.72, -5.5],
    [10.05, 0, 2.48, 6.8, 11.72],
  ])
    for (const face of sides) {
      local(8.92 + face * 0.295, 0, z, half * face, () => {
        const base = top + 0.423
        box(0, base, 0.034, 2.373, 0.608, 0.104, dark, 'steel')
        display(face > 0 ? 'trauma' : sill ? 'cold' : 'service', 0, base, 0.092, 2.289, 0.534)
        for (const t of sides) {
          box(t * 1.231, 1.289, 0.023, 0.102, 2.54, 0.121, enamel, 'steel')
          for (const y of [0.27, 0.573, 0.875])
            box(t * 1.231, y, 0.102, 0.115, 0.129, 0.042, amber, 'steel')
        }
        box(0, top + 0.056, 0.039, 2.421, 0.105, 0.207, dark, 'steel')
        box(0, top + 0.037, 0.148, 1.823, 0.059, 0.043, lamp, 'far')
        if (sill) box(0, sill - 0.058, 0.061, 2.498, 0.094, 0.27, trim, 'steel')
        for (const [a, b] of [
          [lo, z - 1.21],
          [z + 1.21, hi],
        ]) {
          const x = face * (z - (a + b) / 2)
          box(x, 0.854, -0.009, b - a, 1.711, 0.034, 0x7eae9e, 'cast')
          box(x, 1.692, 0.017, b - a, 0.076, 0.073, enamel, 'steel')
          box(x, 0.94, 0.017, b - a, 0.116, 0.053, trim, 'steel')
        }
      })
    }
}

export function wardSigns(k) {
  const { local, box, pipe } = k
  const { display, finish } = printAtlas(k, {
    north: (c) => ward(c, 6),
    south: (c) => ward(c, 4),
    cold: (c) => panel(c, 'MORGUE', 'ice', '#492331'),
    surgery: (c) => panel(c, 'SURGERY', 'cross'),
    trauma: (c) => panel(c, 'TRAUMA', 'ecg'),
    service: (c) => panel(c, 'SERVICE', 'door', '#492331'),
    gallery: (c) => panel(c, 'GALLERY', 'ladder'),
  })
  for (const s of sides) {
    triage(k, display, s)
    for (const [x, name] of [
      [-13, 'surgery'],
      [-6.03, 'gallery'],
      [6.03, 'trauma'],
      [13, 'cold'],
    ]) {
      local(x, 0, 12.697 * s, s > 0 ? 0 : pi, () => {
        const y = x === -6.03 ? 2.818 : 3.35
        const width = Math.abs(x) > 10 ? 2.945 : 2.811
        box(0, y, 0.064, width, 0.726, 0.091, dark, 'steel')
        box(0, y + 0.377, 0.068, width - 0.131, 0.043, 0.066, lamp, 'far')
        for (const side of sides) {
          const rod = side * width * 0.387
          pipe([rod, y + 0.329, 0.064], [rod, 5.243, 0.064], 0.024, trim, 'steel')
          display(name, 0, y, 0.064 + side * 0.053, width - 0.069, 0.652, side === 1 ? 0 : pi)
          for (const t of sides) {
            // Flush threshold marks under each route, outside the path
            // followed by the moving practice dummy.
            box(
              side * 0.239,
              0.012,
              1.92 + t * 0.348,
              0.588,
              0.012,
              0.121,
              trim,
              'grain',
              -side * 0.56,
            )
          }
        }
      })
    }
  }
  mortuary(k, display)
  for (const z of [-6.32, 0, 6.28]) {
    box(-6.584, 5.11, z, 0.211, 0.158, 2.107, dark, 'steel')
    box(-6.584, 5.021, z, 0.127, 0.045, 1.935, lamp, 'far')
  }
  finish()
}
