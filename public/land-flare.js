import { canvas, texture, seeded } from './land-surface.js'
import { derrick } from './derrick.js'
import * as T from './three.js'
import { timberCrate } from './works-detail.js'

const right = Math.PI / 2
const coal = 0x342f30,
  steel = 0x4e5657,
  zinc = 0x9c9f96,
  iron = 0x793f28
const clay = 0x965734,
  amber = 0xb58d45,
  ivory = 0xb5a184,
  teal = 0x55665f
const cement = 0xc7a57e
const signs = [-1, 1]

function compressor({ box, local, label }, b, tint) {
  const { x, z, w, h, d, y } = b
  local(x, y, z, 0, () => {
    box(0, h / 2, 0, w, h, d, tint, 'steel')
    box(0, h - 0.105, 0, w + 0.092, 0.21, d + 0.092, coal, 'steel')
    box(0, 0.18, 0, w + 0.04, 0.36, d + 0.04, steel, 'steel')
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, i * right, () => {
        const width = i % 2 ? d : w
        const f = (i % 2 ? w : d) / 2
        for (let u = -width / 2 + 0.09; u < width / 2; u += 0.21)
          box(u, h / 2 + 0.076, f, 0.057, h - 0.57, 0.042, tint, 'steel')
        for (const sign of signs)
          box(sign * (width / 2 - 0.067), h / 2, f, 0.119, h - 0.27, 0.092, iron, 'steel')
        const n = width > 3 ? 2 : 1
        for (let j = 0; j < n; j++) {
          const center = ((j - (n - 1) / 2) * width) / n
          const length = width / n - 0.47
          box(center, h * 0.58, f + 0.025, length, h * 0.52, 0.04, coal, 'steel')
          if (j === 0 && n === 2) {
            label(center, h * 0.62, f + 0.052, length * 0.83, 0.65, 'FLARE')
            label(center, h * 0.442, f + 0.052, length * 0.7, 0.214, 'COMPRESSION', amber)
          } else {
            for (let l = 0; l < 10; l++)
              box(
                center,
                h * (0.358 + l * 0.049),
                f + 0.063,
                length - 0.102,
                0.045,
                0.075,
                zinc,
                'steel',
                0,
                -0.35,
              )
          }
          box(center - 0.28, h * 0.245, f + 0.034, 0.49, 0.16, 0.022, amber)
          label(center - 0.28, h * 0.245, f + 0.047, 0.39, 0.1, '440 V', coal)
        }
      })
  })
}

function skyline({ add, box, pipe, local, label }) {
  const tank = new T.CylinderGeometry(0.5, 0.5, 1, 24)
  const lid = new T.CylinderGeometry(0.23, 0.5, 1, 24)
  for (const s of signs)
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      for (const [x, z, h, d] of [
        [-10, -32, 10, 7.4],
        [-1, -31, 7, 10],
        [30, 1, 11, 8.8],
      ]) {
        add(tank, x, h / 2, z, d, h, d, ivory, 'steel')
        add(lid, x, h + 0.59, z, d, 1.18, d, zinc, 'steel')
        for (const level of [h - 0.53, h - 2.8])
          add(tank, x, level, z, d + 0.09, 0.41, d + 0.09, clay, 'steel')
        add(tank, x, h + 0.03, z, d + 0.34, 0.13, d + 0.34, steel, 'steel')
        for (let j = 0; j < 16; j++) {
          const p = (j * Math.PI) / 8
          const x0 = x + Math.sin(p) * d * 0.49,
            z0 = z + Math.cos(p) * d * 0.49
          const x1 = x + Math.sin(p + Math.PI / 8) * d * 0.49,
            z1 = z + Math.cos(p + Math.PI / 8) * d * 0.49
          pipe([x0, h, z0], [x0, h + 0.85, z0], 0.027, iron)
          pipe([x0, h + 0.85, z0], [x1, h + 0.85, z1], 0.036, iron)
        }
        label(x, h - 1.58, z + d / 2 + 0.02, 2.45, 0.91, 'FLARE', iron)
      }
      for (const [x, z, h, r] of [
        [13, -26, 15, 0.59],
        [16, -26, 19, 0.78],
        [19, -26, 13, 0.61],
        [32, 13, 23, 1.28],
        [-26, -12, 17, 0.93],
      ]) {
        pipe([x, 0, z], [x, h, z], r, iron, 'steel')
        for (let j = 0; j < 3; j++)
          pipe([x, h - 1.9 * j - 1.2, z], [x, h - 1.9 * j - 0.44, z], r + 0.023, ivory, 'steel')
        for (const level of [h - 6.4, h - 8.8])
          pipe([x, level, z], [x, level + 0.175, z], r + 0.44, steel, 'steel')
      }
      // A service gantry with triangular bracing and elevated pipe runs.
      for (let j = 0; j < 6; j++) {
        const x = -18 + j * 6
        for (const u of [-1, 1]) box(x, 3.5, -25 + u * 0.74, 0.19, 7, 0.21, iron, 'steel')
        box(x, 7, -25, 0.28, 0.32, 2.2, coal)
        if (j === 5) continue
        for (const u of signs) pipe([x + 3, 4, -24.26], [x + 3 + u * 3, 7, -24.26], 0.095, iron)
      }
      for (const z of [-25.57, -24.65])
        pipe([-25, 7.46, z], [18, 7.46, z], 0.31, z === -25.57 ? amber : clay, 'steel')
    })
}

