import * as T from './three.js'

// From the higher ladders and the survey camera the near tree line no
// longer hides the ground. Join the arenas to the existing distant ridges.
// The geometry sits outside or below playable ground and is batched with
// the scenery already in the shot.
const land = {
  mercato: 0xa97d4c,
  highline: 0xb7cbdc,
  summit: 0xa9c2d3,
  noel: 0xb3c2cc,
  canopy: 0x426c37,
  ridgeline: 0x46562d,
}
export function perimeter(k, map) {
  const { id, width, depth } = map
  if (id === 'breakwater' || id === 'spillway') {
    const pump = id === 'spillway'
    k.box(0, -0.82, 0, 310, 0.14, 310, pump ? 0x287c94 : 0x23546a, 'sea')
    if (pump) {
      for (const s of [-1, 1]) {
        k.local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
          k.box(0, -0.62, 23, 30, 1.24, 8.3, 0x807f75, 'cast')
          k.box(0, 0.033, 27.09, 30, 0.22, 0.21, 0x616663, 'steel')
          for (let i = -13; i <= 13; i += 2.6) {
            k.box(i, -0.21, 27.3, 0.46, 1.25, 0.41, 0x2b353b, 'steel')
            k.box(i, 0.45, 27.3, 0.44, 0.09, 0.44, 0xc7bbb2)
          }
          k.box(7, 0.03, 25.92, 13.5, 0.09, 0.73, 0x88949b, 'cast')
          k.box(-7, 0.03, 25.92, 12, 0.09, 0.73, 0x88949b, 'cast')
          for (const x of [-7, 7])
            for (let j = -2; j <= 2; j++)
              k.box(x + j * 2, 0.081, 25.92, 0.062, 0.015, 0.76, 0xe1b33d)
        })
      }
    }
    return
  }
  if (!land[id]) return
  const m = new T.PlaneGeometry(274, 274, 48, 48)
  m.rotateX(-Math.PI / 2)
  const a = m.attributes.position
  const color = new T.Color(),
    rgb = []
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      z = a.getZ(i)
    const relief = T.MathUtils.smoothstep(
      Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2),
      8,
      32,
    )
    const contour = Math.sin(0.11 * x + 0.18 * z) + 0.45 * Math.cos(0.22 * z - 0.41 * x)
    a.setY(i, -0.27 + relief * (1.86 + 1.31 * contour))
    color.set(land[id]).multiplyScalar(0.77 + 0.115 * contour + 0.069 * Math.cos(5 * x - 2 * z))
    rgb.push(color.r, color.g, color.b)
  }
  m.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  m.computeVertexNormals()
  k.add(m, 0, 0, 0, 1, 1, 1, 0xffffff, 'far')
  m.dispose()
}
