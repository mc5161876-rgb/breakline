// Both ships have walkable rooms at several heights. Dimension a run from
// edge to edge so doors, decks and stair landings meet at exact seams.
// Turning the coordinate frame also turns the ladder's mount direction.
const floorMaterials = new Set([
  'sunfloor',
  'tread',
  'pool',
  'cargo',
  'crane',
  'jib',
  'serviceLevel',
  'walkway',
])
export function shipLayout() {
  const boxes = [],
    ladders = [],
    panels = []
  function frame(s = 1) {
    function solid(x0, z0, x1, z1, y, top, material, props) {
      const b = {
        x: (s * (x0 + x1)) / 2,
        z: (s * (z0 + z1)) / 2,
        w: x1 - x0,
        d: z1 - z0,
        y,
        h: top - y,
        material,
        ...props,
      }
      if (floorMaterials.has(material)) b.walkable = true
      boxes.push(b)
      return b
    }
    function centered(x, z, w, d, h, material, y = 0) {
      return solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + h, material)
    }
    function ladder(x, z, dx, dz, top, name, bottom = 0) {
      ladders.push({ x: s * x, z: s * z, dx: s * dx, dz: s * dz, bottom, top, name })
    }
    function shutter(x, z, w, d, y, h, type) {
      panels.push({ x: s * x, z: s * z, w, d, y, h, ...(type === 'glass' ? { glass: true } : {}) })
    }
    function stairs(x, z, w, run, y, top, count) {
      const rise = (top - y) / count
      for (let i = 0; i < count; i++) {
        const a = z + (run * i) / count,
          b = z + (run * (i + 1)) / count
        solid(
          x - w / 2,
          Math.min(a, b),
          x + w / 2,
          Math.max(a, b),
          y,
          y + (i + 1) * rise,
          'tread',
          { step: true, dx: 0, dz: s * Math.sign(run) },
        )
      }
    }
    return { solid, centered, ladder, shutter, stairs }
  }
  return { boxes, ladders, panels, frame }
}
