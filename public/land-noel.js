import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'
import { pineTree } from './ridge-pines.js'
import { marketDetails } from './noel-market.js'

const half = Math.PI / 2,
  sides = [-1, 1],
  snow = 0xe7f5ff,
  oak = 0x733b27,
  wood = 0x462421,
  cream = 0xffe2b6,
  red = 0xc72b36,
  green = 0x136354,
  gold = 0xfdb546
const fire = new T.Color(9, 3.3, 0.63),
  warm = new T.Color(4, 1.45, 0.39),
  ice = new T.Color(2, 5, 8)
const ball = new T.SphereGeometry(1, 10, 7)
const bulb = new T.IcosahedronGeometry(1)
const icicle = new T.ConeGeometry(1, 1, 6)
const ring = new T.TorusGeometry(1, 0.2, 6, 20)

// A single continuous snowfield. Scuffed lanes and old boot impressions cut
// through fresh powder. Bake lamplight and contact shadows beneath the stalls.
function powder(scene, map) {
  const c = canvas(1280, 1680),
    r = seeded(38)
  c.fillStyle = '#dae9fc'
  c.fillRect(0, 0, 1280, 1680)
  c.scale(40, 40)
  c.translate(16, 21)
  for (let i = 0; i < 1800; i++) {
    c.fillStyle = i % 3 ? '#869fc413' : '#ffffff55'
    c.beginPath()
    c.ellipse(r() * 32 - 16, r() * 42 - 21, r() * 0.78, r() * 0.19, r() * 6.28, 0, Math.PI * 2)
    c.fill()
  }
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 90; j++) {
      const z = j * 0.44 - 20
      c.save()
      c.translate(i * 4.5 + Math.cos(z * 0.36 + i) * 0.8 + (j % 2 ? 0.11 : -0.11), z)
      c.rotate(-0.28 * Math.sin(z * 0.36 + i) + r() * 0.14)
      c.fillStyle = '#6e86aa51'
      for (let n = 0; n < 5; n++) c.fillRect(-0.056, 0.047 * n, 0.112, 0.034)
      c.restore()
    }
  for (const b of map.boxes) {
    const { x, z, w, d, material } = b
    if (material === 'crown') continue
    if (material !== 'pale') {
      const gl = c.createRadialGradient(x, z, 0, x, z, 5.3)
      gl.addColorStop(0, '#ffbb6cce')
      gl.addColorStop(1, '#ffc78300')
      c.fillStyle = gl
      c.fillRect(x - 5.3, z - 5.3, 10.6, 10.6)
    }
    for (let i = 1; i <= 15; i++) {
      const pad = i * i * 0.005
      c.fillStyle = '#2a365214'
      c.fillRect(x - w / 2 - pad, z - d / 2 - pad, w + pad * 2, d + pad * 2)
    }
  }
  // The open wrapping pavilion has two entrances. Follow its counter
  // and back wall with the shadow instead of baking a solid footprint.
  const shop = c.createRadialGradient(-4.9, 0, 0.6, -4.9, 0, 3.2)
  shop.addColorStop(0, '#ffe0a6aa')
  shop.addColorStop(1, '#ffa84e00')
  c.fillStyle = shop
  c.fillRect(-8.1, -3.2, 6.4, 6.4)
  c.fillStyle = '#2a36523c'
  c.fillRect(-6.71, -1.61, 0.57, 3.22)
  c.fillRect(-4.15, -1.61, 1.09, 3.22)
  const image = c.getImageData(0, 0, 1280, 1680)
  for (let i = 0; i < image.data.length; i += 4) {
    const v = (r() - 0.52) * 32
    for (let n = 0; n < 3; n++) image.data[i + n] += v
  }
  c.putImageData(image, 0, 0)
  const surface = texture(c)
  const floor = new T.Mesh(
    new T.PlaneGeometry(32, 42),
    new T.MeshStandardMaterial({ map: surface, roughness: 0.93 }),
  )
  floor.rotation.x = -half
  floor.receiveShadow = true
  floor.name = 'landscape • powder'
  scene.add(floor)
}

