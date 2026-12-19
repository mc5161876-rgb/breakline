import * as T from './three.js'
import { ridgeHeight } from './ridgeline.js'
import { treeLine } from './forest.js'
import { timberCrate } from './works-detail.js'

const half = Math.PI / 2
const bark = 0x5d4233,
  cedar = 0x935337,
  pine = 0x385747,
  dark = 0x273935,
  roof = 0x264047
const sand = 0xd6b891,
  ivory = 0xffedc5,
  rust = 0xb74222,
  gold = 0xf7b238
const sides = [-1, 1]

// Reuse the simulation vertices and diagonal. Subdivide only for
// color and weathering; the trail surface stays on the same triangle.
function mountainside({ add, rand }, map) {
  const bins = [[], [], [], [], []]
  const cols = map.width * 2 + 1,
    positions = []
  for (let j = 0; j <= map.depth * 2; j++)
    for (let i = 0; i <= map.width * 2; i++) {
      const x = (i - map.width) / 2,
        z = (j - map.depth) / 2
      positions.push(x, ridgeHeight(x, z), z)
      if (i === map.width * 2 || j === map.depth * 2) continue
      const idx = j * cols + i
      const weather =
        0.5 * Math.sin(x * 1.15 + z * 0.31) + 0.36 * Math.cos(z * 1.35 + x * 0.45) + 0.4 * rand()
      const path = Math.min(
        Math.abs(x - Math.sin(z * 0.3) * 2) * 0.94,
        Math.abs(x + 16 + Math.sin(z * 0.22) * 2.5),
        Math.abs(z * 0.8 + 0.24 * x),
      )
      const coverage = Math.min(1, Math.max(0, (path + weather - 1.2) * 0.52))
      const band = Math.round(
        coverage * (Math.abs(z) > 22 && Math.abs(x) < 7 ? 0.8 : 3.48 + 0.55 * weather),
      )
      bins[Math.min(4, band)].push(idx, idx + cols, idx + 1, idx + cols, idx + cols + 1, idx + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(bins.flat())
  geo.computeVertexNormals()
  const colors = [sand, 0xc1a976, 0xb0a15f, 0x90944b, 0x728147]
  bins.forEach((indices, i) => {
    geo.setIndex(indices)
    add(geo, 0, 0, 0, 1, 1, 1, colors[i], 'cast')
  })
  // Irregular grassy banks beyond the well-trodden run up the pass.
  const tufts = [],
    stone = []
  for (let n = 0; n < 5600; n++) {
    const x = (rand() - 0.5) * map.width,
      z = (rand() - 0.5) * map.depth
    const h = ridgeHeight(x, z)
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

function cabin(k, b) {
  const { local, box, pipe, label } = k
  const { x, z, w, h, d, material } = b
  const tower = material === 'lookout'
  const tint = tower ? rust : z > 0 ? pine : cedar
  const top = h - 0.18
  local(x, 0, z, 0, () => {
    box(0, top / 2, 0, w, top, d, cedar, 'oak')
    box(0, h - 0.09, 0, w + 0.26, 0.18, d + 0.26, roof, 'steel')
    box(0, top - 0.05, 0, w + 0.19, 0.15, d + 0.19, gold, 'steel')
    for (let n = 0; n < 4; n++)
      local(0, 0, 0, half * n, () => {
        const length = n % 2 ? d : w,
          f = (n % 2 ? w : d) / 2
        for (let i = 1; i <= 9; i++)
          box(0, top - 0.16 - i * 0.31, f, length, 0.302, 0.066, tint, 'oak')
        for (const s of sides)
          box((s * (length - 0.16)) / 2, top - 1.63, f, 0.16, 3.26, 0.14, bark, 'oak')
        const panes = Math.floor(length / 1.38)
        for (let i = 0; i < panes; i++) {
          const u = ((i + 0.5) / panes - 0.5) * (length - 0.26)
          const bw = (length - 0.26) / panes
          box(u, top - 0.84, f + 0.043, bw - 0.06, 1.08, 0.052, bark, 'oak')
          box(u, top - 0.84, f + 0.075, bw - 0.18, 0.95, 0.023, 0x304f52, 'glass')
          box(u, top - 0.52, f + 0.089, bw - 0.2, 0.06, 0.022, 0x7f9899)
          box(u, top - 1.4, f + 0.067, bw - 0.03, 0.071, 0.174, ivory, 'oak')
        }
        if (length > 3) {
          box(0, top - 2.08, f + 0.05, 2.56, 0.78, 0.079, dark, 'oak')
          label(
            0,
            top - 2.08,
            f + 0.098,
            2.33,
            0.48,
            tower ? 'LOOKOUT' : z > 0 ? 'SOUTH' : 'NORTH',
            ivory,
          )
        }
      })
    if (!tower) return
    pipe([0, h, 0], [0, h + 4, 0], 0.065, dark)
    for (const u of [1.2, 2, 3.3]) {
      pipe([-0.92, h + u, 0], [0.92, h + u, 0], 0.045, ivory)
      for (const s of sides)
        pipe([s * 0.85, h + u - 0.21, 0], [s * 0.85, h + u + 0.32, 0], 0.032, dark)
    }
    box(0, h + 4, 0, 0.16, 0.3, 0.16, rust)
  })
}

function timber({ box, pipe }, b) {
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
        pipe([u, v, f], [u, v, f + s * 0.024], r * 0.83, sand, 'oak')
        pipe([u, v, f + s * 0.024], [u, v, f + s * 0.032], r * 0.43, 0xba8256, 'oak')
      }
    }
  for (const s of sides) box(x + s * w * 0.38, h / 2, z, 0.096, h + 0.04, d + 0.08, dark, 'steel')
}

function boulder({ box, add, rand }, b, stone) {
  const { x, z, w, h, d } = b
  const color = rand() > 0.5 ? 0x9d9280 : 0x90897b
  box(x, (h - 0.12) / 2, z, w - 0.12, h - 0.12, d - 0.14, color, 'cast')
  for (let i = 0; i < 2; i++) {
    const y = h - 0.49 - i * 1.19
    add(
      stone,
      x,
      y,
      z,
      w * 0.612,
      i === 0 ? 0.66 : 0.98,
      d * 0.599,
      i === 0 ? 0xb5ae97 : color,
      'cast',
      rand() * 0.26,
      0,
      0.08,
    )
  }
}
function tree({ pipe, add, rand }, cone, x, z, base, height) {
  pipe([x, base, z], [x, base + height * 0.85, z], 0.18, bark, 'oak')
  for (let i = 0; i < 7; i++) {
    const width = height * (0.19 - 0.019 * i)
    add(
      cone,
      x,
      base + height * (0.39 + i * 0.088),
      z,
      width,
      height * 0.27,
      width,
      [0x193732, 0x224034, 0x325341, 0x355a3c, 0x456641, 0x547142, 0x718350][i],
      'far',
      rand() * 6,
      0.14 * rand(),
      0.08 * rand(),
    )
  }
}

export function ridgelineScenery(k, map) {
  const { add, box, local, rand } = k
  const rock = new T.DodecahedronGeometry(1, 0)
  const cone = new T.ConeGeometry(1, 1, 29, 2, true)
  const branches = cone.attributes.position
  for (let i = 0; i < branches.count; i++) {
    const r = i % 2 ? 1 : 0.72
    branches.setXYZ(
      i,
      branches.getX(i) * r,
      branches.getY(i) + (rand() - 0.5) * 0.33,
      branches.getZ(i) * r,
    )
  }
  cone.computeVertexNormals()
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
    else if (m === 'rock') boulder(k, b, rock)
    else if (m === 'lodge' || m === 'lookout') cabin(k, b)
    else if (m === 'boundary') {
      const side = d > w,
        span = side ? d : w
      local(x, 0, z, side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0, () => {
        box(0, h / 2, 0, span, h, 0.6, bark, 'oak')
        for (let u = -span / 2 + 1; u < span / 2; u += 2) {
          box(u, h / 2, 0.3, 0.19, h + 0.08, 0.13, dark, 'oak')
          box(u, h - 0.26, 0.31, 1.85, 0.09, 0.052, gold)
          const face = side ? ridgeHeight(x, Math.sign(x) * u) : 0
          if (rand() < 0.62) tree(k, cone, u, -1.8, face, 7 + rand() * 8)
          if (rand() < 0.72)
            add(
              rock,
              u,
              face + 0.85,
              -0.89,
              1.36,
              1.1 + rand() * 1.6,
              1.24,
              0x847d69,
              'cast',
              rand() * 0.33,
            )
          add(rock, u, face + 1, -2.8, 2.6, 3.3 + rand() * 3, 2.1, 0x7e786a, 'cast', rand())
        }
        for (let j = 0.35; j < h; j += 0.5) box(0, j, 0.304, span, 0.017, 0.024, cedar)
      })
    }
  }
}
