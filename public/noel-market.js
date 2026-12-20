import * as T from './three.js'
import { printAtlas } from './land-prints.js'
import { seeded } from './land-surface.js'

const half = Math.PI / 2,
  turn = Math.PI * 2,
  sides = [-1, 1]
const cocoa = 0x593527,
  cream = 0xffe5b2,
  brass = 0xeea732,
  cherry = 0xac2133,
  spruce = 0x155c4d
const glow = new T.Color(4.1, 2.39, 1)
const cup = new T.CylinderGeometry(1, 0.81, 1, 12)
const bowl = new T.SphereGeometry(1, 8, 4)
const loop = new T.TorusGeometry(1, 0.233, 4, 10)
const star = new T.OctahedronGeometry(1)

function dot(c, x, y, r, tint) {
  c.fillStyle = tint
  c.beginPath()
  c.arc(x, y, r, 0, turn)
  c.fill()
}

function header(c, title, tint) {
  c.fillStyle = tint
  c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#d39e4d'
  c.lineWidth = 5
  c.strokeRect(9, 16, 494, 224)
  c.fillStyle = '#ffe8ba'
  c.font = 'bold 149px Georgia,serif'
  c.textAlign = 'center'
  c.fillText(title, 256, 183, 411)
  for (const x of [32, 480]) {
    c.beginPath()
    for (const [u, v] of [
      [0, -54],
      [7, -6],
      [13, 0],
      [7, 6],
      [0, 54],
      [-7, 6],
      [-13, 0],
      [-7, -6],
    ])
      c.lineTo(x + u, 128 + v)
    c.fill()
  }
}

// Two hand-painted enamel signs. A steaming mug and a gingerbread figure
// distinguish the arrivals even when the carriage and tree are off screen.
function crest(c, bakery) {
  c.scale(2, 1)
  c.fillStyle = bakery ? '#6d1526' : '#12372f'
  c.fillRect(0, 0, 256, 256)
  dot(c, 128, 128, 119, '#cb853b')
  dot(c, 128, 128, 111, '#281c20')
  for (let i = 0; i < 36; i++)
    dot(
      c,
      128 + 104 * Math.sin((turn * i) / 36),
      128 + 104 * Math.cos((turn * i) / 36),
      2.7,
      '#f5c678',
    )
  if (bakery) {
    c.lineCap = 'round'
    for (const r of [55, 44]) {
      c.lineWidth = r
      c.strokeStyle = r === 55 ? '#ffe4b5' : '#b85822'
      c.beginPath()
      c.moveTo(128, 113)
      c.lineTo(128, 148)
      for (const s of sides) {
        c.moveTo(128, 122)
        c.lineTo(128 + s * 57, 105)
        c.moveTo(128, 146)
        c.lineTo(128 + s * 36, 184)
      }
      c.stroke()
      dot(c, 128, 79, r * 0.72, c.strokeStyle)
    }
    for (const x of [115, 141]) dot(c, x, 75, 4.33, '#271821')
    for (const y of [131, 150]) dot(c, 128, y, 5.29, '#ffeed2')
    c.strokeStyle = '#fff4cb'
    c.lineWidth = 4
    c.beginPath()
    c.arc(128, 83, 12, 0.28, 2.86)
    c.stroke()
    c.strokeStyle = '#d42435'
    c.lineWidth = 12
    c.beginPath()
    c.moveTo(103, 113)
    c.lineTo(148, 113)
    c.lineTo(154, 143)
    c.stroke()
  } else {
    c.lineWidth = 10
    c.strokeStyle = '#fff0cf'
    c.beginPath()
    c.arc(169, 137, 27, -2.25, 1.89)
    c.stroke()
    c.fillStyle = '#e83535'
    c.beginPath()
    c.moveTo(62, 113)
    c.lineTo(166, 113)
    c.bezierCurveTo(166, 225, 62, 225, 62, 113)
    c.fill()
    for (const x of [91, 114, 137]) {
      c.strokeStyle = '#ffe7ad'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(x, 103)
      c.bezierCurveTo(x + 23, 83, x - 22, 78, x, 53)
      c.stroke()
    }
    c.fillStyle = '#fff8dd'
    c.fillRect(58, 108, 112, 11)
    c.fillRect(74, 191, 101, 7)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(115, 151)
      c.rotate((i * turn) / 6)
      c.fillRect(-3, -21, 6, 42)
      c.restore()
    }
  }
}

