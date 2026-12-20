import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'
import { damask, furnishings } from './hollow-finish.js'
import { clockwork } from './hollow-clocks.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2,
  sides = [-1, 1]
const oak = 0x563529,
  black = 0x241516,
  brass = 0xc49048,
  cream = 0xf3d4a4
const fire = new T.Color(14, 3, 0.35)
const gem = new T.OctahedronGeometry(),
  disk = new T.CylinderGeometry(1, 1, 1, 16)
const chain = new T.TorusGeometry(1, 0.033, 6, 36)
function wash(c, n) {
  const r = seeded(51)
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? '#e3be902b' : '#24171836'
    c.fillRect(r() * 512, r() * 512, r() * 3, 0.5 + r() * 4)
  }
}
// All of the brushwork is baked into the portrait once when loading the house.
// The two sockets are pierced after the final varnish for the recessed eyes.
function painting() {
  const c = canvas(768),
    r = seeded(7685)
  c.scale(1.5, 1.5)
  const path = (d, color) => {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  const stroke = (d, color, w) => {
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke(new Path2D(d))
  }
  function shade(x, y, w, h, color, turn = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0.08, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  c.fillStyle = '#0a0a0f'
  c.fillRect(0, 0, 512, 512)
  shade(242, 154, 334, 406, '#88785a')
  shade(340, 128, 219, 279, '#534037')
  // An old mourning veil, folds catching the light on one side.
  path(
    'M10 512 Q26 375 98 330 L123 172 C127 6 358 -46 392 144 Q401 320 461 400 L510 512Z',
    '#0a080c',
  )
  for (const s of sides) {
    c.save()
    c.translate(256, 0)
    c.scale(s, 1)
    for (let i = 0; i < 85; i++) {
      const x = r() * 89,
        a = 57 + x * 0.59
      stroke(
        'M0 50 Q' + a + ' 41 ' + a + ' 181 Q' + a + ' 322 ' + a * 1.71 + ' 450',
        i % 2 ? '#1b182245' : '#a79c7715',
        r() * 3,
      )
    }
    c.restore()
  }
  path(
    'M161 190 C150 72 275 49 330 134 Q348 166 338 235 L314 297 L297 341 L268 366 L237 364 L191 317 L171 240Z',
    '#655543',
  )
  shade(245, 230, 111, 174, '#c7b68a')
  shade(226, 177, 86, 110, '#f2dfbf')
  shade(183, 258, 47, 74, '#c3b79e', -0.4)
  shade(260, 342, 43, 39, '#bbac91')
  shade(323, 168, 46, 96, '#241a14', -0.28)
  shade(284, 238, 43, 99, '#4c3627', -0.19)
  shade(247, 245, 15, 53, '#fff4ce', 0.14)
  shade(253, 279, 22, 10, '#120e11')
  shade(247, 270, 12, 9, '#faf3cf')
  for (const s of sides) {
    c.save()
    c.translate(256, 0)
    c.scale(s, 1)
    shade(45, 223, 55, 57, '#0b090e')
    shade(46, 221, 49, 37, '#000003')
    shade(62, 247, 22, 24, '#1b1920')
    shade(50, 271, 19, 36, '#d4c5a0', 0.74)
    shade(50, 291, 15, 48, '#312428', 0.36)
    shade(43, 188, 59, 11, '#322725', -0.31)
    path('M9 218 Q21 201 49 198 Q78 193 81 211 Q83 243 51 247 Q18 253 9 218Z', '#030307')
    for (let i = 0; i < 15; i++) {
      const x = 17 + r() * 48
      stroke(
        'M' + x + ' 231 l' + (r() * 10 - 9) + ' ' + (19 + 65 * r()),
        '#140e1560',
        0.2 + r() * 2,
      )
    }
    c.restore()
  }
  // Open lips and strands caught against the cheek.
  shade(254, 313, 49, 17, '#332322')
  path('M203 297 Q220 319 251 304 Q282 314 298 285 Q279 324 260 323 Q222 329 203 297', '#100a0e')
  shade(248, 328, 29, 5, '#ded0ab')
  for (let i = 0; i < 52; i++) {
    const x = 148 + r() * 67
    stroke(
      'M' + x + ' 93 Q' + (x - 24) + ' 200 ' + (x + 18) + ' ' + (194 + r() * 239),
      '#0a070f80',
      r() * 2.1,
    )
  }
  for (const s of sides) {
    c.save()
    c.translate(256, 0)
    c.scale(s, 1)
    stroke('M0 464 Q46 432 131 348', '#958367', 2)
    for (let i = 1; i < 24; i++) {
      const x = i * 5.55
      shade(x, 463 - x * 0.73 - x * x * 0.0014, 4, 6, '#c7ba8c')
    }
    c.restore()
  }
  shade(256, 463, 18, 26, '#8f755a')
  shade(256, 463, 10, 17, '#1b0d17')
  // Irregular scumbling and hairline breaks in the varnish.
  c.save()
  c.globalCompositeOperation = 'overlay'
  for (let i = 0; i < 18500; i++) {
    c.fillStyle = i % 2 ? '#ffefcc36' : '#170e1d41'
    c.fillRect(r() * 512, r() * 512, 0.4 + r() * 2, 0.5 + r() * 12)
  }
  c.restore()
  for (let i = 0; i < 21; i++) {
    let x = r() * 512,
      y = r() * 512
    c.beginPath()
    c.moveTo(x, y)
    for (let j = 0; j < 14; j++) c.lineTo((x += r() * 16 - 7), (y += r() * 14 - 3))
    c.strokeStyle = '#b6a0794a'
    c.lineWidth = 0.55
    c.stroke()
  }
  c.globalCompositeOperation = 'destination-out'
  c.fillStyle = '#000'
  for (const s of sides) {
    c.beginPath()
    c.ellipse(256 + s * 44, 221, 26, 17, -s * 0.17, 0, 7)
    c.fill()
  }
  return texture(c)
}

// Finger streaks in the condensation retreat behind the mullions.
function print(c) {
  c.save()
  c.translate(306, 317)
  c.rotate(-0.27)
  c.fillStyle = '#060815d6'
  c.shadowColor = '#141729'
  c.shadowBlur = 8
  c.beginPath()
  c.ellipse(0, 0, 38, 49, 0, 0, 7)
  c.fill()
  c.lineCap = 'round'
  c.strokeStyle = '#060815f2'
  for (const [x, y] of [
    [-43, -88],
    [-17, -128],
    [13, -137],
    [48, -101],
    [66, -30],
  ]) {
    c.beginPath()
    c.moveTo(x * 0.48, -5)
    c.quadraticCurveTo(x * 0.82, y * 0.64, x, y)
    c.lineWidth = 13
    c.stroke()
  }
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = '#07091789'
    c.fillRect(i * 9, 20, 4, 75 + 31 * Math.cos(i * 4))
  }
  c.restore()
}

function moon(moonlit) {
  const c = canvas(512),
    r = seeded(moonlit ? 54 : 227)
  const sky = c.createLinearGradient(0, 0, 0, 500)
  sky.addColorStop(0, '#0a1733')
  sky.addColorStop(0.58, '#4a6b90')
  sky.addColorStop(1, '#668aa3')
  c.fillStyle = sky
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = '#fffbeb'
  c.shadowColor = '#eaf7ff'
  c.shadowBlur = 48
  c.beginPath()
  if (moonlit) c.ellipse(184, 130, 62, 54, 0, 0, 7)
  c.fill()
  c.shadowBlur = 0
  function branch(x, y, a, d, i) {
    const u = x + Math.sin(a) * d,
      v = y - Math.cos(a) * d
    c.strokeStyle = '#101729'
    c.lineWidth = i * i * 0.48
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
    if (i > 1)
      for (const s of sides)
        branch(u, v, a + s * (0.12 + 0.55 * r()), d * (0.56 + 0.39 * r()), i - 1)
  }
  branch(420, 550, -0.1, 160, 8)
  branch(-20, 376, 0.57, 116, 7)
  branch(64, 530, 0.16, 161, 7)
  if (moonlit) print(c)
  // A punched-out corner retains long shards and a web of fine cracks.
  c.fillStyle = '#080d16'
  c.beginPath()
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14,
      d = i % 2 ? 18 + 24 * r() : 42 + 32 * r()
    c.lineTo(88 + d * Math.cos(a), 264 + d * Math.sin(a))
  }
  c.fill()
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    c.beginPath()
    for (let j = 0; j < 7; j++) {
      const u = a + 0.16 * (r() - 0.5),
        d = 19 * j + 29
      c.lineTo(88 + d * Math.cos(u), 264 + d * Math.sin(u))
    }
    c.lineWidth = r() * 1.89
    c.strokeStyle = '#9cbced'
    c.stroke()
  }
  wash(c, 5200)
  return texture(c)
}

