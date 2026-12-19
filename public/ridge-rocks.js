import * as T from './three.js'
import { outcrop } from './outcrop.js'
import { ridgeHeight } from './ridgeline.js'

export function boulder({ add }, b) {
  const { points, indices, joints } = outcrop(b)
  const colors = []
  const rock = new T.Color(0x908c85),
    moss = new T.Color(0x788039),
    tint = new T.Color()
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2]
    const strata = Math.sin(1.6 * x - 1.35 * z + y * 3.4) + 0.5 * Math.cos(x * 6 - z * 9 + y * 8)
    const clear = Math.min(1, Math.max(0, (y - ridgeHeight(x, z)) / 0.48))
    tint.copy(rock).lerp(moss, 0.34 * Math.max(0, strata - 0.15))
    tint.multiplyScalar(
      (0.93 + 0.105 * strata) * (0.48 + 0.52 * clear) * (1 - 0.66 * joints[i / 3]),
    )
    colors.push(tint.r, tint.g, tint.b)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  add(g, 0, 0, 0, 1, 1, 1, 0xffffff, 'granite')
}