function oilfield(scene, map) {
  const r = seeded(1728),
    c = canvas(1520, 1680)
  c.fillStyle = '#b6976c'
  c.fillRect(0, 0, 1520, 1680)
  c.scale(40, 40)
  c.translate(19, 21)
  for (let i = 0; i < 3700; i++) {
    c.fillStyle = i % 2 ? '#6c54321a' : '#e3c69021'
    c.beginPath()
    c.ellipse(
      r() * 38 - 19,
      r() * 42 - 21,
      0.2 + r() * 1.33,
      0.08 + r() * 0.37,
      r() * 4,
      0,
      2 * Math.PI,
    )
    c.fill()
  }
  for (const s of signs) {
    c.save()
    c.rotate(s > 0 ? 0 : Math.PI)
    for (let i = -159; i < 159; i++) {
      const z = i * 0.136,
        x = 6.2 + 0.46 * Math.sin(z * 0.43 + 0.32)
      for (const side of signs) {
        c.fillStyle = '#59473433'
        c.fillRect(x + side * 0.81, z, 0.26, 0.065)
        c.fillRect(x + side * 0.81 + 0.07, z - 0.08, 0.115, 0.08)
      }
    }
    c.restore()
  }
  for (const { x, z, w, d, y } of map.boxes) {
    if (y) continue
    for (let i = 1; i <= 18; i++) {
      const pad = 0.005 * i * i
      c.fillStyle = '#3627170f'
      c.fillRect(x - w / 2 - pad, z - d / 2 - pad, w + pad * 2, d + pad * 2)
    }
  }
  for (let i = 0; i < 16000; i++) {
    const x = r() * 38 - 19,
      z = r() * 42 - 21,
      w = 0.01 + 0.094 * r() ** 3
    c.fillStyle = '#503b2460'
    c.fillRect(x, z, w, 0.55 * w)
    c.fillStyle = '#f4e0bc80'
    c.fillRect(x, z, w, 0.22 * w)
  }
  const data = c.getImageData(0, 0, 1520, 1680)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = (r() - 0.5) * 37
    for (let j = 0; j < 3; j++) data.data[i + j] += v
  }
  c.putImageData(data, 0, 0)
  const floor = new T.Mesh(
    new T.PlaneGeometry(38, 42),
    new T.MeshStandardMaterial({ map: texture(c), roughness: 0.99 }),
  )
  floor.rotation.x = -right
  floor.receiveShadow = true
  floor.name = 'landscape • sand'
  scene.add(floor)
}

function fence({ box, local, pipe }, b) {
  const { x, z, w, d, h } = b,
    side = !!x,
    span = side ? d : w
  local(x, 0, z, side ? -right * Math.sign(x) : z > 0 ? Math.PI : 0, () => {
    box(0, 0.46, 0, span, 0.92, 0.6, cement, 'cast')
    box(0, (h + 0.92) / 2, 0.075, span, h - 0.92, 0.32, z < 0 ? 0x89735d : 0x998768, 'steel')
    for (let u = -span / 2; u < span / 2; u += 0.194) {
      box(u, (h + 0.92) / 2, 0.244, 0.058, h - 0.92, 0.072, 0x806348, 'steel')
    }
    for (let u = -span / 2; u <= span / 2; u += 3.2) {
      box(u, h * 0.5, 0.28, 0.19, h, 0.14, iron, 'steel')
      pipe([u, h, 0.28], [u, h + 0.7, 0.07], 0.034, steel)
    }
    for (const y of [1.16, h - 0.35]) box(0, y, 0.29, span, 0.092, 0.081, iron, 'steel')
    for (const y of [0.22, 0.45, 0.67])
      pipe([-span / 2, h + y, 0.28 - y * 0.3], [span / 2, h + y, 0.28 - y * 0.3], 0.012, coal)
  })
}