function windowPane(c, bakery) {
  const r = seeded(bakery ? 153 : 38)
  const light = c.createRadialGradient(223, 131, 21, 252, 166, 319)
  light.addColorStop(0, '#fff0a1')
  light.addColorStop(0.67, '#ec9c41')
  light.addColorStop(1, '#ae4e24')
  c.fillStyle = light
  c.fillRect(0, 0, 512, 256)
  // Items behind the serving hatch are baked into the window. The cups
  // and cakes on the counter itself use solid geometry and cast shadows.
  for (const y of [96, 195]) {
    c.fillStyle = '#552720'
    c.fillRect(0, y, 512, 12)
    for (let x = 22; x < 512; x += 57) {
      if (bakery && r() < 0.54) {
        const h = 13 + 5 * r()
        c.fillStyle = r() < 0.64 ? '#a24217' : '#702916'
        c.beginPath()
        c.ellipse(x, y - h, 24, h, 0, 0, turn)
        c.fill()
        c.fillStyle = '#f6b86a'
        for (const s of [-1, 0, 1]) {
          c.beginPath()
          c.ellipse(x + s * 9 - 3, y - 1.53 * h, 2.4, 6, 0.55, 0, turn)
          c.fill()
        }
      } else if (bakery) {
        const h = 17 + 17 * r()
        c.fillStyle = r() < 0.5 ? '#732716' : '#a52e2b'
        c.fillRect(x - 18, y - h, 36, h)
        c.fillStyle = '#ffe7bf'
        c.fillRect(x - 18, y - h / 2, 36, 4)
        for (let i = -1; i <= 1; i++) dot(c, x + i * 12, y - h, 7.5, '#fff5de')
        dot(c, x, y - h - 9, 5.75, '#bd2f28')
      } else {
        const h = 27 + Math.floor(r() * 31)
        c.fillStyle = r() < 0.3 ? '#587265' : '#6d3324'
        c.fillRect(x - 16, y - h, 32, h)
        c.fillStyle = '#e5ba77'
        c.fillRect(x - 18, y - h - 6, 36, 8)
        c.fillRect(x - 12, y - h * 0.69, 24, h * 0.44)
      }
    }
  }
  for (let i = 0; i < 120; i++)
    dot(c, r() * 512, 226 + r() * 63 - 13 * Math.cos(i), 4 + r() * 9, '#fff5d392')
  for (let i = 0; i < 142; i++) dot(c, r() * 512, r() * 256, 0.7 + r() * 2.8, '#fff8d183')
}

function cakes({ add, box }, x, z, n) {
  box(x, 1.118, z, 0.494, 0.052, 0.243, brass, 'steel')
  for (const t of sides) {
    const a = x + t * 0.108
    const height = n % 2 ? 0.108 : 0.144
    add(cup, a, 1.127 + height * 0.5, z, 0.087, height, 0.087, cocoa)
    add(bowl, a, 1.119 + height, z, 0.099, 0.074, 0.099, cream)
    add(bowl, a, 1.197 + height, z, 0.034, 0.029, 0.034, cherry)
  }
}
function mugs({ add, box }, x, z, n) {
  add(cup, x, 1.21, z, 0.112, 0.239, 0.112, n % 2 ? cherry : spruce)
  add(loop, x + 0.117, 1.224, z, 0.072, 0.074, 0.072, brass, 'steel')
  add(cup, x, 1.324, z, 0.122, 0.033, 0.122, cream)
  add(bowl, x, 1.351, z, 0.105, 0.049, 0.104, cocoa)
  box(x, 1.213, z + 0.103, 0.084, 0.023, 0.024, cream)
  box(x, 1.213, z + 0.103, 0.023, 0.084, 0.023, cream)
  for (const t of sides)
    box(x - 0.02 * t, 1.389, z + 0.032, 0.054, 0.047, 0.052, cream, 'grain', 0, 0.14, t * 0.16)
}

function pastryCase(k, display, s, bakery, z) {
  const { add, box } = k
  const color = bakery ? cherry : spruce
  const stock = bakery ? cakes : mugs
  for (const t of [-1, 0, 1]) {
    display(bakery ? 'loaves' : 'jars', t * 2.294, 1.69, z + 0.033, 2.29, 1.091)
    for (const a of sides) {
      const x = t * 2.294 + a * 1.146
      if (a > 0 || t === -1) box(x, 1.69, z + 0.062, 0.073, 1.182, 0.087, cocoa, 'oak')
    }
    const x = t * 2.294
    box(x, 0.54, z + 0.04, 2.138, 0.776, 0.064, color, 'oak')
    box(x, 0.541, z + 0.074, 2.041, 0.672, 0.024, brass, 'steel')
    box(x, 0.541, z + 0.091, 1.995, 0.61, 0.025, color, 'oak')
    for (let j = -1; j <= 1; j++) {
      const angle = t % 2 ? 0.24 : -0.24
      add(
        star,
        x + j * 0.321,
        0.541,
        z + 0.115,
        0.117,
        j === 0 ? 0.25 : 0.119,
        0.046,
        cream,
        'steel',
        0,
        0,
        angle * j,
      )
      stock(k, x + j * 0.611, z + 0.177, j + t)
    }
  }
  box(0, 1.029, z + 0.098, 7.45, 0.13, 0.369, cream, 'oak')
  box(0, 1.697, z + 0.074, 6.935, 0.056, 0.11, cocoa, 'oak')
  box(0, 1.184, z + 0.072, 6.935, 0.069, 0.111, cocoa, 'oak')
  box(0, 2.453, z + 0.131, 3.772, 0.612, 0.082, cocoa, 'oak')
  display(bakery ? 'bakery' : 'chocolate', 0, 2.457, z + 0.179, 3.689, 0.55)
  const x = s * 2.649
  // Hang proud of the snow-laden eaves so the crown of each sign stays
  // clear of the roof, including from the elevated train windows.
  box(x, 2.612, z + 0.266, 1.301, 1.322, 0.218, brass, 'steel')
  box(x, 3.284, z + 0.284, 1.346, 0.057, 0.247, 0xe9f5ff)
  display(bakery ? 'cookie' : 'mug', x, 2.612, z + 0.383, 1.239, 1.251)
  return x
}

