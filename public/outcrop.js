import { ridgeHeight } from './ridgeline.js'

// The rectangle only bounds the broad phase. Bullets, grenade arcs, boots and
// the renderer all use the same outcrop, including the cuts along the crown.
const cache = new WeakMap()
export function outcrop(b) {
  if (cache.has(b)) return cache.get(b)
  const points = [],
    indices = [],
    joints = []
  function spur(x, z, w, d, h, fragment) {
    const offset = points.length / 3
    const first = indices.length
    let seed = Math.round(x * 19137 + z * 2037)
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
    const phase = random() * Math.PI * 2
    const { sin, cos } = Math
    const sides = fragment ? 12 : 24
    const profile = Array.from({ length: sides }, (_, s) => {
      const angle = ((s + 0.44 * random()) * 2 * Math.PI) / sides
      const r =
        0.92 + 0.065 * sin(3 * angle + phase) + 0.052 * cos(5 * angle - phase) + 0.07 * random()
      return [angle, r]
    })
    const rise = h - ridgeHeight(x, z)
    const height = fragment
      ? Math.min(1.7, Math.max(0.42, rise + 0.31))
      : Math.max(1.55, Math.min(rise + 0.55, 3.8))
    const tilt = random() * Math.PI * 2
    const drift = 0.19 + random() * 0.16
    // A tilted crown, two staggered fractures and a broad buried root.
    const layers = [
      [0, 0.92],
      [0.23, 1],
      [0.4, 0.99],
      [0.44, 0.94],
      [0.46, 0.99],
      [0.62, 0.94],
      [0.75, 0.85],
      [0.78, 0.79],
      [0.8, 0.81],
      [0.9, 0.65],
      [0.945, 0.49],
      [0.98, 0.28],
    ]
    for (const [i, [top, width]] of layers.entries()) {
      for (let s = 0; s < sides; s++) {
        const [a, r] = profile[s]
        const bend = cos(a - tilt)
        const crown = top ** 3
        const ridges = sin(a * 3 + phase + top * 4)
        const crack = i === 3 || i === 7 ? Math.max(0, sin(phase + a * 2 + i)) : 0
        const radial =
          width * r * (1 + 0.065 * sin(top * 8 + phase + a * 2) + 0.034 * (random() - 0.5)) -
          0.045 * crack
        const u = radial * cos(a) + drift * crown * cos(tilt)
        const v = radial * sin(a) + drift * crown * sin(tilt)
        const px = x + w * 0.5 * Math.tanh(u * 1.06) * 1.19
        const pz = z + d * 0.5 * Math.tanh(v * 1.06) * 1.19
        const slope = 0.125 * bend + 0.048 * ridges + 0.018 * sin(a * 6 + phase)
        const y = !i ? -0.22 : h - height * (1 - top - Math.min(0.12, 1 - top) * slope * 4.7)
        points.push(px, y, pz)
        joints.push(crack)
        if (i) {
          const j = i * sides + s,
            k = i * sides + ((s + 1) % sides)
          indices.push(j - sides, j, k, k, k - sides, j - sides)
        }
      }
    }
    const last = points.length / 3 - offset
    points.push(x + drift * cos(tilt) * w * 0.5, h, z + drift * sin(tilt) * d * 0.5)
    joints.push(0)
    for (let i = 0; i < sides; i++)
      indices.push(last - sides + i, last, last - sides + ((i + 1) % sides))
    for (let n = first; n < indices.length; n++) indices[n] += offset
  }
  spur(b.x, b.z, b.w, b.d, b.h, false)
  // Fallen flakes cluster along one side. Each lies inside the original
  // broad-phase bounds and participates in the same triangle tests.
  const start = b.x * 19.37 + b.z * 4.43
  for (let i = 0; i < 3; i++) {
    const angle = start + i * 1.93
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const w = b.w * (0.42 - 0.062 * i),
      d = b.d * (0.45 - 0.062 * i)
    const x = b.x + u * (b.w - w) * 0.49,
      z = b.z + v * (b.d - d) * 0.49
    const base = ridgeHeight(x, z)
    const h = base + (b.h - base) * (0.44 - 0.102 * i + 0.14 * Math.sin(start * 4 + i))
    if (h > base + 0.17) spur(x, z, w, d, h, true)
  }
  const triangles = []
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const ax = points[a],
      ay = points[a + 1],
      az = points[a + 2]
    const ux = points[b] - ax,
      uy = points[b + 1] - ay,
      uz = points[b + 2] - az
    const vx = points[c] - ax,
      vy = points[c + 1] - ay,
      vz = points[c + 2] - az
    triangles.push(
      ax,
      ay,
      az,
      ux,
      uy,
      uz,
      vx,
      vy,
      vz,
      uy * vz - uz * vy,
      uz * vx - ux * vz,
      ux * vy - uy * vx,
    )
  }
  const shape = { points, indices, joints, triangles: new Float64Array(triangles) }
  cache.set(b, shape)
  return shape
}

export function hitRock(b, [ox, oy, oz], [dx, dy, dz]) {
  const a = outcrop(b).triangles
  let nearest = Infinity
  for (let i = 0; i < a.length; i += 12) {
    const nx = a[i + 9],
      ny = a[i + 10],
      nz = a[i + 11]
    const det = dx * nx + dy * ny + dz * nz
    if (Math.abs(det) < 1e-10) continue
    const x = a[i] - ox,
      y = a[i + 1] - oy,
      z = a[i + 2] - oz
    const dist = (x * nx + y * ny + z * nz) / det
    if (dist < 0 || dist >= nearest) continue
    const rx = y * dz - z * dy,
      ry = z * dx - x * dz,
      rz = x * dy - y * dx
    const u = (rx * a[i + 6] + ry * a[i + 7] + rz * a[i + 8]) / det
    if (u < -1e-8 || u > 1.00000001) continue
    const v = -(rx * a[i + 3] + ry * a[i + 4] + rz * a[i + 5]) / det
    if (v >= -1e-8 && u + v <= 1.00000001) nearest = dist
  }
  return nearest
}

const down = [0, -1, 0]
export function rockSupport(b, x, z, radius = 0) {
  const a = Math.atan2(b.z - z, b.x - x)
  let y = -Infinity
  for (const angle of [a, a - 0.72, a + 0.72]) {
    const top = b.h + 0.1
    const distance = hitRock(
      b,
      [x + radius * Math.cos(angle), top, z + radius * Math.sin(angle)],
      down,
    )
    y = Math.max(y, top - distance)
    if (!radius) break
  }
  return y
}
