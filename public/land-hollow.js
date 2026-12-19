import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2,
  sides = [-1, 1]
const oak = 0x563529,
  wine = 0x932f39,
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
// Tarnished silk, ripped back to the plaster at the damp seams.
function damask() {
  const c = canvas(512),
    r = seeded(937)
  c.fillStyle = '#66827b'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 6; j++) {
      c.save()
      c.translate(32 + i * 64, j * 102.4 + (i % 2) * 51.2)
      c.fillStyle = '#455951'
      for (let k = 0; k < 8; k++) {
        c.rotate(Math.PI / 4)
        c.beginPath()
        c.ellipse(0, 19, 5, 14, 0, 0, 7)
        c.fill()
      }
      c.restore()
    }
  for (let i = 0; i < 14; i++) {
    const x = r() * 512,
      y = r() * 512
    c.beginPath()
    for (let j = 0; j < 50; j++) {
      const a = j * 0.126,
        d = (r() * 0.75 + 0.45) * (1 + 0.48 * Math.sin(5 * a))
      c.lineTo(x + 14 * Math.cos(a) * d, y + 49 * Math.sin(a) * d)
    }
    c.lineWidth = 2
    c.strokeStyle = '#2e2d25'
    c.stroke()
    c.fillStyle = '#a59070'
    c.fill()
    for (let j = 0; j < 20; j++) {
      c.fillStyle = '#372d2318'
      c.fillRect(x + r() * 22 - 11, y, r() * 5, r() * 148)
    }
  }
  wash(c, 32000)
  return texture(c)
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
      uv.push(u * (map === pattern ? w / 3 : 1), v * (map === pattern ? h / 3 : 1))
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

function stairs({ box, add }, deck) {
  const { inner, outer, top, flat, end } = deck
  const width = outer - inner,
    span = end - flat
  for (const s of sides) {
    const x = s * (inner + width / 2)
    box(x, top / 2, 0, width, top, flat * 2, oak, 'oak')
    box(x, top + 0.005, 0, width * 0.69, 0.01, flat * 2, wine)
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
      box(
        x,
        top / 2 + 0.005,
        (t * (flat + end)) / 2,
        width * 0.69,
        0.01,
        Math.hypot(span, top),
        wine,
        'grain',
        0,
        angle,
      )
      for (let i = 0; i < 13; i++) {
        const u = (i + 0.5) / 13
        box(x, u * top + 0.014, t * (end - u * span), width, 0.018, 0.052, brass, 'steel', 0, angle)
      }
    }
  }
}

function volumes({ box, rand }, b) {
  const { x, z, w, d, h } = b
  box(x, h / 2, z, w, h, d, black, 'oak')
  const wide = w > d,
    n = Math.floor(h / 0.48),
    span = (wide ? w : d) - 0.14
  for (let i = 0; i <= n; i++)
    box(x, 0.07 + ((h - 0.14) * i) / n, z, w + 0.06, 0.092, d + 0.06, oak, 'oak')
  const colors = [0x903a32, 0x36504d, 0x966733, 0x332a36, 0x674938, 0xb59268]
  for (let i = 0; i < n; i++) {
    let u = -span / 2
    while (u < span / 2 - 0.15) {
      const size = 0.105 + rand() * 0.115,
        high = 0.24 + rand() * 0.105
      const v = u + size / 2,
        y = 0.115 + ((h - 0.14) * i) / n
      box(
        wide ? x + v : x,
        y + high / 2,
        wide ? z : z + v,
        wide ? size - 0.008 : w + 0.034,
        high,
        wide ? d + 0.034 : size - 0.008,
        colors[Math.floor(rand() * colors.length)],
      )
      if (rand() > 0.6)
        box(
          wide ? x + v : x,
          y + high - 0.083,
          wide ? z : z + v,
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
  p.panel(p.portrait, 0, 4.1, side * 6.635, 2.52, 2.95, angle)
  local(0, 0, side * 6.7, angle, () => {
    // Light catches two tiny vitreous beads behind the painted sockets.
    // Their depth creates real parallax as the viewer moves across the room.
    box(0, 4.302, 0.015, 0.96, 0.41, 0.01, 0x010104)
    for (const s of sides) {
      add(
        gem,
        (s * 44 * 2.52) / 512,
        4.302,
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
        box(s * (1.26 + m), 4.1, 0.08, 0.125, 3.12 + 2 * m, 0.095, color, 'oak')
        box(0, 4.1 + s * (1.475 + m), 0.08, 2.52 + 2 * m, 0.125, 0.095, color, 'oak')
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
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      box(
        0.93 * Math.sin(a),
        3.06 + 0.93 * Math.cos(a),
        0.14,
        0.062,
        0.183,
        0.021,
        oak,
        'oak',
        0,
        0,
        -a,
      )
    }
    // A star fracture runs from the edge of the dial past the hands.
    const split = (a, b) => pipe([a[0] * s, a[1], 0.137], [b[0] * s, b[1], 0.137], 0.009, black)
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
    pipe([0, 3.06, 0.161], [s * 0.58, 3.56, 0.161], 0.036, black)
    pipe([0, 3.06, 0.17], [-s * 0.47, 3.18, 0.17], 0.044, black)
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
    p = art(scene)
  box(0, -0.09, 0, 24, 0.18, 32, 0x865742, 'oak')
  box(0, 7.28, 0, 24, 0.16, 32, 0x74635a, 'cast')
  for (let z = -14; z < 16; z += 4) box(0, 7, z, 24, 0.4, 0.26, oak, 'oak')
  for (let x = -10; x < 12; x += 4) box(x, 6.87, 0, 0.24, 0.35, 32, oak, 'oak')
  box(0, 0.004, 0, 4.5, 0.008, 13.4, wine)
  for (const s of sides) {
    for (const x of [2, 2.13]) box(s * x, 0.01, 0, 0.045, 0.004, 13.4, brass)
    box(0, 0.004, s * 11.95, 4.5, 0.008, 7.7, s > 0 ? wine : 0x285465)
    for (const z of [0, 10.6, -10.6]) windowBay(k, p, 12 * s, z, -s * half)
    mantle(k, p, s)
    vestibule(k, s)
    for (let i = 0; i < 31; i++)
      box(s * 1.82, 0.01, i * 0.419 - 6.28, 0.147, 0.005, 0.147, brass, 'grain', Math.PI / 4)
    for (const x of [2, 2.13]) box(s * x, 0.01, 11.95, 0.045, 0.004, 7.7, brass)
    for (const x of [2, 2.13]) box(s * x, 0.01, -11.95, 0.045, 0.004, 7.7, brass)
  }
  spill(scene)
  fixture(k)
  stairs(k, map.deck)
  for (const b of map.boxes) {
    const { x, z, w, d, h, material: m } = b
    if (m === 'ceiling') continue
    if (m === 'books') {
      volumes(k, b)
      continue
    }
    if (m === 'pale') {
      timberCrate(k, x, 0, z, w, h, d)
      continue
    }
    box(x, b.y + h / 2, z, w, h, d, m === 'column' || m === 'lintel' ? oak : 0x846e60, 'oak')
    if (m === 'column') {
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
        box(0, 6.65, 0.08, span, 0.24, 0.18, oak, 'oak')
      })
    }
  }
  p.finish()
}
