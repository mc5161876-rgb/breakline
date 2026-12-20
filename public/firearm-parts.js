import * as T from './three.js'

// Bake each rigid part into one draw. Replays and the other player's rig
// share these buffers, but keep their own pose while switching cameras.
export function part(name, material, design) {
  const positions = [],
    colors = [],
    normals = []
  const color = new T.Color()
  function add(shape, tint, x, y, z) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const { position, normal } = g.attributes
    color.setHex(tint)
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      // Soft edge falloff and fine brushed variation on the broad flats.
      const v = position.getY(i) + y
      const tintScale = 0.85 + 0.13 * Math.cos((v - 0.15) * 10)
      colors.push(color.r * tintScale, color.g * tintScale, color.b * tintScale)
    }
  }
  const box = (tint, x, y, z, w, h, d, tilt = 0) =>
    add(new T.BoxGeometry(w, h, d).rotateX(tilt), tint, x, y, z)
  const pin = (tint, x, y, z, r, h, side = false) =>
    add(
      new T.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).rotateY(side ? Math.PI / 2 : 0),
      tint,
      x,
      y,
      z,
    )
  function profile(tint, x, width, points, bevel = 0.009) {
    const outline = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(outline, {
      depth: width - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      bevelEnabled: !!bevel,
    })
    g.translate(0, 0, bevel - width / 2).rotateY(Math.PI / 2)
    add(g, tint, x, 0, 0)
  }
  function section(tint, front, back, outline, bevel = 0.009) {
    const g = new T.ExtrudeGeometry(new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))), {
      depth: back - front - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    add(g, tint, 0, 0, front + bevel)
  }
  design(box, pin, profile, section, add)
  const g = new T.BufferGeometry()
  for (const [key, values] of [
    ['position', positions],
    ['color', colors],
    ['normal', normals],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  const mesh = new T.Mesh(g, material)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
