import * as T from './three.js'
import { printAtlas } from './land-prints.js'
import { seeded } from './land-surface.js'

const brass = 0xbb8243,
  oak = 0x4d3023,
  ink = 0x21181a
const half = Math.PI / 2,
  turn = Math.PI * 2,
  sides = [-1, 1]
const stud = new T.OctahedronGeometry(1)
const disk = new T.CircleGeometry(1, 32)
const gold = new T.Color(2.4, 1.38, 0.42)
const silver = new T.Color(1.05, 1.87, 2.11)

// A hand-painted lunar clock in the northern vestibule. The crescent and
// ring of stars give this entrance a distinct silhouette in low light.
function lunar(c) {
  c.scale(2, 1)
  c.translate(128, 128)
  const sky = c.createRadialGradient(-7, -4, 3, 0, 0, 130)
  sky.addColorStop(0, '#30516b')
  sky.addColorStop(0.55, '#112534')
  sky.addColorStop(1, '#100f12')
  c.fillStyle = sky
  c.fillRect(-128, -128, 256, 256)
  const ring = (r, w, tone) => {
    c.lineWidth = w
    c.strokeStyle = tone
    c.beginPath()
    c.arc(0, 0, r, 0, turn)
    c.stroke()
  }
  const rng = seeded(108)
  for (let i = 0; i < 217; i++) {
    c.fillStyle = i % 2 ? '#d0cb9166' : '#bddbf18a'
    const u = 0.4 + rng() * 1.1
    c.fillRect(rng() * 246 - 123, rng() * 246 - 123, u, u)
  }
  for (let i = 0; i < 60; i++) {
    c.rotate(turn / 60)
    c.fillStyle = i % 5 ? '#bd9b6c' : '#f7d493'
    c.fillRect(-0.73, 103, 1.46, i % 5 ? 4 : 11)
    if (i % 5) continue
    c.beginPath()
    for (let j = 0; j < 12; j++) {
      const r = j % 2 ? 3.1 : 9
      c.lineTo(Math.sin((j * turn) / 12) * r, 86 + Math.cos((j * turn) / 12) * r)
    }
    c.closePath()
    c.fill()
  }
  for (const r of [66, 71, 99, 116, 119])
    ring(r, r === 99 ? 2.2 : 1, r < 90 ? '#819cad' : '#c78c49')
  for (let i = 0; i < 6; i++) {
    c.rotate(turn / 6)
    c.save()
    c.translate(0, 33)
    ring(33, 0.7, '#cda76292')
    c.restore()
  }
  // Offset ellipses carve out a crescent, lit on the left.
  const moon = c.createRadialGradient(-13, -5, 4, -7, 0, 69)
  moon.addColorStop(0, '#fff6cd')
  moon.addColorStop(0.75, '#a1cfc7')
  moon.addColorStop(1, '#6898a7')
  c.fillStyle = moon
  c.beginPath()
  c.arc(0, 0, 55, -1.13, 1.13, true)
  c.bezierCurveTo(-31, 27, -25, -11, 23, -50)
  c.fill()
  c.translate(22, 0)
  c.fillStyle = '#fdd386'
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 6 : i % 4 ? 13 : 24
    c.lineTo(Math.sin((turn * i) / 16) * r, Math.cos((turn * i) / 16) * r)
  }
  c.closePath()
  c.fill()
}

function plaque(c, legend, dark = false) {
  c.fillStyle = dark ? '#111f27' : '#261617'
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = dark ? '#668188' : '#855839'
  c.strokeRect(8, 11, 496, 234)
  c.strokeStyle = dark ? '#98b8ba' : '#bd874b'
  c.lineWidth = 4
  c.strokeRect(16, 24, 480, 208)
  c.fillStyle = dark ? '#d4e8e3' : '#f4d695'
  c.textAlign = 'center'
  c.font = 'bold 124px Georgia,serif'
  c.fillText(legend, 256, 170, 409)
  for (const x of [29, 483]) {
    c.beginPath()
    for (const [u, v] of [
      [0, -33],
      [8, 0],
      [0, 33],
      [-8, 0],
    ])
      c.lineTo(x + u, 128 + v)
    c.fill()
  }
}