function art(scene) {
  const pattern = damask(),
    portrait = painting(),
    glass = moon(true),
    dusk = moon(false),
    batches = new Map()
  // Bake each wall treatment into one draw call, including repeated panels.
  function panel(map, x, y, z, w, h, angle) {
    if (!batches.has(map)) batches.set(map, { points: [], uv: [] })
    const { points, uv } = batches.get(map)
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [0, 1],
      [0, 0],
    ]) {
      points.push(
        x + (u - 0.5) * w * Math.cos(angle),
        y + (v - 0.5) * h,
        z - (u - 0.5) * w * Math.sin(angle),
      )
      uv.push(u * (map === pattern ? w / 5 : 1), v * (map === pattern ? h / 5 : 1))
    }
  }
  function finish() {
    for (const [map, { points, uv }] of batches) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.computeVertexNormals()
      const mat =
        map === glass || map === dusk
          ? new T.MeshBasicMaterial({ map, color: new T.Color(1.5, 1.65, 2) })
          : new T.MeshStandardMaterial({ map, alphaTest: map === portrait ? 0.44 : 0 })
      scene.add(new T.Mesh(g, mat))
    }
  }
  return { pattern, portrait, glass, dusk, panel, finish }
}

function stairs({ box, add }, deck, finish) {
  const { inner, outer, top, flat, end } = deck
  const width = outer - inner,
    span = end - flat
  for (const s of sides) {
    const x = s * (inner + width / 2)
    box(x, top / 2, 0, width, top, flat * 2, oak, 'oak')
    finish.rug(x, top + 0.01, 0, width * 0.69, flat * 2)
    for (const t of sides) {
      // Solid continuous incline for collision, matching the height field.
      const shape = new T.Shape()
      shape.moveTo(0, 0)
      shape.lineTo(span, 0)
      shape.lineTo(span, top)
      shape.closePath()
      add(
        new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }),
        x - (t * width) / 2,
        0,
        end * t,
        1,
        1,
        1,
        oak,
        'oak',
        half * t,
      )
      const angle = t * Math.atan2(top, span)
      finish.rug(
        x,
        top / 2 + 0.01,
        (t * (flat + end)) / 2,
        width * 0.69,
        Math.hypot(span, top),
        angle,
      )
      for (let i = 0; i < 13; i++) {
        const u = (i + 0.5) / 13
        box(x, u * top + 0.014, t * (end - u * span), width, 0.018, 0.052, brass, 'steel', 0, angle)
      }
    }
  }
}

function volumes({ box, rand }, b, finish) {
  const { x, z, w, d, h, y: base } = b
  box(x, base + h / 2, z, w, h, d, black, 'oak')
  const wide = w > d,
    n = Math.floor(h / 0.48),
    span = (wide ? w : d) - 0.14
  for (let i = 0; i <= n; i++)
    box(x, base + 0.07 + ((h - 0.14) * i) / n, z, w + 0.06, 0.092, d + 0.06, oak, 'oak')
  const colors = [0x903a32, 0x36504d, 0x966733, 0x332a36, 0x674938, 0xb59268]
  for (let i = 0; i < n; i++) {
    let u = -span / 2
    while (u < span / 2 - 0.15) {
      const size = 0.105 + rand() * 0.115,
        high = 0.24 + rand() * 0.105
      const v = u + size / 2,
        y = base + 0.115 + ((h - 0.14) * i) / n
      const bx = wide ? x + v : x,
        bz = wide ? z : z + v,
        bw = wide ? size - 0.008 : w + 0.034,
        bd = wide ? d + 0.034 : size - 0.008
      box(bx, y + high / 2, bz, bw, high, bd, colors[Math.floor(rand() * colors.length)])
      finish.book(wide, bx, y + high / 2, bz, bw, high, bd)
      if (rand() > 0.6)
        box(
          bx,
          y + high - 0.083,
          bz,
          wide ? size - 0.02 : w + 0.044,
          0.022,
          wide ? d + 0.044 : size - 0.02,
          brass,
        )
      u += size
    }
  }
}