function lanterns(k, scene) {
  const positions = [],
    colors = []
  const v = new T.Vector3()
  function light(x, y, z, tint = fire, r = 0.059) {
    k.add(bulb, x, y, z, r, r * 1.18, r, tint, 'far')
    v.set(x, y, z).applyMatrix4(k.currentTransform())
    positions.push(v.x, v.y, v.z)
    colors.push(tint.r, tint.g, tint.b)
  }
  function finish() {
    const c = canvas(64),
      g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [n, a] of [
      [0, 1],
      [0.13, 0.6],
      [0.24, 0.15],
      [0.48, 0.038],
      [1, 0],
    ])
      g.addColorStop(n, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
    const b = new T.BufferGeometry()
    b.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    b.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const lights = new T.Points(
      b,
      new T.PointsMaterial({
        map: texture(c),
        size: 1.18,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(lights)
  }
  return { light, finish }
}

function present({ box, add }, x, y, z, w, h, d, color, ribbon = gold) {
  box(x, y + h / 2, z, w, h, d, color)
  box(x, y + h * 0.91, z, w + 0.026, h * 0.18, d + 0.026, color)
  box(x, y + h * 0.51, z, w * 0.135, h * 1.023, d + 0.04, ribbon)
  box(x, y + h * 0.51, z, w + 0.04, h * 1.028, d * 0.135, ribbon)
  for (const s of sides)
    add(
      ring,
      x + s * w * 0.096,
      y + h + 0.065,
      z,
      w * 0.115,
      0.075,
      0.13,
      ribbon,
      'far',
      0,
      0,
      s * 0.38,
    )
}

function fir(k, b, light) {
  const { box, add, rand, pipe, local } = k
  const { x, z } = b
  pineTree(k, x, z, 0, 10)
  pineTree(k, x, z, -0.42, 10.23)
  // Fill the core behind lacy needles so a clear sightline cannot go
  // through the center of the tree near eye level.
  for (const [lo, hi, base, tip] of [
    [2, 4.8, 1.35, 1.02],
    [4.8, 7.15, 1.02, 0.61],
    [7.15, 9.95, 0.61, 0.1],
  ]) {
    const core = new T.CylinderGeometry(tip * 0.76, base * 0.76, 1, 12)
    add(core, x, (hi + lo) / 2, z, 1, hi - lo, 1, 0x1f372b, 'oak')
  }
  local(x, 0, z, 0, () => {
    box(0, 1.15, 0, 1.72, 2.3, 1.72, green, 'oak')

    for (let j = 0; j < 4; j++)
      local(0, 0, 0, j * half, () => {
        for (let i = 0; i < 3; i++) {
          const h = 1.04 + rand() * 0.46
          present(k, -1.14 + i * 0.76, 0, 1.18, 0.74, h, 0.74, [red, green, 0x225c8f][(i + j) % 3])
          if (i === 1) present(k, -0.38, h + 0.025, 1.18, 0.72, 0.83, 0.71, 0x245784, red)
          else
            present(k, -1.14 + i * 0.76, h + 0.03, 1.16, 0.62, 0.66, 0.68, i ? red : green, cream)
        }
      })
    // A spiral of white and amber lights winding between ruby baubles.
    let previous
    for (let i = 0; i < 248; i++) {
      const t = i / 248,
        a = i * 0.267,
        r = (1 - t) ** 0.72 * 2.17 + 0.08
      const x = Math.sin(a) * r,
        y = 2.25 + 7.41 * t,
        z = Math.cos(a) * r
      if (previous) pipe(previous, [x, y, z], 0.016, gold, 'far')
      previous = [x, y, z]
      light(x, y, z, i % 6 ? fire : ice, 0.062)
      if (i % 3 === 0) {
        const size = 0.114 + rand() * 0.082
        pipe([x, y, z], [x, y - 0.24, z], 0.012, gold, 'far')
        add(ball, x, y - 0.31, z, size, size, size, i % 2 ? 0xff2234 : gold, 'far')
        add(bulb, x * 0.99, y - 0.31 + size, z * 0.99, 0.044, 0.056, 0.044, gold, 'far')
      }
    }
    // A three-dimensional, faceted star on the leader.
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++) {
        const a = (2 * Math.PI * i) / 5
        add(
          icicle,
          0.28 * Math.sin(a) * (1 - j),
          9.99 + 0.28 * Math.cos(a),
          0.28 * Math.sin(a) * j,
          0.197,
          0.7,
          0.11,
          fire,
          'far',
          -half * j,
          0,
          -a,
        )
      }
    light(0, 10, 0, fire, 0.24)
  })
}

function fringe(k, light, w, y, z, spacing = 0.43, crest) {
  for (let x = -w / 2 + 0.15; x < w / 2; x += spacing) {
    const height = 0.09 + k.rand() ** 3 * 0.47
    if (crest != null && Math.abs(x + 0.1 - crest) < 0.764) continue
    const h = crest != null && Math.abs(x) < 1.9 ? 0.102 : height
    k.add(icicle, x, y - h / 2, z, 0.045, h, 0.055, 0xc5e3fd, 'far', 0, 0, Math.PI)
    light(x + 0.1, y - 0.095, z + 0.04, fire, 0.048)
  }
}

function stall(k, w, d, h, paint, title, light, casework) {
  const { box, local, label, add } = k
  const top = h - 0.65
  box(0, top / 2, 0, w, top, d, oak, 'oak')
  for (const s of sides) {
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const z = d / 2
      box(0, 1.68, z, w - 0.33, 1.27, 0.04, wood, 'oak')
      if (w <= 5) {
        box(0, 1.69, z + 0.03, w - 0.52, 1.09, 0.038, warm, 'far')
        for (let i = 0; i < 5; i++) {
          const x = ((i - 2) * (w - 0.36)) / 5
          box(x, 1.69, z + 0.06, 0.055, 1.17, 0.08, wood, 'oak')
          add(ball, x - 0.13, 1.21, z + 0.14, 0.137, 0.18, 0.104, i % 2 ? green : red, 'far')
          box(x - 0.13, 1.41, z + 0.14, 0.076, 0.1, 0.077, gold, 'far')
        }
        box(0, 1.72, z + 0.06, w - 0.45, 0.082, 0.08, wood)
        box(0, 1.032, z + 0.073, w, 0.11, 0.31, cream, 'oak')
      }
      for (const a of sides) {
        box(a * (w / 2 - 0.092), top / 2, z, 0.18, top, 0.18, paint, 'oak')
        box((a * w) / 2, top * 0.43, 0, 0.04, 0.125, d, gold)
      }
      for (let i = 0; i < 5; i++) box(0, i * 0.16 + 0.14, z + 0.009, w - 0.26, 0.019, 0.024, wood)
      box(0, top - 0.31, z + 0.08, w - 0.16, 0.55, 0.115, paint, 'oak')
      let crest
      if (w > 5) crest = casework(s, title, z)
      else label(0, top - 0.31, z + 0.144, Math.min(2.64, w - 0.59), 0.37, title, cream)
      fringe(k, light, w, top + 0.012, z + 0.236, 0.43, crest)
    })
    const pitch = Math.atan2(0.51, d / 2)
    for (const cap of [0, 1])
      box(
        0,
        top + 0.243 + cap * 0.15,
        s * (d / 4 + 0.09),
        w + 0.39,
        0.16,
        Math.hypot(d / 2 + 0.31, 0.51),
        cap ? snow : wood,
        'grain',
        0,
        s * pitch,
      )
  }
}

