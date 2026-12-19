import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'

// Paint a single tapering bough. The hanging fans start darker where they
// emerge from the woody stem. Only the last few needles catch the sun.
function spray() {
  const ctx = canvas(512, 384),
    random = seeded(17621)
  ctx.lineCap = 'round'
  function line(x, y, X, Y, width, color) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(X, Y)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const shades = ['#253632', '#364839', '#4e6049', '#728454', '#9aa76a', '#c4c985']
  for (let i = 0; i < 32; i++) {
    const t = (i + random() * 0.7) / 32,
      x = 6 + t * 481,
      y = 145 + 21 * Math.sin(t * 4) + 5 * random()
    line(x - 3, y, x + 24, y + 1, 1 + 13 * (1 - t), '#514535')
    const reach = (53 + random() * 119) * (1 - t * 0.96)
    const dx = reach * (0.35 + random() * 0.39),
      dy = reach * (i % 3 ? 0.85 : -0.65)
    line(x, y, x + dx, y + dy, 3, shades[0])
    for (let j = 0; j < 13; j++) {
      const u = j / 13
      const a = x + dx * u,
        b = y + dy * u
      const p = (9 + random() * 38) * (1 - 0.65 * t) * (j % 2 ? 1 : -0.32),
        q = (random() - 0.27) * 58 * (1 - 0.5 * t)
      const tone = Math.floor(random() * 2 + u * 1.49 + (dy < 0 ? 0.6 : 0))
      line(a, b, a + p, b + q, 5, shades[tone])
      for (let m = 0; m < 18; m++) {
        const f = random(),
          X = a + p * f,
          Y = b + q * f
        line(
          X,
          Y,
          X + (random() - 0.33) * 26,
          Y + (random() - 0.35) * 30,
          1 + random() * 3,
          shades[tone + (f > 0.73 ? 2 : m % 2)],
        )
      }
    }
  }
  const map = texture(ctx)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 1
  return map
}

// Up to 120 two-metre planting sites around the 52 × 68 m perimeter.
// One indexed cutout batch per landscape, owned and released by the scene.
const branches = 116
const stands = new WeakMap()
const trunk = new T.CylinderGeometry(0.001, 0.014, 1, 8)
function grove(k) {
  const geometry = new T.BufferGeometry()
  const capacity = 120 * branches
  const positions = new T.BufferAttribute(new Float32Array(capacity * 12), 3)
  const colors = new T.BufferAttribute(new Float32Array(capacity * 12), 3)
  const uvs = new T.BufferAttribute(new Float32Array(capacity * 8), 2)
  const indices = new T.BufferAttribute(new Uint16Array(capacity * 6), 1)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  geometry.setAttribute('uv', uvs)
  geometry.setIndex(indices)
  const material = new T.MeshBasicMaterial({
    map: spray(),
    side: T.DoubleSide,
    vertexColors: true,
    alphaTest: 0.39,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Ridgeline • pine boughs'
  k.group.add(mesh)
  const batch = { positions, colors, uvs, indices, geometry, capacity, count: 0 }
  stands.set(k, batch)
  return batch
}

export function pineTree(k, x, z, base, height) {
  const random = seeded(Math.floor(height * 16777216))
  const phase = random() * 6.28
  k.add(trunk, x, base + height * 0.49, z, height, height * 0.98, height, 0x574438, 'oak')
  const breadth = 0.208 + random() * 0.068
  const light = 0.58 + random() * 0.37
  const v = new T.Vector3()
  const frame = k.currentTransform()
  const b = stands.get(k)
  const batch = b && b.count + branches <= b.capacity ? b : grove(k)
  const { positions, colors, uvs, indices, geometry } = batch
  // Spiral the sprays around the stem. Older limbs sag, young leaders lift.
  for (let i = 0; i < branches; i++) {
    const first = batch.count * 4
    indices.array.set(
      [first, first + 1, first + 2, first + 2, first + 1, first + 3],
      batch.count++ * 6,
    )
    const t = (i + random() * 0.7) / branches
    const y = height * (0.28 + 0.69 * t)
    const angle = phase + i * 2.4 + 0.6 * random()
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const reach = height * breadth * (1 - t) ** 0.72 * (0.53 + random() * 0.61)
    const dx = reach * c,
      dz = reach * s
    const lift = reach * (0.24 * t - 0.32 - random() * 0.28) + height * 0.06 * t ** 12
    const roll = (random() - 0.5) * 2.5
    const size = reach * 0.84 + height * 0.034
    const value = light * (0.51 + t * 0.45 + random() * 0.42) * (0.85 - 0.22 * s)
    for (let j = 0; j < 4; j++) {
      const u = j % 2,
        w = j >> 1
      const off = (w - 0.61) * size
      const side = off * Math.sin(roll)
      // Local +z faces the playfield. Keep even the longest sprays outside.
      v.set(
        x + dx * u - side * s,
        base + y + lift * u + off * Math.cos(roll),
        z + Math.min(1.67, dz * u + side * c),
      ).applyMatrix4(frame)
      positions.setXYZ(first + j, v.x, v.y, v.z)
      uvs.setXY(first + j, u, w)
      const tint = value * (0.43 + 0.6 * u + 0.21 * w)
      colors.setXYZ(first + j, tint * 0.82, tint, tint * 1.04)
    }
  }
  geometry.setDrawRange(0, batch.count * 6)
}