function candle({ add }, x, y, z) {
  add(disk, x, y + 0.11, z, 0.05, 0.22, 0.05, cream)
  add(gem, x, y + 0.29, z, 0.044, 0.105, 0.044, fire, 'far')
}
function mantle(k, p, side) {
  const { box, add, local, rand } = k
  const angle = side > 0 ? Math.PI : 0
  // The north portrait sits between the two ranks of pipes. Keep the
  // painted eye holes and the lights behind them in the same local frame.
  const center = side < 0 ? 5.46 : 4.1,
    scale = side < 0 ? 0.73 : 1
  p.panel(p.portrait, 0, center, side * 6.635, 2.52 * scale, 2.95 * scale, angle)
  local(0, 0, side * 6.7, angle, () => {
    // Light catches two tiny vitreous beads behind the painted sockets.
    // Their depth creates real parallax as the viewer moves across the room.
    box(0, center + 0.202 * scale, 0.015, 0.96 * scale, 0.41 * scale, 0.01, 0x010104)
    for (const s of sides) {
      if (side < 0)
        add(
          gem,
          (s * 44 * 2.52 * scale) / 512,
          center + 0.202 * scale,
          0.031,
          0.028,
          0.032,
          0.011,
          new T.Color(36, 21, 8),
          'far',
        )
    }
    box(0, 1, 0.035, 3.6, 2, 0.115, 0x675444, 'cast')
    box(0, 0.87, 0.1, 2.38, 1.74, 0.04, 0x12090a)
    box(0, 2.05, 0.092, 3.94, 0.21, 0.35, oak, 'oak')
    box(0, 1.95, 0.165, 3.92, 0.034, 0.22, brass)
    for (const s of sides) {
      box(1.5 * s, 0.98, 0.126, 0.49, 1.96, 0.14, 0x987651, 'cast')
      for (const [m, color] of [
        [0, oak],
        [0.126, brass],
        [0.205, black],
      ]) {
        box(
          s * (1.26 + m) * scale,
          center,
          0.08,
          0.125 * scale,
          (3.12 + 2 * m) * scale,
          0.095,
          color,
          'oak',
        )
        box(
          0,
          center + s * (1.475 + m) * scale,
          0.08,
          (2.52 + 2 * m) * scale,
          0.125 * scale,
          0.095,
          color,
          'oak',
        )
      }
      for (let i = 0; i < 4; i++) candle(k, s * (1.12 + i * 0.19), 2.155, 0.207)
    }
    for (let i = 0; i < 42; i++) {
      const x = 2 * rand() - 1,
        h = (0.2 + rand() * 0.63) * (1 - 0.4 * Math.abs(x))
      if (side === 1)
        add(
          gem,
          x,
          0.21 + h * 0.48,
          0.155 + rand() * 0.058,
          0.109,
          h * 0.71,
          0.048,
          i % 3 ? fire : new T.Color(12, 0.48, 0.09),
          'far',
          0,
          0,
          x * 0.23,
        )
      else if (i % 3 === 0) candle(k, x, rand() * 0.22, 0.18)
    }
    for (let i = 0; i < 10; i++) box(i * 0.226 - 1.02, 0.18, 0.245, 0.029, 0.36, 0.027, black)
  })
}

function pipeOrgan(k, side) {
  const { box, local, add } = k
  local(side * 2.53, 4.16, -6.28, 0, () => {
    box(0, 1.5, 0.013, 1.6, 1.5, 0.037, black, 'oak')
    for (const t of sides) {
      box(t * 0.81, 1.14, 0.05, 0.081, 2.28, 0.11, brass, 'steel')
      box(t * 0.69, 0.41, 0.337, 0.087, 0.78, 0.104, oak, 'oak')
      candle(k, t * 0.666, 0.818, 0.214)
    }
    // Each flue has its own speaking length and slotted lip. A pale key
    // fronts every note, with groups of two and three sharps above.
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.136
      const h = 0.98 - 0.084 * Math.abs(i) + 0.21 * Math.cos(i * 1.3) ** 2
      const finish = i % 3 === 0 ? 0xcabdb1 : brass
      add(disk, x, 0.939 + h / 2, 0.066, 0.057, h, 0.057, finish, 'steel')
      box(x, 1.074, 0.119, 0.065, 0.038, 0.012, black)
      box(x, 1.113, 0.125, 0.083, 0.017, 0.014, cream)
      add(disk, x, 0.929 + h, 0.066, 0.066, 0.044, 0.066, finish, 'steel')
    }
    for (let i = 0; i < 28; i++) {
      const x = (i - 13.5) * 0.043
      box(x, 0.812, 0.262, 0.04, 0.032, 0.205, i % 6 ? cream : 0xd8b58e)
      if (![2, 6].includes(i % 7)) box(x + 0.0215, 0.85, 0.212, 0.029, 0.05, 0.122, black)
    }
    box(0, 0.64, 0.333, 1.21, 0.139, 0.034, black, 'oak')
    for (let i = 0; i < 13; i++) box((i - 6) * 0.081, 0.64, 0.362, 0.029, 0.049, 0.031, brass)
    for (const h of [0.935, 2.26]) box(0, h, 0.082, 1.73, 0.046, 0.126, brass, 'steel')
  })
}