export function flareScenery(k, map, scene) {
  const { local, box, pipe, add, rand } = k
  oilfield(scene, map)
  skyline(k)
  derrick(k, map, scene)
  const stone = new T.DodecahedronGeometry(1)
  const stalk = new T.ConeGeometry(1, 1, 3)
  // Small dry clumps in the lee of heavy equipment.
  function scrub(x, z) {
    const h = 0.18 + rand() * 0.33
    for (let j = 0; j < 24; j++) {
      const theta = rand() * 6.28
      const l = h * (0.54 + 0.62 * rand()),
        a = l * (0.14 + rand() * 0.49)
      add(
        stalk,
        x + a * Math.sin(theta),
        l * 0.37,
        z + a * Math.cos(theta),
        0.017,
        l,
        0.019,
        j % 3 ? 0x846139 : 0xc5a275,
        'grain',
        theta,
        0.22 + rand() * 0.87,
      )
    }
  }
  for (const b of map.boxes) {
    const { x, z, w, h, d, material: m } = b
    if (w >= map.width || d >= map.depth) fence(k, b)
    else if (m === 'pale') timberCrate(k, x, 0, z, w, h, d)
    else if (m === 'pipes') {
      local(x, 0, z, 0, () => {
        box(0, h / 2, 0, w, h, d - 0.32, coal, 'steel')
        for (let i = 0; i < 3; i++) {
          const y = ((i + 0.5) * h) / 3
          for (const a of signs) {
            const u = a * (d / 2 - 0.39)
            pipe([-w / 2, y, u], [w / 2, y, u], 0.395, i === 1 ? iron : 0x705340, 'steel')
            for (const t of signs) {
              pipe([t * (w / 2 - 0.14), y, u], [t * (w / 2 + 0.028), y, u], 0.41, steel, 'steel')
              pipe([t * (w / 2 + 0.029), y, u], [t * (w / 2 + 0.035), y, u], 0.313, 0x291f18)
            }
          }
        }
        for (const a of signs)
          box(a * w * 0.32, h / 2, 0, 0.15, h + 0.04, d + 0.04, 0x695442, 'steel')
      })
    } else if (m === 'shed') {
      box(x, h / 2, z, w, h, d, 0xa39073, 'steel')
      for (const a of signs) {
        box(x + a * (w / 2 + 0.012), 2.36, z, 0.07, 0.97, d - 0.6, 0x303432, 'steel')
        for (let j = -3; j <= 3; j++)
          box(x + a * (w / 2 + 0.054), 2.36, z + j * 0.75, 0.056, 1, 0.055, steel, 'steel')
        box(x, h + 0.032, z + a * d * 0.26, w + 0.22, 0.065, d * 0.53, iron, 'steel', 0, 0.04 * a)
        box(x - 0.31, 1.32, z + a * d * 0.5, 1.45, 2.64, 0.08, 0x493428, 'oak')
      }
    } else if (m === 'blue' || m === 'clay') compressor(k, b, m === 'blue' ? teal : clay)
    if (['pipes', 'shed', 'clay', 'blue', 'pale'].includes(m)) {
      for (const s of signs) scrub(x + s * w * 0.41, z + s * (d / 2 + 0.16))
    }
    if (!b.y)
      for (let i = 0; i < 28; i++) {
        const u = x + (rand() - 0.5) * (w + 0.78),
          v = z + (rand() > 0.5 ? 1 : -1) * (d / 2 + rand() * 0.54)
        const a = rand() ** 3 * 0.12 + 0.018
        add(
          stone,
          u,
          0.011,
          v,
          a,
          a * 0.42,
          a * 0.75,
          rand() > 0.5 ? 0x82694b : 0xb19064,
          'grain',
          rand() * 6,
        )
      }
  }
  stone.dispose()
  stalk.dispose()
}
