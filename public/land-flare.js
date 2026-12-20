import { canvas, texture, seeded } from './land-surface.js'
import { gasFlares } from './rig-plumes.js'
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
          const arrival = w < 4 && Math.abs(z) < 10 && (z > 0 ? i === 0 : i === 2)
          if (arrival && j === 0) {
            label(center, h * 0.58, f + 0.055, 0.84, 0.937, z > 0 ? 'A' : 'B', 0xfef5df)
          } else if (j === 0 && n === 2) {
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
    { width, depth } = map,
    c = canvas(40 * width, 40 * depth)
  c.fillStyle = '#b6976c'
  c.fillRect(0, 0, 40 * width, 40 * depth)
  c.scale(40, 40)
  c.translate(width / 2, depth / 2)
  for (let i = 0; i < 3700; i++) {
    c.fillStyle = i % 2 ? '#6c54321a' : '#e3c69021'
    c.beginPath()
    c.ellipse(
      (r() - 0.5) * width,
      (r() - 0.5) * depth,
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
  // Worn concrete bay markings survive the sand, including a broken
  // paint trail into the narrow ramp and a directional mark at the door.
  for (const s of signs) {
    c.save()
    if (s < 0) c.rotate(Math.PI)
    c.fillStyle = '#846c516e'
    c.fillRect(-5.26, 15.95, 10.52, 6.88)
    c.fillStyle = '#63543999'
    for (const x of [-3.89, 0, 3.89]) c.fillRect(x, 16, 0.033, 6.82)
    c.fillStyle = '#fff3c476'
    for (const x of [-4.91, 4.91]) c.fillRect(x, 15.95, 0.1, 6.88)
    for (let i = 0; i < 17; i++) {
      c.fillStyle = i % 3 ? '#fff3bd8a' : '#553a22a6'
      c.fillRect(-4.64 + i * 0.419, 16.14, 0.32, 0.171)
    }
    c.strokeStyle = '#fff2c0ba'
    c.lineWidth = 0.134
    for (const z of [17.63, 18.12, 18.61]) {
      c.beginPath()
      c.moveTo(3.24, z + 0.26)
      c.lineTo(3.921, z)
      c.lineTo(4.602, z + 0.26)
      c.stroke()
    }
    c.fillStyle = '#59432c6e'
    for (let i = 0; i < 370; i++)
      c.fillRect(r() * 10 - 5, 15.972 + r() * 3.64, 0.092 * r(), 0.016 + r() * 0.028)
    c.restore()
  }
  for (let i = 0; i < 16000; i++) {
    const x = (r() - 0.5) * width,
      z = (r() - 0.5) * depth,
      w = 0.01 + 0.094 * r() ** 3
    c.fillStyle = '#503b2460'
    c.fillRect(x, z, w, 0.55 * w)
    c.fillStyle = '#f4e0bc80'
    c.fillRect(x, z, w, 0.22 * w)
  }
  const data = c.getImageData(0, 0, 40 * width, 40 * depth)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = (r() - 0.5) * 37
    for (let j = 0; j < 3; j++) data.data[i + j] += v
  }
  c.putImageData(data, 0, 0)
  const floor = new T.Mesh(
    new T.PlaneGeometry(width, depth),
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

export function flareScenery(k, map, scene, clock) {
  const { local, box, pipe, add, rand } = k
  oilfield(scene, map)
  skyline(k)
  dunes(scene)
  servicePlant(k)
  gasFlares(
    scene,
    clock,
    [
      [16, 19, -26, 0.63],
      [-16, 19, 26, 0.46],
    ],
    [
      [32, 23, 13],
      [-32, 23, -13],
    ],
  )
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
    } else if (m === 'blue' || m === 'clay') compressor(k, b, m === 'blue' ? teal : clay)
    if (['pipes', 'clay', 'blue', 'pale'].includes(m)) {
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

// Outside the perimeter the player can see down from the upper winch.
// Set the skirts under the yard and keep the tank farm level.
function dunes(scene) {
  const terrain = new T.PlaneGeometry(162, 162, 72, 72)
  terrain.rotateX(-right)
  const p = terrain.attributes.position
  const color = new T.Color(),
    values = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    const exposure = T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), 31, 63)
    const sand = Math.sin(0.18 * x - 0.22 * z) + 0.42 * Math.sin(0.35 * x + 0.14 * z)
    p.setY(i, -0.19 + exposure * (2.2 + 1.57 * sand))
    color.set(0xb99569).multiplyScalar(0.82 + 0.07 * sand + 0.04 * Math.sin(x * 17 + z * 0.14))
    values.push(color.r, color.g, color.b)
  }
  terrain.setAttribute('color', new T.Float32BufferAttribute(values, 3))
  terrain.computeVertexNormals()
  const apron = new T.Mesh(
    terrain,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  )
  apron.name = 'landscape • refinery apron'
  apron.receiveShadow = true
  scene.add(apron)
}

function servicePlant({ local, pipe, box, add, label }) {
  const brass = 0xeda640,
    red = 0xba3923,
    lamp = new T.Color(3.8, 2.69, 1.53)
  const drum = new T.CylinderGeometry(1, 1, 1, 20)
  const valve = new T.TorusGeometry(0.217, 0.028, 6, 20)
  // Pipes follow the lines of the solid walls, up and away from head height.
  function run(points, r, paint) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      pipe(a, b, r, paint, 'steel')
      const t = 0.067 / Math.hypot(...b.map((x, j) => x - a[j]))
      for (const u of [0.18, 0.87]) {
        const at = (f) => b.map((x, j) => a[j] + (x - a[j]) * f)
        pipe(at(u), at(u + t), r * 1.25, steel, 'steel')
      }
    }
  }
  for (const s of signs)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      // South is a manifold shed. The north bay has insulated bus bars.
      // Both awnings keep the same protected area and gaps to the lanes.
      const pump = s > 0
      const paint = pump ? teal : clay
      for (const a of signs) {
        const x = a * 5.1
        box(x, 1.13, 16.05, 0.276, 1.96, 0.276, coal, 'steel')
        for (let j = 0; j < 5; j++)
          box(x, 0.38 + j * 0.262, 16.05, 0.29, 0.096, 0.29, brass, 'steel')
        box(x, 2.161, 16.211, 0.335, 0.454, 0.146, paint, 'steel')
        box(x, 2.175, 16.291, 0.194, 0.129, 0.06, lamp)
        for (let j = 0; j < 4; j++)
          box(x + (j - 1.5) * 0.064, 2.168, 16.322, 0.013, 0.214, 0.012, coal)
      }
      for (const x of [-1.73, 1.72]) {
        box(x, 2.766, 16.1, 0.124, 0.21, 7.06, coal, 'steel')
        for (let j = 0; j < 3; j++) {
          const z = 16.25 + j * 2.73
          box(x, 2.72, z, 0.48, 0.213, 0.13, steel, 'steel')
          box(x, 2.61, z, 0.471, 0.052, 0.126, brass, 'steel')
        }
      }
      // The tower ramp starts at ground level just inside the portal.
      for (const direction of signs) {
        const cx = 2.079 * direction
        for (const x of [-0.81, 0.81])
          box(cx + x, 2.688, 16.096, 0.054, 0.223, 0.061, steel, 'steel')
        box(cx, 2.462, 16.069, 2.032, 0.38, 0.087, coal, 'steel')
        label(
          cx - 0.204 * direction,
          2.462,
          16.124,
          1.383,
          0.287,
          direction > 0 ? 'DERRICK' : 'PIPES',
          0xffebba,
        )
        for (const side of signs)
          for (const j of [0, 1]) {
            box(
              cx + direction * (0.612 + j * 0.166),
              2.462 + side * 0.058,
              16.134,
              0.172,
              0.049,
              0.049,
              brass,
              'grain',
              0,
              0,
              -direction * side * 0.86,
            )
          }
      }
      for (let j = 0; j < 3; j++) {
        const x = -0.418 + j * 0.399
        if (pump) {
          run(
            [
              [x, 2.611, 16.45],
              [x, 2.611, 22.553],
              [x, 2.884, 22.553],
            ],
            0.124,
            j === 1 ? red : brass,
          )
          pipe([x, 2.612, 17.42], [x, 2.614, 17.65], 0.159, steel, 'steel')
        } else {
          for (let i = 0; i < 2; i++)
            pipe(
              [x + 0.079 * i, 2.629, 16.15],
              [x + 0.079 * i, 2.627, 22.318],
              0.029,
              i === 0 ? coal : brass,
              'steel',
            )
          for (const z of [16.421, 19.51, 22.083]) {
            for (let n = 0; n < 4; n++)
              box(x, 2.716 + n * 0.057, z, 0.163, 0.028, 0.196, cement, 'steel')
            box(x, 2.665, z, 0.083, 0.393, 0.086, steel, 'steel')
          }
        }
      }
      for (const z of [16.46, 19.6, 21.97]) {
        box(0, 2.446, z, 1.553, 0.055, 0.11, steel, 'steel')
        for (const a of signs) box(a * 0.718, 2.704, z, 0.048, 0.529, 0.068, steel, 'steel')
      }
      // Cross members and knee braces tie the spawn canopy into its columns.
      for (const z of [16.05, 22.6]) {
        box(0, 2.823, z, 10.44, 0.225, 0.17, iron, 'steel')
        for (const side of signs) {
          const x = 5.1 * side
          pipe([x, 1.97, z], [x * 0.83, 2.77, z], 0.078, steel, 'steel')
          box(x, 0.142, z, 0.38, 0.284, 0.38, cement, 'cast')
        }
      }
      for (const x of [-3.64, 2.93]) {
        box(x, 2.83, 19.34, 2, 0.14, 0.265, coal, 'steel')
        box(x, 2.741, 19.34, 1.71, 0.044, 0.16, lamp)
      }
      // Exterior trunk lines between the high stacks and tank farm.
      for (const a of signs) {
        run(
          [
            [25 + a * 0.5, 0.46, -0.51],
            [25 + a * 0.5, 0.46, -23.6],
            [17, 0.46, -23.6],
          ],
          0.29,
          a < 0 ? amber : iron,
        )
        for (let z = -22; z < -2; z += 5) box(25, 0.164, z, 2.08, 0.328, 0.38, ivory, 'cast')
        if (s < 0) continue
        pipe(
          [13.89 + 0.83 * a, -0.08, 5.65],
          [13.89 + 0.83 * a, 5.39, 13.44],
          0.084,
          steel,
          'steel',
        )
        pipe([13.89 + 0.83 * a, 1.1, 5.64], [13.89 + 0.83 * a, 6.64, 13.44], 0.035, amber, 'steel')
        for (let j = 0; j < 6; j++) {
          const u = j / 5
          box(
            13.89 + 0.83 * a,
            0.524 + 5.55 * u,
            5.67 + 7.74 * u,
            0.052,
            1.14,
            0.064,
            steel,
            'steel',
          )
        }
      }
      // Only the east flight leads to the pump house.
      if (s < 0) return
      for (const a of signs) {
        const z = 0.744 * a
        pipe([-7.3, 5.45, z], [-3.1, 9, z], 0.071, steel, 'steel')
        pipe([-7.3, 6.58, z], [-3.1, 10.13, z], 0.037, brass, 'steel')
        for (let j = 0; j <= 5; j++)
          box(-7.3 + (4.2 * j) / 5, 6.03 + (3.55 * j) / 5, z, 0.057, 1.14, 0.057, iron, 'steel')
      }
      pipe([14.66, 0, 14.95], [14.66, 5.4, 14.95], 0.115, iron, 'steel')
      pipe([14.66, 3.64, 14.95], [14.66, 5.33, 13.5], 0.064, steel)
    })
  for (const s of signs)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const pump = s > 0
      const color = pump ? teal : clay
      for (const x of [7.84, 10.12, 12.38]) {
        box(x, 5.06, 10.72, 0.15, 0.31, 7.34, steel, 'steel')
        box(x, 4.89, 10.72, 0.28, 0.074, 7.34, coal, 'steel')
      }
      for (const a of signs) {
        const z = pump ? 11.46 + a * 0.54 : 9.63 + a * 0.52
        box(10.05, 4.81, z, 3.8, 0.19, 0.2, coal, 'steel')
        box(10.05, 4.697, z, 3.51, 0.064, 0.097, lamp)
      }
      // Gauges, risers and saddles turn the bare volume into a working room.
      for (let i = 0; i < 3; i++) {
        const x = (pump ? 11.63 : 10.57) + i * 0.274
        const z = pump ? 8.72 : 9.78
        run(
          [
            [x, pump ? 3.39 : 2.24, z],
            [x, 4.62, z],
            [x, 4.62, pump ? 15.29 : 14.25],
          ],
          0.105,
          i === 1 ? amber : steel,
        )
      }
      local(pump ? 8.38 : 7.39, 0, pump ? 15.11 : 8.46, pump ? 0 : -right, () => {
        for (let i = 0; i < 3; i++) {
          const px = 0.49 * (i - 1)
          const wall = 0
          run(
            [
              [px, 0.05, wall],
              [px, 3.68, wall],
              [px, 4.23, wall - 0.54],
              [px, 4.23, pump ? -7.74 : -5.68],
            ],
            0.116,
            i === 1 ? red : brass,
          )
          const y = 1.28 + 0.24 * (i % 2)
          add(valve, px, y, wall - 0.215, 1, 1, 1, red, 'steel')
          pipe([px, y, wall - 0.24], [px, y, wall], 0.052, steel)
          for (let a = 0; a < 3; a++)
            box(px, y, wall - 0.213, 0.429, 0.02, 0.023, red, 'steel', 0, 0, (Math.PI * a) / 3)
          add(drum, px, 2.36, wall - 0.155, 0.147, 0.11, 0.147, iron, 'steel', 0, right)
          add(drum, px, 2.36, wall - 0.216, 0.122, 0.011, 0.122, 0xf9e2b2, 'grain', 0, right)
          box(px, 2.36, wall - 0.224, 0.154, 0.019, 0.008, coal, 'grain', 0, 0, -1.31 + i)
        }
        box(0, 0.04, 0.019, 1.49, 0.084, 0.38, color, 'steel')
      })
      // Scuffed concrete pads and fluorescent strips under the service rigs.
      for (const z of [7.76, 12.9]) {
        box(10, 0.004, z, 5.19, 0.008, 0.039, amber, 'grain')
        for (let j = 0; j < 9; j++)
          box(8 + 0.5 * j, 0.005, z + 0.101, 0.077, 0.009, 0.207, ivory, 'grain', -0.62)
      }
      const rear = pump ? 15.236 : 14.21
      box(11.8, 3.37, rear, 1.51, 0.82, 0.069, coal, 'steel')
      label(11.8, 3.39, rear - 0.046, 1.3, 0.45, pump ? 'P-03' : 'G-17', brass, Math.PI)
    })
}
