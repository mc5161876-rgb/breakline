import { ridgeDetails } from './ridgeline-art.js'
import { pineTree } from './ridge-pines.js'
import { boulder } from './ridge-rocks.js'
import * as T from './three.js'
import { ridgeHeight } from './ridgeline.js'
import { treeLine } from './forest.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2
const bark = 0x5d4233,
  cedar = 0x935337,
  dark = 0x273935
const sand = 0xd6b891,
  gold = 0xf7b238
const sides = [-1, 1]

// Reuse the simulation vertices and diagonal. Subdivide only for
// color and weathering; the trail surface stays on the same triangle.
function mountainside({ add, rand }, map) {
  const indices = [],
    blend = [],
    normals = []
  const cols = map.width * 2 + 1,
    positions = []
  for (let j = 0; j <= map.depth * 2; j++)
    for (let i = 0; i <= map.width * 2; i++) {
      const x = (i - map.width) / 2,
        z = (j - map.depth) / 2
      positions.push(x, ridgeHeight(x, z), z)
      const idx = j * cols + i
      const weather =
        0.46 * Math.sin(0.67 * x + 0.33 * z) +
        0.4 * Math.cos(z * 0.74 - x * 0.35) +
        0.19 * Math.sin(2.1 * x + 1.8 * z)
      const path = Math.min(
        Math.abs(x - Math.sin(z * 0.3) * 2) * 0.94,
        Math.abs(x + 16 + Math.sin(z * 0.22) * 2.5),
        Math.abs(z * 0.8 + 0.24 * x),
      )
      const wear = Math.min(path, Math.max(Math.abs(x) * 0.4, (27 - Math.abs(z)) * 0.44))
      const edge = Math.min(1, Math.max(0, (wear + weather - 0.84) * 0.39))
      // Soft contact under cabins, logs and rocks. No change to collision.
      let shade = 1
      for (const wall of map.boxes) {
        const gapX = Math.max(0, Math.abs(x - wall.x) - wall.w / 2)
        const gapZ = Math.max(0, Math.abs(z - wall.z) - wall.d / 2)
        if (gapX > 1.5 || gapZ > 1.5 || wall.h < positions[positions.length - 2]) continue
        const dist =
          wall.material === 'rock'
            ? Math.max(0, Math.hypot((x - wall.x) / wall.w, (z - wall.z) / wall.d) - 0.39) *
              Math.min(wall.w, wall.d)
            : Math.hypot(gapX, gapZ)
        shade = Math.min(shade, 0.48 + 0.52 * Math.min(1, dist / 1.5) ** 0.6)
      }
      blend.push(
        edge,
        shade,
        0.5 + 0.28 * Math.cos(x * 0.86 + z * 0.18) + 0.2 * Math.sin(z * 1.02 - x * 0.31),
      )
      const n = new T.Vector3(
        ridgeHeight(x - 0.86, z) - ridgeHeight(x + 0.86, z),
        1.72,
        ridgeHeight(x, z - 0.86) - ridgeHeight(x, z + 0.86),
      ).normalize()
      normals.push(n.x, n.y, n.z)
      if (i < map.width * 2 && j < map.depth * 2)
        indices.push(idx, idx + cols, idx + 1, idx + cols, idx + cols + 1, idx + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(blend, 3))
  geo.setIndex(indices)
  add(geo, 0, 0, 0, 1, 1, 1, 0xffffff, 'trail')
  // Irregular grassy banks beyond the well-trodden run up the pass.
  const tufts = [],
    stone = []
  for (let n = 0; n < 5600; n++) {
    const x = (rand() - 0.5) * map.width,
      z = (rand() - 0.5) * map.depth
    const h = ridgeHeight(x, z)
    if (Math.abs(Math.abs(z) - 18.55) < 3.57 && Math.abs(x + 2.42 * Math.sign(z)) < 5.04) continue
    if (Math.abs(x - Math.sin(z * 0.3) * 1.6) < 2 + rand() || (Math.abs(z) > 20 && Math.abs(x) < 6))
      continue
    const rough = Math.sin(x * 0.72 + z * 0.33) + Math.sin(z * 0.51 - x * 0.46)
    const scale = 0.07 + 0.125 * rand()
    if (rough < -0.54) {
      if (rand() < 0.76) continue
      stone.push(
        x - scale,
        h - 0.03,
        z,
        x + scale,
        h - 0.03,
        z,
        x,
        h + scale * 0.36,
        z + 0.09,
        x,
        h - 0.04,
        z + 0.11,
        x + scale,
        h - 0.03,
        z,
        x - scale,
        h - 0.03,
        z,
      )
      continue
    }
    const size = scale * (1 + rough * 0.4)
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a)
      const px = x + size * s * 0.5,
        pz = z + size * c * 0.5,
        y = ridgeHeight(px, pz) - 0.042
      tufts.push(
        px - 0.036 * c,
        y,
        pz + 0.036 * s,
        px + 0.036 * c,
        y,
        pz - 0.036 * s,
        px + s * 0.118,
        y + size,
        pz + c * 0.118,
      )
    }
  }
  for (const [points, tint] of [
    [tufts, 0x949544],
    [stone, 0x817768],
  ]) {
    const detail = new T.BufferGeometry()
    detail.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    detail.computeVertexNormals()
    add(detail, 0, 0, 0, 1, 1, 1, tint, 'far')
  }
}

