import * as T from './three.js'

// Keep the large opaque batches spatially local. Each original triangle
// belongs to exactly one section. Bounds include all three vertices even
// for a long beam or rail spanning several sections.
export function sections(group, map) {
  const point = new T.Vector3()
  for (const mesh of [...group.children]) {
    const g = mesh.geometry
    if (
      !mesh.userData.staticBatch ||
      mesh.material.transparent ||
      !g.index ||
      g.index.count < 90000
    )
      continue
    const xyz = g.attributes.position.array,
      ids = g.index.array
    const regions = Array.from({ length: 12 }, () => [])
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i] * 3,
        b = ids[i + 1] * 3,
        c = ids[i + 2] * 3
      const x = Math.floor(1.5 + (xyz[a] + xyz[b] + xyz[c]) / map.width)
      const z = Math.floor(2 + ((xyz[a + 2] + xyz[b + 2] + xyz[c + 2]) * 4) / (map.depth * 3))
      regions[Math.max(0, Math.min(2, x)) + 3 * Math.max(0, Math.min(3, z))].push(
        ids[i],
        ids[i + 1],
        ids[i + 2],
      )
    }
    for (const indices of regions) {
      if (!indices.length) continue
      const part = new T.BufferGeometry()
      for (const [key, attr] of Object.entries(g.attributes)) part.setAttribute(key, attr)
      part.setIndex(indices)
      const bounds = (part.boundingBox = new T.Box3())
      for (const i of indices) bounds.expandByPoint(point.fromArray(xyz, i * 3))
      part.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
      const chunk = new T.Mesh(part, mesh.material)
      chunk.name = mesh.name
      chunk.userData.staticBatch = true
      chunk.castShadow = mesh.castShadow
      chunk.receiveShadow = mesh.receiveShadow
      group.add(chunk)
    }
    group.remove(mesh)
    g.dispose()
  }
}