function dialCase(k, display, s) {
  const { box, add, local } = k
  const night = s < 0,
    tint = night ? silver : gold
  local(0, 0, s * 8.1, night ? Math.PI : 0, () => {
    if (night) {
      display('moon', 0, 3.06, 0.129, 2.45, 2.45)
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.307
        add(disk, x, 4.54, 0.163, 0.124, 0.124, 1, tint, 'far')
        if (i) add(disk, x - i * 0.041, 4.54, 0.171, 0.115, 0.124, 1, ink, 'oak')
      }
    } else {
      // The broken clock still has its pendulum and two winding weights.
      for (let i = -5; i <= 5; i++) {
        const t = i * 0.256,
          a = 1.207
        add(
          stud,
          Math.sin(t) * a,
          3.06 + Math.cos(t) * a,
          0.127,
          0.058,
          i % 2 ? 0.183 : 0.268,
          0.044,
          brass,
          'steel',
          0,
          0,
          -t,
        )
      }
      box(0, 0.857, 0.133, 0.061, 1.042, 0.057, brass, 'steel')
      for (const x of [-0.57, 0.57]) {
        box(x, 0.982, 0.135, 0.021, 0.821, 0.016, brass)
        box(x, x < 0 ? 0.734 : 0.503, 0.14, 0.14, 0.42, 0.086, brass, 'steel')
      }
      add(disk, 0, 0.602, 0.173, 0.281, 0.281, 1, brass, 'steel')
      add(disk, 0, 0.602, 0.18, 0.226, 0.226, 1, ink, 'oak')
      add(stud, 0, 0.602, 0.193, 0.106, 0.189, 0.054, tint, 'far')
    }
    for (const side of sides) {
      box(0, 1.611 + side * 0.249, 0.137, 2.51, 0.046, 0.115, brass, 'steel')
      box(0, 4.833 + side * 0.067, 0.072, 3.2, 0.094, 0.186, oak, 'oak')
      for (const y of [1.62, 3.06, 4.54])
        add(stud, side * 1.348, y, 0.178, 0.093, 0.155, 0.042, tint, 'far')
      // Polished brass backplates catch the candle flames.
      for (const j of [-1, 0, 1]) {
        const x = 2.44 * side + j * 0.25
        add(disk, x, 2.289, 0.061, 0.113, 0.23, 1, brass, 'steel')
        box(x, 2.03, 0.183, 0.129, 0.081, 0.134, brass, 'steel')
      }
    }
    display(night ? 'north' : 'south', 0, 1.612, 0.152, 2.25, 0.447)
  })
}

function secretShelf({ box, add, local }, display, s) {
  for (const face of sides) {
    local(6.48 * s + 0.56 * face, 0, 6.18 * s, half * face, () => {
      box(0, 2.858, 0, 2.94, 0.144, 0.14, oak, 'oak')
      for (const t of sides) {
        const x = 1.369 * t
        box(x, 1.47, 0.008, 0.117, 2.747, 0.099, oak, 'oak')
        box(x, 1.5, 0.062, 0.037, 2.576, 0.02, brass, 'steel')
        for (const y of [0.481, 2.556]) add(stud, x, y, 0.084, 0.064, 0.111, 0.048, gold, 'far')
      }
      if (face === s) {
        box(0, 3.068, 0, 1.598, 0.45, 0.091, ink, 'oak')
        display('library', 0, 3.068, 0.051, 1.53, 0.402)
      }
    })
  }
}

export function clockwork(k, finish) {
  const { display, finish: bake } = printAtlas(k, {
    moon: lunar,
    north: (c) => plaque(c, 'MOON HALL', true),
    south: (c) => plaque(c, 'CLOCK HALL'),
    library: (c) => plaque(c, 'LIBRARY'),
    ballroom: (c) => plaque(c, 'BALLROOM'),
    loft: (c) => plaque(c, 'ORGAN LOFT', true),
    west: (c) => plaque(c, 'WEST'),
    east: (c) => plaque(c, 'EAST'),
  })
  for (const s of sides) {
    dialCase(k, display, s)
    secretShelf(k, display, s)
    // Runners lead out from the entrance carpet toward the stairs and
    // ballroom. The pattern remains readable without the colour split.
    for (const t of sides) {
      for (let i = 0; i < 4; i++)
        finish.rug((3.126 + i * 1.718) * t, 0.013, 10.14 * s, 1.715, 1.73, 0, s < 0)
      finish.rug(8.2 * t, 0.013, 8.017 * s, 1.656, 2.437, 0, s < 0)
      finish.rug(4.77 * t, 0.013, 8.019 * s, 1.52, 2.431, 0, s < 0)
    }
    const x = s * 4.73
    k.box(x, 3.643, 7.868, 1.86, 0.488, 0.102, ink, 'oak')
    display(s < 0 ? 'ballroom' : 'library', x, 3.643, 7.926, 1.781, 0.421)
    k.box(-x, 4.98, -7.801, 1.86, 0.452, 0.102, ink, 'oak')
    display(s < 0 ? 'ballroom' : 'library', -x, 4.98, -7.859, 1.781, 0.387, Math.PI)
    k.local(3.69 * s, 4.16, -1.533, s * half, () => {
      k.box(0, 0.528, 0, 1.56, 0.042, 0.233, brass, 'steel')
      for (const x of [-0.607, 0.607]) k.add(stud, x, 0.277, 0.099, 0.07, 0.121, 0.04, gold, 'far')
      display(s < 0 ? 'west' : 'east', 0, 0.274, 0.105, 0.923, 0.294)
    })
    // Ladder backs face the stair runs on both sides.
    k.local(7.384 * s, 0, -1.397, half * s, () => {
      k.box(0, 4.055, 0.015, 1.85, 0.196, 0.072, ink, 'oak')
      display('loft', 0.663, 4.052, 0.06, 0.492, 0.158)
    })
  }
  bake()
}