function organLoft(k) {
  const { box, add, local } = k
  const velvet = 0x702733
  box(0, 4.168, -5.13, 11.61, 0.013, 1.42, velvet, 'cast')
  for (const s of sides) {
    pipeOrgan(k, s)
    candle(k, s * 0.86, 5.132, -4.202)
    box(0, 4.177, -5.13 + 0.582 * s, 11.55, 0.006, 0.021, brass)
    box(s * 4.78, 4.167, -2.65, 1.42, 0.012, 3.55, velvet, 'cast')
    // The low screen above the gallery stairs is also cover from the
    // other team's vestibule. On both faces its velvet hangs below the rail.
    local(s * 4.73, 3.865, 7.4, 0, () => {
      for (const face of sides) {
        for (let n = -8; n <= 8; n++) {
          const bottom = 0.11 * Math.cos(n * 0.71)
          box(
            n * 0.139,
            bottom * 0.5,
            face * 0.39,
            0.145,
            1.39 - bottom,
            0.082,
            n % 2 ? velvet : 0x591b26,
            'cast',
          )
          box(n * 0.139, bottom - 0.71, face * 0.414, 0.145, 0.036, 0.06, brass, 'steel')
        }
        box(0, 0.706, face * 0.42, 2.41, 0.126, 0.121, oak, 'oak')
        box(0, 0.64, face * 0.452, 2.43, 0.025, 0.078, brass)
      }
    })
  }
  for (const [x, z, w, h] of [
    [0, -4.14, 2.1, 0.94],
    [-4.78, -0.58, 2.36, 0.88],
    [4.78, -0.58, 2.36, 0.88],
  ]) {
    local(x, 4.16, z, 0, () => {
      box(0, h + 0.009, -0.1, w + 0.045, 0.042, 0.28, brass, 'steel')
      box(0, 0.122, 0.03, w, 0.083, 0.073, oak, 'oak')
      for (let i = -2; i <= 2; i++) {
        const a = (i * w) / 5
        box(a, h * 0.53, 0.024, w * 0.168, h - 0.315, 0.044, black, 'oak')
        box(a, h * 0.53, 0.048, w * 0.14, h - 0.37, 0.035, velvet, 'cast')
        add(gem, a, h * 0.53, 0.071, 0.086, 0.171, 0.052, brass, 'steel')
      }
    })
  }
}

function fixture(k) {
  const { pipe, add } = k
  pipe([0, 4.16, 0], [0, 7.2, 0], 0.037, brass)
  add(chain, 0, 4.55, 0, 1.62, 1.62, 1.62, brass, 'steel', 0, half + 0.21)
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7,
      x = Math.cos(a) * 1.62,
      z = Math.sin(a) * 1.62,
      y = 4.55 - 0.21 * z
    pipe([0, 5.69, 0], [x, y, z], 0.02, brass)
    if (i === 4 || i === 10) continue
    candle(k, x, y, z)
    const low = y - 0.32 - (i % 4) * 0.115
    pipe([x, y, z], [x, low, z], 0.013, brass)
    add(gem, x, low, z, 0.084, 0.199, 0.084, cream, 'steel')
  }
  add(gem, 0, 4.12, 0, 0.19, 0.4, 0.19, brass, 'steel')
}