function chalets(k, span, light) {
  const { box, local, rand, add } = k
  const n = Math.round(span / 7),
    w = span / n
  for (let i = 0; i < n; i++)
    local((i + 0.5) * w - span / 2, 0, 0, 0, () => {
      const paint = [green, 0x912536, 0x26475b, 0x9a5029][i % 4]
      const h = 7.55 + rand() * 0.92
      box(0, 7.96, -0.3, w, 0.08, 0.6, oak, 'oak')
      box(0, h / 2, -2, w, h, 4, i % 2 ? 0xf1d7ae : 0xc9ad8b, 'cast')
      box(0, 1.6, 0.013, w, 3.2, 0.064, oak, 'oak')
      box(0, 0.28, 0.07, w, 0.56, 0.074, 0x676470, 'cast')
      box(0, 1.24, 0.069, 1.35, 2.48, 0.13, paint, 'oak')
      box(0, 1.88, 0.14, 0.67, 0.62, 0.06, warm, 'far')
      for (const s of sides) {
        box(0.8 * s, 1.4, 0.134, 0.18, 2.8, 0.18, wood, 'oak')
        box(s * (w / 2 - 0.09), h / 2, 0.045, 0.18, h, 0.18, wood, 'oak')
        box(s * 1.78, 5.8, 0.08, 0.15, 3.58, 0.12, wood, 'oak')
        for (let j = 0; j < 3; j++) {
          const x = s * w * 0.332,
            y = 1.74 + 2.36 * j
          box(x, y, 0.117, 1.46, 1.68, 0.14, wood, 'oak')
          box(x, y, 0.194, 1.28, 1.48, 0.036, rand() < 0.87 ? warm : 0x274052, 'far')
          for (const a of sides) {
            box(x + 0.92 * a, y, 0.148, 0.45, 1.66, 0.12, paint, 'oak')
            box(x + a * 0.281, y, 0.239, 0.05, 1.5, 0.052, wood, 'oak')
          }
          box(x, y + 0.1, 0.22, 1.42, 0.071, 0.08, wood, 'oak')
          box(x, y - 0.86, 0.27, 1.74, 0.16, 0.32, snow)
        }
      }
      for (const y of [3.06, 5.25, h - 0.14]) box(0, y, 0.16, w, 0.2, 0.36, wood, 'oak')
      box(0, 4.26, 0.092, 1.53, 1.8, 0.09, paint, 'oak')
      box(0, 4.33, 0.153, 1.24, 1.48, 0.07, warm, 'far')
      for (let j = -5; j <= 5; j++) box(j * 0.26, 3.65, 0.64, 0.085, 1.15, 0.082, oak, 'oak')
      box(0, 3.14, 0.44, 3.13, 0.18, 0.84, wood, 'oak')
      box(0, 4.21, 0.64, 3, 0.13, 0.18, snow)
      add(ring, 0, 4.11, 0.81, 0.51, 0.51, 0.51, green, 'grain')
      for (let j = 0; j < 11; j++)
        light(0.5 * Math.cos(j * 0.571), 4.11 + 0.5 * Math.sin(j * 0.571), 0.93, fire, 0.038)
      // Timbered gable and overlapping snowy eaves.
      for (let j = 0; j < 12; j++) box(0, h + j * 0.172, -2, w * (1 - j / 12), 0.183, 4, oak, 'oak')
      for (const s of sides) {
        const slope = Math.atan2(2.12, w / 2)
        for (const cap of [0, 1])
          box(
            (s * w) / 4,
            h + 1.04 + cap * 0.22,
            -1.69,
            Math.hypot(2.12, w / 2) + 0.73,
            0.23,
            5.43,
            cap ? snow : wood,
            'grain',
            0,
            0,
            -s * slope,
          )
      }
      box(w * 0.3, h + 1.4, -2, 0.77, 2.87, 0.79, 0x883c33, 'cast')
      box(w * 0.3, h + 2.9, -2, 0.91, 0.19, 0.91, snow)
      fringe(k, light, w, h - 0.12, 0.32, 0.38)
    })
}