function wrappingShop(k, display, light) {
  const { add, box, local } = k
  local(-4.9, 0, 0, 0, () => {
    // A lit, snow-covered cornice distinguishes the two actual doorways.
    box(0, 3.31, 0, 3.874, 0.107, 3.48, 0xe9f5ff)
    for (const s of sides) {
      local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        box(0, 3.152, 1.663, 3.791, 0.142, 0.125, brass, 'steel')
        for (let i = -4; i <= 4; i++) light(i * 0.406, 3.025, 1.685, glow, 0.051)
        box(0, 2.711, 1.599, 2.304, 0.649, 0.084, cocoa, 'oak')
        display('atelier', 0, 2.711, 1.65, 2.193, 0.573)
        for (const t of sides) {
          box(t * 1.658, 1.524, 1.604, 0.113, 3.047, 0.12, brass, 'steel')
          box(t * 1.658, 1.524, 1.644, 0.135, 1.591, 0.114, cherry)
          for (let i = 0; i < 5; i++)
            box(
              t * 1.658,
              0.884 + i * 0.312,
              1.684,
              0.142,
              0.102,
              0.068,
              cream,
              'grain',
              0,
              0,
              t * 0.39,
            )
        }
        box(0, 2.944, 1.201, 2.554, 0.159, 0.159, cocoa, 'oak')
        box(0, 2.849, 1.201, 2.413, 0.05, 0.106, glow, 'far')
      })
      local(s * 1.79, 0, 0, s * half, () => {
        box(0, 2.765, 0.017, 2.592, 0.608, 0.103, cocoa, 'oak')
        display('gifts', 0, 2.765, 0.075, 2.48, 0.533)
        for (let i = -4; i <= 4; i++) light(i * 0.345, 3.147, 0.108, glow, 0.046)
      })
    }
    // The top stays at the collision height, with rolls of paper and
    // envelopes stowed against the two outer ends of the counter.
    box(1.274, 1.034, 0, 0.626, 0.073, 2.316, cream, 'oak')
    for (const t of sides) {
      box(1.205, 1.098, 0.788 * t, 0.311, 0.048, 0.446, cocoa, 'oak')
      for (let i = 0; i < 4; i++)
        box(1.227, 1.13 + i * 0.019, t * 0.806, 0.305, 0.017, 0.389, cream, 'grain', t * 0.062 * i)
      for (let i = 0; i < 3; i++) {
        const x = 1.033 + 0.153 * i
        add(cup, x, 1.286, t * 1.045, 0.069, 0.434, 0.069, [spruce, cherry, brass][i])
        add(cup, x, 1.46, t * 1.045, 0.074, 0.051, 0.074, cream)
      }
    }
    for (const [i, target] of [spruce, cherry, brass, 0x557693].entries()) {
      const z = i * 0.454 - 0.668,
        h = i % 2 ? 0.531 : 0.737
      box(-1.484, h * 0.5, z, 0.182, h, 0.393, target)
      box(-1.481, h * 0.65, z, 0.189, 0.059, 0.396, cream)
      box(-1.478, h * 0.5, z, 0.196, h + 0.002, 0.071, brass)
    }
    box(-1.505, 0.877, 0, 0.197, 0.081, 2.56, cocoa, 'oak')
  })
}

export function marketDetails(k, light) {
  const { display, finish } = printAtlas(k, {
    loaves: (c) => windowPane(c, true),
    jars: (c) => windowPane(c, false),
    cookie: (c) => crest(c, true),
    mug: (c) => crest(c, false),
    bakery: (c) => header(c, 'PÂTISSERIE', '#6d1526'),
    chocolate: (c) => header(c, 'CHOCOLAT', '#12372f'),
    gifts: (c) => header(c, 'CADEAUX', '#6d1526'),
    atelier: (c) => header(c, 'ATELIER', '#12372f'),
  })
  wrappingShop(k, display, light)
  return { finish, casework: (s, title, z) => pastryCase(k, display, s, title === 'PÂTISSERIE', z) }
}