function windowBay(k, art, x, z, a) {
  const { box, local } = k
  art.panel(z ? art.dusk : art.glass, x - 0.04 * Math.sign(x), 3.72, z, 3.09, 5.28, a)
  local(x, 3.72, z, a, () => {
    box(0, 0, 0.079, 0.083, 5.33, 0.06, black)
    for (const s of sides) {
      box(1.61 * s, 0, 0.069, 0.165, 5.64, 0.147, oak, 'oak')
      box(0, 2.71 * s, 0.082, 3.52, 0.18, 0.205, brass, 'oak')
      box(0.81 * s, 0, 0.079, 0.071, 5.35, 0.06, black)
      box(0, 1.41 * s, 0.079, 3.09, 0.079, 0.061, black)
      box(0, -1.68 + s * 0.39, 0.129, 3.63, 0.21, 0.082, oak, 'oak', 0, 0, s * 0.29)
    }
    box(0, 0.13, 0.079, 3.09, 0.079, 0.061, black)
  })
}
// Cool streaks through the crossed boards. One premultiplied pass over the oak.
function spill(scene) {
  const c = canvas(512),
    g = c.createLinearGradient(0, 0, 512, 0)
  g.addColorStop(0, '#8ecaff00')
  g.addColorStop(0.55, '#8ecaff7a')
  g.addColorStop(1, '#8ecaff15')
  c.fillStyle = g
  c.filter = 'blur(4px)'
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) c.fillRect(i * 128 + 8, j * 128 + 8, 112, 112)
  c.globalCompositeOperation = 'destination-out'
  c.strokeStyle = 'black'
  c.lineWidth = 35
  c.beginPath()
  c.moveTo(120, 0)
  c.lineTo(316, 512)
  c.moveTo(284, 0)
  c.lineTo(154, 512)
  c.stroke()
  const pos = [],
    uv = []
  for (const side of sides)
    for (const z of [-10.5, 10.5, 0]) {
      const w = z ? 7.85 : 1.82
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [1, 1],
        [0, 1],
        [0, 0],
      ]) {
        pos.push(side * (11.8 - u * w), 0.005, z + 3 * (v - 0.5) + u * 0.13 * w)
        uv.push(u, v)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const mat = new T.MeshBasicMaterial({
    map: texture(c),
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  mat.forceSinglePass = true
  scene.add(new T.Mesh(geo, mat))
}

// A pair of stopped clocks marks the two entrances.
function vestibule(k, s) {
  const { local, add, box, pipe } = k
  local(0, 0, 8.1 * s, s === 1 ? 0 : Math.PI, () => {
    box(0, 3.47, 0.031, 2.67, 6.7, 0.046, black, 'oak')
    add(disk, 0, 3.06, 0.096, 1.16, 0.06, 1.16, cream, 'grain', 0, half)
    add(chain, 0, 3.06, 0.143, 1.15, 1.15, 1.15, brass, 'steel')
    // A star fracture runs from the edge of the dial past the hands.
    const split = (a, b) => pipe([a[0] * s, a[1], 0.137], [b[0] * s, b[1], 0.137], 0.009, black)
    if (s > 0)
      for (const branch of [
        [
          [-0.86, 2.31],
          [-0.55, 2.64],
          [-0.26, 2.57],
          [0.27, 2.92],
          [0.14, 3.07],
          [0.33, 3.35],
          [0.41, 3.92],
          [0.52, 4.06],
        ],
        [
          [0.27, 2.92],
          [0.36, 2.76],
          [0.64, 2.72],
          [0.71, 2.18],
        ],
        [
          [-0.55, 2.64],
          [-0.44, 2.96],
          [-0.89, 3.44],
        ],
      ])
        for (let i = 1; i < branch.length; i++) split(branch[i - 1], branch[i])
    // Narrow, ragged scratches bite through the wallpaper beside the clock.
    for (let j = 0; j < 4; j++) {
      let x = s * (1.77 + j * 0.166),
        y = 4.61 - j * 0.07
      for (let i = 0; i < 8; i++) {
        const dx = s * (0.076 + 0.056 * Math.sin(i * 0.65)),
          dy = -0.224 - j * 0.017
        const width = 0.006 + 0.031 * Math.sin(i * 0.43)
        pipe([x, y, 0.021], [x + dx, y + dy, 0.021], width, black)
        pipe([x + width, y, 0.016], [x + dx + width, y + dy, 0.016], width * 0.33, cream)
        x += dx
        y += dy
      }
    }
    if (s > 0) {
      pipe([0, 3.06, 0.161], [s * 0.58, 3.56, 0.161], 0.036, black)
      pipe([0, 3.06, 0.17], [-s * 0.47, 3.18, 0.17], 0.044, black)
    }
    for (const t of sides) {
      box(t * 1.4, 3.53, 0.072, 0.162, 7, 0.153, oak, 'oak')
      box(t * 1.32, 3.53, 0.13, 0.036, 7, 0.05, brass)
      box(t * 2.44, 1.95, 0.095, 0.89, 0.13, 0.32, oak, 'oak')
      for (const x of [-0.25, 0, 0.25]) candle(k, 2.44 * t + x, 2.02, 0.19)
    }
  })
}

export function hollowScenery(k, map, scene) {
  const { box, local } = k,
    p = art(scene),
    finish = furnishings(scene)
  box(0, -0.09, 0, 24, 0.18, 32, 0x865742, 'oak')
  box(0, 7.28, 0, 24, 0.16, 32, 0x74635a, 'cast')
  for (let z = -14; z < 16; z += 4) box(0, 7, z, 24, 0.4, 0.26, oak, 'oak')
  for (let x = -10; x < 12; x += 4) box(x, 6.87, 0, 0.24, 0.35, 32, oak, 'oak')
  finish.rug(0, 0.008, 0, 4.5, 13.4)
  for (const s of sides) {
    for (const x of [2, 2.13]) box(s * x, 0.01, 0, 0.045, 0.004, 13.4, brass)
    finish.rug(0, 0.008, s * 11.95, 4.5, 7.7, 0, s < 0)
    if (s > 0) finish.dial(s)
    for (const z of [0, 10.6, -10.6]) windowBay(k, p, 12 * s, z, -s * half)
    mantle(k, p, s)
    vestibule(k, s)
    for (let i = 0; i < 31; i++)
      box(s * 1.82, 0.01, i * 0.419 - 6.28, 0.147, 0.005, 0.147, brass, 'grain', Math.PI / 4)
    for (const x of [2, 2.13]) box(s * x, 0.01, 11.95, 0.045, 0.004, 7.7, brass)
    for (const x of [2, 2.13]) box(s * x, 0.01, -11.95, 0.045, 0.004, 7.7, brass)
  }
  spill(scene)
  clockwork(k, finish)
  fixture(k)
  organLoft(k)
  stairs(k, map.deck, finish)
  for (const b of map.boxes) {
    const { x, z, w, d, h, material: m } = b
    if (m === 'ceiling') continue
    if (m === 'books' || (m === 'lintel' && w < d)) {
      volumes(k, b, finish)
      continue
    }
    if (m === 'pale') {
      timberCrate(k, x, 0, z, w, h, d)
      continue
    }
    box(x, b.y + h / 2, z, w, h, d, m === 'column' || m === 'lintel' ? oak : 0x846e60, 'oak')
    if (m === 'column') {
      // Dark recessed borders and raised oak on each pier. Keep the veneer
      // within the existing plinth so it never hides a narrow line of fire.
      for (let face = 0; face < 4; face++) {
        const span = face % 2 ? d : w,
          edge = (face % 2 ? w : d) / 2
        local(x, 3.35, z, face * half, () => {
          box(0, 0, edge, span - 0.18, 3.95, 0.024, black, 'oak')
          box(0, 0, edge + 0.012, span - 0.29, 3.81, 0.03, 0x865035, 'oak')
          for (const s of sides) {
            box((span / 2 - 0.118) * s, 0, edge + 0.014, 0.021, 3.89, 0.014, 0x975f2c, 'steel')
            box(0, 1.94 * s, edge + 0.014, span - 0.234, 0.021, 0.014, 0x975f2c, 'steel')
            box(
              0,
              1.55 * s,
              edge + 0.026,
              0.205,
              0.205,
              0.019,
              0x976736,
              'steel',
              0,
              0,
              Math.PI / 4,
            )
            box(0, 1.55 * s, edge + 0.034, 0.16, 0.16, 0.021, black, 'oak', 0, 0, Math.PI / 4)
          }
        })
      }
      for (const y of [0.19, 1.15, 5.55, 6.79]) {
        box(x, y, z, w + 0.118, 0.17, d + 0.118, black, 'oak')
        box(x, y + 0.085, z, w + 0.132, 0.04, d + 0.132, brass, 'steel')
      }
      for (const i of sides)
        for (const j of sides)
          box(x + (i * w) / 2, 3.31, z + (j * d) / 2, 0.053, 4.35, 0.053, brass)
      continue
    }
    if (m === 'lintel') continue
    for (const s of sides) {
      if ((m === 'windows' ? x : m === 'end' ? z : 0) * s > 0) continue
      const a = m === 'windows' ? s * half : s === 1 ? 0 : Math.PI
      const span = m === 'windows' ? d : w
      const px = m === 'windows' ? x + (s * w) / 2 : x,
        pz = m === 'windows' ? z : z + (s * d) / 2
      p.panel(p.pattern, px + 0.007 * Math.sin(a), 3.98, pz + 0.007 * Math.cos(a), span, 5.56, a)
      local(px, 0, pz, a, () => {
        box(0, 0.6, 0.03, span, 1.2, 0.07, oak, 'oak')
        box(0, 1.2, 0.05, span, 0.082, 0.105, brass)
        for (let i = 0.48; i < span; i += 0.92)
          box(i - span / 2, 0.6, 0.078, 0.076, 1.17, 0.083, black, 'oak')
        box(0, 0.11, 0.084, span, 0.18, 0.06, black, 'oak')
        box(0, 1.104, 0.079, span, 0.054, 0.056, 0x835738, 'oak')
        box(0, 0.214, 0.079, span, 0.054, 0.056, 0x835738, 'oak')
        box(0, 6.65, 0.08, span, 0.24, 0.18, oak, 'oak')
      })
    }
  }
  p.finish()
  finish.bake()
  stains(scene)
}

// The apparition and each suspended puppet use just one draw call per moving
// part. Vary ring radii along each joint or lock of hair instead of scaling a
// rigid cylinder. Their space is local to the wall, positive Z into the room.
function sculpture() {
  const positions = [],
    colors = [],
    indices = [],
    r = seeded(3263)
  const v = new T.Vector3(),
    n = new T.Vector3(),
    u = new T.Vector3(),
    axis = new T.Vector3()
  const tint = new T.Color()
  function bands(rows, cols, point) {
    const start = positions.length / 3
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < cols; j++) {
        point(i, (j * 2 * Math.PI) / cols)
        positions.push(v.x, v.y, v.z)
        colors.push(tint.r, tint.g, tint.b)
        if (i) {
          const a = start + i * cols + j,
            b = start + i * cols + ((j + 1) % cols)
          indices.push(a - cols, b - cols, b, b, a, a - cols)
        }
      }
  }
  function strand(color, path, cols = 7) {
    const pts = path.map(([x, y, z]) => new T.Vector3(x, y, z))
    let last = -1
    bands(path.length - 1, cols, (i, a) => {
      if (i !== last) {
        axis.subVectors(pts[Math.min(i + 1, path.length - 1)], pts[Math.max(i - 1, 0)]).normalize()
        if (i === 0) u.set(Math.abs(axis.x) > 0.97 ? 0 : 1, Math.abs(axis.x) > 0.97 ? 1 : 0, 0)
        n.crossVectors(axis, u).normalize()
        u.crossVectors(n, axis)
        last = i
      }
      const size = path[i][3]
      v.copy(pts[i])
        .addScaledVector(u, size * Math.cos(a))
        .addScaledVector(n, size * Math.sin(a))
      tint.set(color).multiplyScalar(0.71 + r() * 0.42)
    })
  }
  function oval(color, x, y, z, w, h, d) {
    bands(8, 12, (i, a) => {
      const p = (Math.PI * i) / 8
      v.set(
        x + w * Math.cos(a) * Math.sin(p),
        y + h * Math.cos(p),
        z + d * Math.sin(a) * Math.sin(p),
      )
      tint.set(color)
    })
  }
  function finish(group, name, x, y, z) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: T.DoubleSide }),
    )
    mesh.position.set(x, y, z)
    mesh.name = name
    group.add(mesh)
    return mesh
  }
  return { strand, oval, bands, finish, tint, v, r }
}
const ash = 0xc4b8a2,
  soot = 0x0d0b13,
  bone = 0xe2ddc6