// A clockwork locomotive facing the north end of the square. The wheels,
// cylinder jackets, rod and enamel faces stay close to the boiler hitbox.
function engine(k, light) {
  const { box, local, add, label, pipe } = k
  const enamel = 0x1c3f42
  const wheel = new T.CylinderGeometry(1, 1, 1, 18)
  local(-8.24, 4.66, -4.93, 0, () => {
    add(wheel, 0, 0.69, -0.482, 0.635, 2.153, 0.635, enamel, 'steel', 0, half)
    for (const z of [-1.55, -0.87, -0.19, 0.49])
      add(wheel, 0, 0.69, z, 0.667, 0.065, 0.667, gold, 'steel', 0, half)
    box(0, 2.277, 1.08, 1.46, 0.116, 1.12, green, 'steel')
    box(0, 2.356, 1.08, 1.5, 0.093, 1.15, snow)
    box(0, 0.64, -1.608, 1.22, 0.94, 0.076, red, 'steel')
    add(wheel, 0, 0.72, -1.664, 0.482, 0.077, 0.482, enamel, 'steel', 0, half)
    add(ring, 0, 0.72, -1.699, 0.417, 0.417, 0.171, gold, 'steel')
    light(0, 0.76, -1.722, fire, 0.13)
    for (const i of [1.28, 1.58, 2.25, 2.35])
      box(0, i, -1.02, 0.677, 0.09, 0.677, i === 1.58 ? red : gold, 'steel')
    box(0, 2.38, -1.02, 0.551, 0.084, 0.551, wood)
    for (const side of sides) {
      local(side * 0.648, 0, 0, side * half, () => {
        box(-1.08 * side, 1.8, 0.018, 0.764, 0.782, 0.055, gold, 'steel')
        box(-1.08 * side, 1.81, 0.047, 0.665, 0.636, 0.044, warm, 'far')
        box(-1.08 * side, 1.81, 0.071, 0.044, 0.722, 0.041, enamel)
        box(0, 0.47, 0.025, 3.17, 0.19, 0.084, red, 'steel')
        box(0, 0.576, 0.055, 3.17, 0.047, 0.079, gold, 'steel')
        for (const z of [-1, 0, 1]) {
          add(wheel, z, 0.364, 0.057, 0.34, 0.092, 0.34, wood, 'steel', 0, half)
          add(ring, z, 0.364, 0.11, 0.273, 0.273, 0.135, gold, 'steel')
          add(wheel, z, 0.364, 0.118, 0.214, 0.031, 0.214, red, 'steel', 0, half)
          add(wheel, z, 0.364, 0.14, 0.073, 0.051, 0.073, cream, 'steel', 0, half)
        }
        pipe([-1, 0.281, 0.157], [1, 0.281, 0.157], 0.037, gold, 'steel')
        box(-1.08 * side, 1.026, 0.045, 0.81, 0.435, 0.092, enamel, 'steel')
        label(-1.08 * side, 1.046, 0.094, 0.51, 0.316, '24', cream)
        if (side < 0) {
          // A rider cresting the ladder faces this boiler. Point right,
          // along the open running board and into the carriage.
          box(-0.621, 0.949, 0.047, 1.432, 0.48, 0.079, gold, 'steel')
          box(-0.621, 0.949, 0.093, 1.398, 0.438, 0.039, enamel, 'steel')
          for (const x of [-0.989, -0.637, -0.285])
            for (const s of sides)
              box(x, 0.949 + 0.076 * s, 0.133, 0.079, 0.249, 0.04, cream, 'grain', 0, 0, 0.792 * s)
        }
      })
    }
  })
}