// End grain and heartwood are thin decals on the log cap. Drawing each
// ring as a complete second log would add 19,000 hidden triangles.
const growthRing = new T.CircleGeometry(1, 8)
function timber({ add, box, pipe }, b) {
  const { x, z, w, d, h } = b
  const count = Math.max(4, Math.round(w / 0.46)),
    rows = Math.round(h / 0.46)
  box(x, h / 2, z, w - 0.2, h - 0.17, d - 0.18, bark, 'oak')
  for (let i = 0; i < count; i++)
    for (let j = 0; j < rows; j++) {
      const u = x + w * ((i + 0.5) / count - 0.5),
        v = (h * (j + 0.5)) / rows
      const r = Math.min(w / count, h / rows) * 0.5
      pipe([u, v, z - d / 2], [u, v, z + d / 2], r, cedar, 'oak')
      for (const s of sides) {
        const f = z + (s * d) / 2
        const yaw = s === 1 ? 0 : Math.PI
        add(growthRing, u, v, f + s * 0.007, r * 0.83, r * 0.83, 1, sand, 'oak', yaw)
        add(growthRing, u, v, f + s * 0.014, r * 0.43, r * 0.43, 1, 0xba8256, 'oak', yaw)
      }
    }
  for (const s of sides) box(x + s * w * 0.38, h / 2, z, 0.096, h + 0.04, d + 0.08, dark, 'steel')
}