function banshee(group) {
  const { strand, bands, oval, finish, tint, v, r } = sculpture()
  const spot = (x, y) => Math.exp(-x * x - y * y)
  // Layer the planes of the temples, cheekbones, nasal bridge and hollow jaw
  // into a continuous skin, with deep recesses under the brow.
  bands(76, 104, (i, a) => {
    const p = (Math.PI * i) / 76,
      y = 0.675 * Math.cos(p)
    const x = 0.503 * Math.sin(a) * Math.sin(p) * (1 + 0.27 * Math.min(y * 2, 0))
    const w = Math.abs(x)
    let z = 0.5 * Math.cos(a) * Math.sin(p)
    tint.set(bone)
    if (Math.cos(a) > 0) {
      const brow = spot((w - 0.206) / 0.177, (y - 0.176 + 0.17 * w) / 0.059)
      const socket = spot((w - 0.194) / 0.158, (y - 0.049 - 0.08 * w) / 0.108)
      const cheek = spot((w - 0.272) / 0.128, (y + 0.107) / 0.093)
      const nose = spot(x / 0.059, (y + 0.039) / 0.153)
      const lip = spot(x / 0.202, (y + 0.372 - 0.22 * w) / 0.18)
      const mouth = spot(x / 0.154, (y + 0.365 - 0.21 * w) / 0.135)
      const shadow = spot(x / 0.083, (y + 0.143) / 0.025)
      z +=
        0.092 * brow -
        0.146 * socket +
        0.088 * cheek +
        0.124 * nose +
        0.039 * lip -
        0.143 * mouth -
        0.021 * shadow
      const scar = spot((w - 0.204 - 0.01 * Math.cos(32 * y)) / 0.026, (y + 0.11) / 0.23)
      tint.multiplyScalar(
        Math.max(
          0.002,
          1 - 3.98 * socket - 4.7 * mouth - 0.83 * shadow - 0.71 * scar - 0.36 * lip - 0.28 * w,
        ),
      )
    }
    tint.multiplyScalar(0.67 + 0.4 * r())
    v.set(x, y, z)
  })
  for (const s of sides) {
    oval(0x07030a, s * 0.196, 0.061, 0.394, 0.095, 0.062, 0.063)
    oval(new T.Color(18, 20, 15), s * 0.196, 0.061, 0.458, 0.022, 0.025, 0.018)
    for (let j = 0; j < 5; j++) {
      const x = s * (0.013 + j * 0.029),
        y = -0.184 - (0.032 * j) / 5
      strand(0xbcab8f, [
        [x, y, 0.477 - 0.007 * j, 0.016],
        [x, y - 0.057 - r() * 0.046, 0.469 - 0.007 * j, 0.004],
      ])
    }
  }
  // Dry strands fall forward across one side of the brow.
  for (let j = 0; j < 16; j++) {
    const x = 0.067 + 0.071 * r()
    strand(
      j % 3 ? soot : 0x443232,
      [
        [-0.15, 0.64, 0.178, 0.028],
        [-0.19, 0.5, 0.398, 0.025],
        [-x, 0.27, 0.504, 0.011],
        [-x + 0.027, -0.15, 0.547, 0.006],
        [-0.286, -0.38 - 0.21 * r(), 0.526, 0.001],
      ],
      4,
    )
  }
  // Matted, asymmetric wet locks separate into individual wisps at the ends.
  for (let i = 0; i < 146; i++) {
    const s = i % 2 ? 1 : -1,
      x = 0.405 + r() * 0.18,
      z = 0.49 - r() * 0.83
    const fall = 0.68 + 0.97 * r(),
      l = 0.024 + r() * 0.046,
      drift = 0.11 * (r() - 0.5)
    const light = i % 8 === 0 ? 0x423335 : i % 3 ? soot : 0x241b23
    const part = i < 12 ? 0.75 : 1
    strand(
      light,
      [
        [s * 0.025, 0.605, 0.07, l],
        [s * 0.19, 0.634, z * 0.44, l * 1.84],
        [s * x * 0.74, 0.489, z * 0.83, l * 1.61],
        [s * x * part, 0.197, z, l * 1.33],
        [s * (x + drift) * part, -0.13, z + 0.06, l],
        [s * x * part, -fall * 0.4, z + 0.071, l * 0.77],
        [s * (x + 0.084), -0.73 * fall, z + 0.15, l * 0.54],
        [s * (x + drift), -fall, z + 0.19, 0.002],
      ],
      5,
    )
  }
  const head = finish(group, 'The widow', 0, 4.26, 5.58)
  // Long tresses lag the head and hang with gravity. Keep the skull rigid.
  const hair = head.geometry.getAttribute('position').clone()
  for (let i = 0; i < hair.count; i++) {
    const drop = Math.max(0, -hair.getY(i) - 0.67)
    hair.setX(i, hair.getX(i) - 1.26 * drop)
  }
  head.geometry.morphAttributes.position = [hair]
  head.updateMorphTargets()
  return head
}