function carriage(k, light) {
  const { box, add, local, label, pipe } = k
  box(-9.08, 7.426, 0.2, 3.46, 0.129, 6.72, snow)
  box(-9.08, 4.676, 0.2, 1.69, 0.029, 6.52, red, 'cast')
  for (const s of sides) {
    box(-9.08 + s * 0.737, 4.696, 0.2, 0.043, 0.018, 6.49, gold)
    const face = -9.08 + s * 1.7
    for (const side of sides) {
      // Both the aisle and the street have their own finished side.
      local(face - s * (side < 0 ? 0.24 : 0), 0, 0, s * side * half, () => {
        const dir = -s * side
        box(dir * 0.2, 6.948, 0.026, 6.65, 0.129, 0.094, green, 'steel')
        box(dir * 0.2, 7.065, 0.027, 6.68, 0.048, 0.097, gold, 'steel')
        for (const [a, b] of [
          [-2.75, -0.96],
          [-0.6, 1.18],
          [1.54, s > 0 ? 3.25 : 3.12],
        ]) {
          const door = s > 0 && a > 1
          const x = dir * (a + b) * 0.5,
            w = b - a
          const bottom = door ? 4.66 : 5.45,
            top = door ? 6.92 : 6.77
          for (const t of sides) {
            box(
              x + (t * (w + 0.081)) / 2,
              (bottom + top) / 2,
              0.037,
              0.084,
              top - bottom + 0.091,
              0.098,
              green,
              'oak',
            )
            box(
              x + (t * (w + 0.031)) / 2,
              (bottom + top) / 2,
              0.086,
              0.026,
              top - bottom + 0.011,
              0.036,
              gold,
              'steel',
            )
          }
          if (door) continue
          box(x, top + 0.031, 0.046, w + 0.087, 0.059, 0.087, gold, 'steel')
          box(x, bottom - 0.054, 0.046, w + 0.14, 0.106, 0.166, green, 'oak')
          box(x, 5.035, 0.021, w - 0.082, 0.406, 0.049, wood, 'oak')
          box(x, 5.037, 0.05, w - 0.154, 0.33, 0.022, red, 'oak')
          const bay = a < -1 ? 'CABINE' : a > 1 ? 'COLIS' : 'EXPRESS'
          label(x, 5.047, 0.065, w * 0.721, 0.215, bay, cream)
        }
      })
    }
    for (let i = 0; i < 15; i++) {
      const z = i * 0.44 - 2.89
      add(
        icicle,
        face + s * 0.039,
        7.285,
        z,
        0.061,
        0.21 + 0.058 * (i % 4),
        0.061,
        snow,
        'grain',
        0,
        Math.PI,
      )
      light(face + s * 0.104, 7.11, z, i % 3 ? fire : ice, 0.043)
    }
    for (const x of [-9.95, -8.21]) {
      pipe([x, 4.681, s * 3.58], [x, 4.681, s * 7.54], 0.021, wood, 'steel')
    }
  }
  // Hung lanterns in the aisle. Fixtures sit above the collision clearance.
  for (const z of [-2, 0.2, 2.4]) {
    box(-9.08, 7.086, z, 2.92, 0.107, 0.161, wood, 'oak')
    box(-9.08, 6.997, z, 0.34, 0.072, 0.34, gold, 'steel')
    light(-9.08, 6.898, z, fire, 0.097)
  }
}