// The face below the lip hugs the same vertical limit as player contact.
// The upper shelves and treeline rise beyond it, on the inaccessible
// side of the boundary. Each cut has its own fractures and mossy seams.
function retainingCut(k, b) {
  const { add, box, rand } = k
  const { w, d, x, z, h } = b
  const side = d > w,
    span = Math.max(w, d)
  const surface = (u) => (side ? ridgeHeight(x, Math.sign(x) * u) : 0)
  const stone = new T.Color(0x767672),
    lichen = new T.Color(0x6a784e)
  const color = new T.Color()
  const pos = [],
    colors = [],
    idx = []
  const slices = Math.round(span * 1.67)
  const crown = (u) => 0.663 + 1.541 * Math.sin(0.22 * u + x * 0.4) + 0.494 * Math.cos(0.61 * u + z)
  for (let i = 0; i <= slices; i++) {
    const u = span * (i / slices - 0.5)
    const level = surface(u)
    const joint = 0.552 + 0.076 * Math.cos(0.39 * u) + 0.081 * Math.sin(0.42 * u)
    const crack = Math.max(0, Math.sin(0.718 * u + 0.33 * z) + 0.144 * rand())
    const reach = h + 0.81 + crown(u) + rand() * 0.657
    const rise = h - level
    const a = 0.35 * rand() - 0.173
    const bank = [
      [0, -0.077, 0.3, 0.39],
      [a, level + 0.73, 0.307, 0.57],
      [a + 0.061, level + 0.92, 0.281, 0.83],
      [a, level + rise * joint, 0.275, 0.79],
      [a - 0.054, level + rise * joint + 0.117, 0.273 - 0.121 * crack, 0.78 - 0.302 * crack],
      [a - 0.087, level + rise * joint + 0.19, 0.28, 1],
      [-a, level + rise * 0.81, 0.305, 0.98],
      [-a * 0.5, h - 0.15 - rand() * 0.21, 0.262, 0.85],
      [a * 0.25, h, 0.235, 0.92],
      [a, Math.max(h, reach), -0.496 - rand() * 0.816, 0.77],
      [a, reach + 0.1 + rand() * 0.16, -2.727, 0.74],
      [a, reach - 0.42, -5.61, 0.69],
      [0, 0, -8.44, 0.5],
    ]
    for (const [j, [dx, y, v, light]] of bank.entries()) {
      const east = i === 0 || i === slices ? 0 : dx
      const s = pos.length / 3
      pos.push(u + east, y, v - 0.066 * rand())
      const moss =
        j >= 8
          ? 0.56 + 0.34 * rand()
          : Math.max(0, 0.148 + 0.39 * Math.sin(u * 0.63 + y * 0.738) + 0.116 * Math.cos(1.31 * u))
      color.copy(stone).lerp(lichen, moss)
      color.multiplyScalar(light * (0.81 + rand() * 0.25 + 0.08 * Math.sin(0.73 * u + 0.67 * y)))
      colors.push(color.r, color.g, color.b)
      if (i && j) {
        const p = s - bank.length
        idx.push(p - 1, s - 1, p, s - 1, s, p)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  add(geometry, 0, 0, 0, 1, 1, 1, 0xffffff, 'granite')

  const rock = new T.DodecahedronGeometry(1, 0),
    ledge = new T.IcosahedronGeometry(1, 1)
  for (let u = -span / 2 + 1; u < span / 2; u += 2) {
    const face = surface(u)
    const rise = Math.max(h, h + 0.42 + crown(u))
    if (rand() < 0.678) pineTree(k, u, -2.46 - rand() * 1.14, rise - 0.47, 6.2 + rand() * 8.4)
    if (rand() < 0.216) pineTree(k, u + 0.44, -1.32, rise - 0.16, 3.8 + rand() * 3.1)
    if (rand() < 0.433)
      add(
        ledge,
        u,
        rise - 1.22,
        -2.43,
        1.8 + rand() * 1.72,
        1.41 + rand() * 2.341,
        1.91,
        0x747568,
        'granite',
        0,
        rand() * 0.18,
        rand() * 0.54 - 0.267,
      )
    // Short timber cribbing at the foot of the cut. Follow the grade
    // using the measured ground at each end of the panel.
    const up = surface(u + 1),
      down = surface(u - 1)
    const tilt = Math.atan2(up - down, 2)
    const base = (up + down) * 0.5
    const battens = 2 + Math.floor(2.34 * rand())
    for (let j = 0; j < battens; j++) {
      box(
        u,
        base + 0.331 * j + 0.131,
        0.309,
        2.061 / Math.cos(tilt),
        0.311,
        0.087,
        j % 2 ? bark : cedar,
        'oak',
        0,
        0,
        tilt,
      )
    }
    const height = 1.62 + rand() * 0.67
    box(u - 1, down + 0.5 * height - 0.25, 0.356, 0.18, height, 0.135, dark, 'oak')
    box(u - 1, down + height - 0.457, 0.37, 0.19, 0.102, 0.154, gold, 'steel')
    box(u - 1, down + height - 0.391, 0.37, 0.19, 0.034, 0.154, sand)
    if (face < 2)
      for (let t = 0; t < 3; t++) {
        const a = u - 0.72 + 0.57 * t
        add(
          rock,
          a,
          surface(a) - 0.083,
          0.321,
          0.236 + rand() * 0.51,
          0.17 + rand() * 0.34,
          0.11 + rand() * 0.073,
          0x777654,
          'granite',
          rand() * 0.21,
        )
      }
  }
}

export function ridgelineScenery(k, map) {
  const { add, local, rand } = k
  mountainside(k, map)
  for (const s of sides)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      treeLine({
        rand,
        add: (g, x, y, z, w, h, d, color, type) =>
          add(g, x, y, z, w * 1.5, h * 1.23, d * 1.52, color, type),
      })
    })
  for (const b of map.boxes) {
    const { x, z, w, h, d, material: m } = b
    if (m === 'pale') timberCrate(k, x, 0, z, w, h, d)
    else if (m === 'logs') timber(k, b)
    else if (m === 'rock') boulder(k, b)
    else if (m === 'boundary') {
      const angle = d > w ? -Math.sign(x) * half : z > 0 ? Math.PI : 0
      local(x, 0, z, angle, () => retainingCut(k, b))
    }
  }
  ridgeDetails(k)
}