function limbs(group) {
  const { strand, oval, finish } = sculpture()
  // Four dislocated arms brace the creature against the frame.
  strand(
    0x493c43,
    [
      [0, 3.17, -0.08, 0.34],
      [0, 3.49, 0.13, 0.42],
      [0, 3.97, 0.32, 0.57],
      [0, 4.39, 0.33, 0.54],
      [0, 4.45, 0.5, 0.42],
      [0, 4.15, 0.87, 0.29],
    ],
    16,
  )
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const y = 4.09 - i * 0.117
      strand(0x978371, [
        [0, y, 0.835 - 0.049 * i, 0.02],
        [s * 0.28, y + 0.014, 0.783 - 0.04 * i, 0.043],
        [s * 0.48, y + 0.105, 0.57 - 0.031 * i, 0.018],
      ])
    }
    for (const upper of [true, false]) {
      const v = upper ? 1 : -1
      const y = 4.17 + (upper ? 0.24 : -0.29)
      const elbow = upper ? 6.125 : 3.16
      const wrist = upper ? 5.36 : 2.83
      const arm = upper ? 1.68 : 1.44
      const j = s * 0.09
      strand(
        ash,
        [
          [s * 0.24, y, 0.38, 0.24],
          [s * 0.69, y + v * 0.09, 0.57, 0.177],
          [s * 0.96, y + v * 0.47, 0.69, 0.12],
          [s * (arm - 0.16), elbow - 0.18 * v, 0.62, 0.084],
          [s * arm, elbow + j, 0.58, 0.122],
          [s * (arm + 0.18), elbow - 0.118 + j, 0.54, 0.074],
          [s * 2.11, wrist + 0.172, 0.47, 0.114],
          [s * 2.44, wrist + j, 0.31, 0.059],
          [s * 2.61, wrist - 0.074 + j, 0.207, 0.116],
          [s * 2.7, wrist - 0.153 + j, 0.154, 0.08],
        ],
        11,
      )
      oval(0xa49385, s * arm, elbow + j, 0.58, 0.091, 0.143, 0.108)
      for (let f = 0; f < 5; f++) {
        const z = 0.035 * f,
          dx = f * 0.087,
          dy = 0.16 * f
        const a = wrist + j - 0.303 + f * 0.084,
          b = 2.468 + dx
        strand(bone, [
          [s * 2.61, wrist - 0.085 + j, 0.198, 0.063],
          [s * b, a, 0.194 + z, 0.044],
          [s * (b + 0.066 + dx * 0.34), a - 0.207 + dy * 0.49, 0.291 + z, 0.024],
          [s * (b + 0.114 + dx * 0.61), a - 0.33 + dy * 0.47, 0.237, 0.041],
          [s * (b + 0.128 + dx * 0.79), a - 0.596 + dy * 0.51, 0.087, 0.016],
          [s * (b + 0.08 + dx * 0.83), a - 0.688 + dy * 0.49, 0.036, 0.002],
        ])
      }
    }
  }
  const body = finish(group, 'The broken frame', 0, 0, 6.7)
  body.rotation.y = Math.PI
}

function puppet(group, x, y, z, turn) {
  const { strand, oval, finish } = sculpture()
  strand(black, [
    [0, 3.7, 0, 0.014],
    [0, 0.31, 0, 0.014],
  ])
  oval(ash, 0, 0.019, 0, 0.301, 0.342, 0.275)
  strand(
    0x602932,
    [
      [0, -0.22, 0, 0.112],
      [0, -0.36, 0, 0.196],
      [0, -0.63, 0, 0.148],
      [0, -0.906, 0, 0.352],
      [0, -0.925, 0, 0.003],
    ],
    15,
  )
  for (const s of sides) {
    const bend = 0.251 * s
    oval(soot, s * 0.128, 0.053, 0.234, 0.086, 0.084, 0.041)
    oval(new T.Color(5, 2, 1), s * 0.128, 0.053, 0.277, 0.012, 0.012, 0.01)
    oval(soot, s * 0.282, 0.197, -0.012, 0.111, 0.154, 0.155)
    strand(black, [
      [s * 0.011, 0.228, 0.218, 0.012],
      [s * 0.09, 0.142, 0.246, 0.011],
      [s * 0.037, 0.062, 0.277, 0.004],
    ])
    strand(ash, [
      [0.16 * s, -0.32, 0, 0.072],
      [0.414 * s, -0.511 + bend, 0.026, 0.055],
      [0.499 * s, -0.72 + bend, 0.126, 0.046],
    ])
    strand(ash, [
      [s * 0.129, -0.87, 0, 0.065],
      [s * 0.156, -1.107, 0.085, 0.05],
      [s * 0.21, -1.264 - bend * 0.6, 0.03, 0.031],
    ])
    oval(soot, s * 0.214, -1.282 - bend * 0.6, 0.058, 0.065, 0.057, 0.094)
  }
  strand(0x2f0d10, [
    [-0.12, -0.088, 0.236, 0.008],
    [0, -0.143, 0.253, 0.025],
    [0.124, -0.095, 0.235, 0.006],
  ])
  const mesh = finish(group, 'Clockwork doll', x, y, z)
  mesh.rotation.y = turn
  return mesh
}