function parcelRailway(k, map, light) {
  const { box, add, label, local } = k
  engine(k, light)
  carriage(k, light)
  // The sign and chevrons can be picked out from the alley even without
  // distinguishing the red and green wrapping on the individual steps.
  local(-10.78, 2.29, 0.54, -half, () => {
    box(0, 0, 0.036, 2.32, 1.44, 0.083, wood, 'oak')
    box(0, 0, 0.087, 2.24, 1.35, 0.038, gold, 'steel')
    box(0, 0, 0.112, 2.14, 1.26, 0.023, red)
    label(0, 0.29, 0.133, 1.76, 0.42, 'NOËL  EXPRESS', cream)
    for (let i = -1; i <= 1; i++)
      for (const s of sides)
        box(i * 0.47 + s * 0.125, -0.27, 0.14, 0.313, 0.093, 0.03, cream, 'grain', 0, 0, -s * 0.7)
    for (const s of sides) light(s * 0.996, 0.48, 0.15, fire, 0.045)
  })
  for (const b of map.structures) {
    const { x, y, z, w, d, h } = b
    if (b.parcel) {
      const tint = b.parcel % 2 ? gold : cream
      box(x, h / 2, z, 0.127, h + 0.019, d + 0.034, tint)
      box(x, h / 2, z, w + 0.036, h + 0.015, 0.054, tint)
      if (b.parcel % 5 === 0) {
        box(x, h - 0.102, z, w + 0.061, 0.187, d + 0.005, red)
        for (const s of sides)
          box(
            x + s * 0.215,
            h - 0.101,
            z - 0.02,
            0.455,
            0.069,
            d + 0.029,
            cream,
            'grain',
            0,
            0,
            -s * 0.26,
          )
      }
    } else if (b.ribbon) {
      const tint = b.ribbon === 1 ? gold : cream
      box(x, y + h * 0.5, z, w * 0.143, h + 0.065, d + 0.091, tint)
      box(x, y + h * 0.5, z, w + 0.091, h + 0.065, d * 0.143, tint)
      for (const s of sides)
        add(
          ring,
          x + s * 0.146,
          y + h + 0.078,
          z,
          0.157,
          0.085,
          0.137,
          tint,
          'steel',
          0,
          0,
          s * 0.33,
        )
    }
  }
  for (const s of sides) {
    // Snow-capped enamel station signs span the two side entrances. A
    // striped pile at the far end carries each sign down to the ground.
    const cableZ = s * 6 - 0.555
    box(-7.46, 8.152, cableZ, 0.335, 0.067, 0.085, wood, 'oak')
    for (let i = 0; i < 7; i++) box(-7.415, 5.414 + i * 0.4, cableZ, 0.094, 0.186, 0.094, red)
    box(-4.5, 5.081, s * 10.72, 7.08, 0.112, 0.439, snow)
    for (const side of sides) {
      local(-4.5, 4.251, s * 10.72, side > 0 ? 0 : Math.PI, () => {
        box(0, 0, 0.157, 6.68, 1.24, 0.066, wood, 'oak')
        box(0, 0, 0.201, 6.59, 1.14, 0.056, red, 'oak')
        label(0, 0.04, 0.239, 4.86, 0.826, 'NOËL  EXPRESS', cream)
        for (const t of sides) {
          for (let j = 0; j < 3; j++)
            box(t * 2.828, 0, 0.262, 0.053, 0.664, 0.039, gold, 'steel', 0, 0, (j * Math.PI) / 3)
          light(t * 2.828, 0, 0.296)
        }
        for (let i = -8; i <= 8; i++) light(i * 0.383, -0.678, 0.23, i % 3 ? fire : ice, 0.059)
      })
    }
    box(-5.85, 2.927, s * 10.72, 4.31, 0.151, 0.36, gold, 'steel')
    box(-9.08, 6.966, s * 7.8, 3.51, 0.115, 0.347, snow)
    local(-9.08, 5.77, s * 7.68, s > 0 ? Math.PI : 0, () => {
      box(0, 0, 0.013, 3.2, 1.96, 0.07, wood, 'oak')
      box(0, 0, 0.059, 3.08, 1.85, 0.044, red, 'oak')
      label(0, 0.18, 0.087, 2.44, 0.644, 'NOËL  EXPRESS', cream)
      label(0, -0.458, 0.087, 0.67, 0.406, '24', gold)
      for (const t of sides) light(1.37 * t, 0.626, 0.139, fire, 0.098)
    })
  }
  box(-9.08, 4.332, 0, 2.38, 0.181, 14.56, wood, 'oak')
  for (const x of [-10.62, -7.54]) {
    box(x, 4.49, 0, 0.38, 0.104, 15.75, green, 'steel')
    for (let n = -12; n <= 12; n++)
      light(x + Math.sign(x + 9.08) * 0.201, 4.47, n * 0.61, n % 4 ? fire : ice, 0.055)
  }
}

