import * as T from './three.js'

// The station builder turns this half of the valley around for the other
// side. Bake all the boughs into its existing opaque, unshadowed far batch.
export function treeLine({ add, rand }) {
  const batches = new Map()
  function batch(color) {
    if (!batches.has(color)) batches.set(color, { positions: [], normals: [], indices: [] })
    return batches.get(color)
  }

  // Closest crowns have the longest hanging sprays. More distant stands
  // recede into increasingly blue valley haze before world fog takes over.
  const stands = [
    {
      count: 18,
      radius: 31,
      boughs: 78,
      tips: 4,
      shades: [0x173335, 0x24443e, 0x355b4d, 0x517466, 0x7c998e],
    },
    {
      count: 28,
      radius: 38,
      boughs: 47,
      tips: 3,
      shades: [0x274549, 0x345552, 0x486c61, 0x638275, 0x8ba39c],
    },
    {
      count: 38,
      radius: 45,
      boughs: 25,
      tips: 2,
      shades: [0x566f7a, 0x617d85, 0x748f93, 0x88a4a7, 0xa5c0c1],
    },
  ]
  for (const stand of stands) {
    const { count, radius, boughs, tips, shades } = stand
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * (i + 0.08 + rand() * 0.84)) / count
      const r = radius + rand() * 6 + Math.max(0, 1 - Math.sin(a) * 2) * 5
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r
      const height = 10.1 + rand() * 5.9 + Math.sin(7 * a + radius) * 1.79 + 0.2 * (radius - 31)
      const spread = height * (0.149 + rand() * 0.074)
      const lean = (rand() - 0.5) * 0.074
      const chill = 0.08 + rand() * 0.91
      const rotation = rand() * Math.PI * 2
      const trunk = batch(0x483f39)
      const sin = Math.sin(a),
        cos = Math.cos(a)
      const limb = (dx, y, dz) => [x + cos * dx - sin * dz + lean * y, y, z - sin * dx - cos * dz]
      // Front-facing cross-section of the bole, visible between whorls.
      const root = trunk.positions.length / 3
      const width = height * 0.011
      trunk.positions.push(...limb(-width, 0, 0), ...limb(width, 0, 0), ...limb(0, height, 0))
      for (let j = 0; j < 3; j++) trunk.normals.push(-sin, 0, -cos)
      trunk.indices.push(root, root + 2, root + 1)

      // Rotate each limb about the trunk by roughly the golden angle.
      // Needles fall away from the branch ridge in a ragged fan.
      for (let j = 0; j < boughs; j++) {
        const t = (j + rand() * 0.75) / boughs
        const base = tips === 2 ? 0.39 : 0.29
        const top = height * (base + (1 - base) * t)
        const angle = rotation + j * 2.4 + rand() * 0.72
        const length = spread * Math.pow(1 - t, 0.72) * (0.62 + 0.57 * rand())
        const reach = length * Math.cos(angle)
        const depth = length * Math.sin(angle)
        const sag = length * (0.2 + rand() * 0.46) - 0.11 * t
        const fall = height * (0.083 + rand() * 0.064) * (1 - t * 0.77)
        const sun = rand()
        const frost = chill * t > sun + 0.045 && t > 0.32
        const needles = shades[Math.floor(rand() * 2.5 + t + chill)]
        const color = frost && t > 0.71 && sun < 0.32 ? (t > 0.87 ? 0xc7d8e1 : 0x809d9f) : needles
        const { positions, normals, indices } = batch(color)
        const start = positions.length / 3
        const side = reach < 0 ? -1 : 1
        const normal = new T.Vector3(side * (0.22 + rand() * 0.56), 0.32, -0.58).normalize()
        const put = (f, drop, offset) => {
          positions.push(...limb(reach * f + offset, top - sag * f - drop, depth * f))
          normals.push(
            cos * normal.x + sin * normal.z,
            normal.y + rand() * 0.54 - drop / fall,
            -sin * normal.x + cos * normal.z,
          )
        }
        put(0, -fall * 0.42, 0)
        put(0.39, -fall * 0.12, 0)
        put(1.19, fall * 0.28, side * 0.1)
        put(0.76, fall * 0.14, 0)
        for (let b = 0; b < tips; b++) {
          const f = 0.92 - ((b + 0.19) * 0.86) / tips
          const tail = (0.38 + rand() * 0.6) * (1.3 - 0.5 * f)
          put(f, fall * tail, side * fall * (0.065 + rand() * 0.24))
          put(f - 0.48 / tips, fall * (0.07 + rand() * 0.22), 0)
        }
        put(0, fall * 0.73, 0)
        const end = positions.length / 3
        for (let vertex = start + 2; vertex < end; vertex++) {
          const next = vertex === end - 1 ? start : vertex + 1
          if (side > 0) indices.push(start + 1, vertex, next)
          else indices.push(start + 1, next, vertex)
        }
        // Uneven combs break up the longer exposed edges. A light upper
        // ridge catches snow without turning whole branches white.
        if (frost) {
          const tip = batch(rand() < 0.65 ? 0xdce6e8 : 0x98b4bb)
          const ix = tip.positions.length / 3
          const spray = (f, drop, out) => {
            tip.positions.push(
              ...limb(
                reach * f + side * out * fall,
                top - sag * f + drop * fall,
                depth * f + 0.098,
              ),
            )
            tip.normals.push(-sin, 0.8 + drop, -cos)
          }
          spray(0.04, 0.17, 0)
          spray(0.34, 0.56, 0)
          spray(0.74, 0.015, 0)
          spray(1.12, -0.15, 0.036)
          if (side > 0) tip.indices.push(ix, ix + 1, ix + 2, ix + 2, ix + 1, ix + 3)
          else tip.indices.push(ix, ix + 2, ix + 1, ix + 2, ix + 3, ix + 1)
        }
      }
    }
  }
  for (const [color, { positions, normals, indices }] of batches) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    geometry.normalizeNormals()
    geometry.setIndex(indices)
    add(geometry, 0, 0, 0, 1, 1, 1, color, 'far')
  }
}