export function hollowHaunting(group) {
  limbs(group)
  const head = banshee(group)
  const dolls = [
    puppet(group, 2.47, 5.36, 8.66, 0.17),
    puppet(group, -2.5, 5.05, -8.7, Math.PI - 0.28),
    puppet(group, 10.48, 5.22, -2.82, -1.18),
    puppet(group, -10.48, 5.22, 2.82, 1.96),
  ]
  const update = (t) => {
    const tilt = 0.31 * Math.sin(t * 0.734) + 0.292 * Math.tanh(9 * Math.sin(0.49 * t + 1))
    head.rotation.set(
      0.192 + 0.077 * Math.sin(0.993 * t),
      Math.PI + 0.366 * Math.sin(0.944 * t),
      tilt,
      'YXZ',
    )
    head.morphTargetInfluences[0] = tilt + 0.089 * Math.sin(2.67 * t)
    head.position.y = 4.26 + 0.084 * Math.sin(0.963 * t)
    dolls.forEach((d, i) => {
      d.rotation.z = 0.137 * Math.sin(0.887 * t + i) + 0.09 * (i % 2 ? -1 : 1)
      d.rotation.x = 0.157 * Math.cos(1.125 * t + i * 0.78)
    })
  }
  update(0)
  return update
}
// Paint strokes taper, split and run down the wallpaper. The same wheel
// appears under the chandelier, in the library and around the fractured clock.
function markings(kind) {
  const c = canvas(768),
    r = seeded(917 + kind)
  c.scale(1.5, 1.5)
  function scrape(x, y, w, h) {
    const g = c.createLinearGradient(x, y, x, y + h)
    g.addColorStop(0, '#7b0606')
    g.addColorStop(1, '#41030370')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(x - w * 0.5, y)
    c.lineTo(x + w * 0.5, y)
    c.lineTo(x + 2, y + h)
    c.lineTo(x - 0.8, y + h)
    c.fill()
  }
  function stroke(points, width = 6) {
    for (let i = 0; i < 6; i++) {
      c.lineWidth = width * (0.15 + 0.72 * r())
      c.strokeStyle = i === 1 ? '#9f1710' : '#630305b8'
      c.beginPath()
      let first = true
      for (const [x, y] of points) {
        const dx = (r() - 0.5) * width,
          dy = (r() - 0.5) * width
        if (first) c.moveTo(x + dx, y + dy)
        else c.lineTo(x + dx, y + dy)
        if (i === 0 && kind !== 2 && r() < 0.63) scrape(x, y, 1 + 4 * r(), r() * 123)
        first = false
      }
      c.stroke()
    }
  }
  const loop = (rad, count, step = 1, phase = 0) =>
    stroke(
      Array.from({ length: count + 1 }, (_, i) => {
        const a = ((i * 2 * Math.PI) / count) * step + phase
        return [256 + rad * Math.sin(a), 256 - rad * Math.cos(a)]
      }),
    )
  if (kind === 1) {
    c.translate(32, 120)
    // Scratched letters, drawn with the same uneven brush as the sigils.
    const letters = {
      D: [
        [
          [0, 0],
          [0, 90],
          [38, 65],
          [41, 25],
          [0, 0],
        ],
      ],
      O: [
        [
          [21, 0],
          [1, 12],
          [0, 78],
          [19, 90],
          [40, 76],
          [41, 9],
          [21, 0],
        ],
      ],
      N: [
        [
          [0, 90],
          [0, 0],
          [41, 90],
          [41, 0],
        ],
      ],
      T: [
        [
          [0, 0],
          [47, 0],
        ],
        [
          [24, 0],
          [24, 90],
        ],
      ],
      L: [
        [
          [0, 0],
          [0, 90],
          [40, 90],
        ],
      ],
      K: [
        [
          [0, 0],
          [0, 90],
        ],
        [
          [41, 0],
          [0, 45],
          [42, 90],
        ],
      ],
      U: [
        [
          [0, 0],
          [0, 79],
          [22, 90],
          [40, 78],
          [40, 0],
        ],
      ],
      P: [
        [
          [0, 90],
          [0, 0],
          [38, 4],
          [41, 34],
          [0, 48],
        ],
      ],
      "'": [
        [
          [13, -15],
          [9, 12],
        ],
      ],
    }
    for (const [text, x, y] of [
      ["DON'T", 66, 0],
      ['LOOK UP', 0, 127],
    ]) {
      c.save()
      c.translate(x, y)
      for (const letter of text) {
        c.save()
        c.translate(0, 20 * r())
        c.rotate((r() - 0.5) * 0.23)
        for (const line of letters[letter] ?? []) stroke(line, 9)
        c.restore()
        c.translate(letter === "'" ? 34 : 65, 0)
      }
      c.restore()
    }
  } else {
    loop(211, 46)
    loop(195, 46)
    loop(186, 7, 3, 0.44)
    loop(72, 24)
    loop(31, 13)
    for (let i = 0; i < 7; i++) {
      c.save()
      c.translate(256, 256)
      c.rotate((i * 2 * Math.PI) / 7)
      stroke(
        [
          [-15, -232],
          [0, -208],
          [15, -232],
        ],
        4,
      )
      c.restore()
    }
  }
  for (let i = 0; i < 250; i++) {
    c.fillStyle = '#7b0905a6'
    c.beginPath()
    c.arc(r() * 512, r() * 512, r() ** 4 * 5, 0, 7)
    c.fill()
  }
  return texture(c)
}

function stains(group) {
  const sigil = markings(0),
    warning = markings(1),
    floor = markings(2)
  function decal(map, x, y, z, w, h, yaw, pitch = 0) {
    const geom = new T.PlaneGeometry(w, h)
    const mat = new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.5,
      emissive: 0x100000,
      emissiveMap: map,
    })
    const mesh = new T.Mesh(geom, mat)
    mesh.rotation.set(pitch, yaw, 0, 'YXZ')
    mesh.position.set(x, y, z)
    group.add(mesh)
  }
  for (const s of sides) {
    const angle = s > 0 ? Math.PI : 0
    for (const x of sides) {
      decal(sigil, 2.44 * x, 4.16, s * 6.662, 1.763, 2.52, angle)
      decal(warning, 2.437 * x, 3.47, s * 8.137, 1.879, 2.034, angle + Math.PI)
    }
    decal(sigil, 0, 3.55, s * 15.95, 4.73, 4.73, angle)
    decal(sigil, 11.97 * s, 3.66, 5.18 * s, 4.08, 4.08, -half * s)
    decal(warning, 11.97 * s, 3.66, -5.18 * s, 3.72, 3.45, -half * s)
  }
  decal(floor, 0, 0.019, 0, 4.92, 4.92, 0, -half)
}