export function noelScenery(k, map, scene) {
  const { box, local, pipe } = k
  const { light, finish } = lanterns(k, scene)
  powder(scene, map)
  const details = marketDetails(k, light)
  let index = 0
  for (const b of map.boxes) {
    const { x, z, w, d, h, material } = b
    if (material === 'chalet') {
      const turn = x ? -Math.sign(x) * half : z > 0 ? Math.PI : 0
      local(Math.sign(x) * 16, 0, Math.sign(z) * 21, turn, () => chalets(k, x ? 42 : 32, light))
    } else if (material === 'fir') fir(k, b, light)
    else if (material === 'kiosk') {
      const title = [
        'CHOCOLAT',
        'JOUETS',
        'BISCUITS',
        'CAFÉ',
        'PÂTISSERIE',
        'NOËL',
        'ÉPICES',
        'SAPINS',
      ][index++]
      local(x, 0, z, d > w ? half : 0, () =>
        stall(
          k,
          Math.max(w, d),
          Math.min(w, d),
          h,
          index % 2 && title !== 'PÂTISSERIE' ? green : red,
          title,
          light,
          details.casework,
        ),
      )
    } else if (material === 'pale')
      present(k, x, 0, z, w, h - 0.045, d, x > 0 ? red : green, x > 0 ? gold : cream)
    else if (material === 'logs') {
      box(x, h / 2, z, w, h - 0.1, d, wood, 'oak')
      for (const s of sides) {
        for (let j = 0; j < 8; j++)
          pipe(
            [x - w / 2, 0.14 + j * 0.266, z + s * d * 0.49],
            [x + w / 2, 0.14 + j * 0.266, z + s * d * 0.49],
            0.14,
            j % 2 ? oak : 0x94543b,
            'oak',
          )
        box(x + s * w * 0.35, h / 2, z, 0.17, h, d + 0.32, green, 'oak')
      }
      box(x, h - 0.048, z, w + 0.12, 0.14, d + 0.34, snow)
    }
  }
  parcelRailway(k, map, light)
  details.finish()
  for (const z of [-16, -6, 6, 16]) {
    let last
    for (let i = 0; i <= 64; i++) {
      const x = i * 0.5 - 16
      // Each string hangs from the chalet eaves. A mast beside the train
      // divides the inner spans to keep bulbs clear of the carriage.
      const overTrain = Math.abs(z) === 6
      const short = x < -7.5
      const t = short ? (x + 16) / 8.5 : (x + 7.5) / 23.5
      const y = overTrain ? 8.156 - 4 * (short ? 0.769 : 2.61) * t * (1 - t) : 5.34 + 0.011 * x * x
      const p = [x, y, z + x * 0.074]
      if (last) pipe(last, p, 0.015, wood, 'far')
      light(x, y - 0.09, p[2], i % 4 ? fire : ice, 0.068)
      last = p
    }
  }
  finish()
}
