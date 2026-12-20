// Conservative horizontal bins for feet, ceilings and stairs. Index all
// heights together, including every breakable panel. A room's health is
// checked by the solver, so opening a path cannot affect another match.
const cell = 2.5
export function collisionCells(map, radius) {
  const solids = map.obstacles ?? map.boxes
  const w = Math.ceil(map.width / cell)
  const h = Math.ceil(map.depth / cell)
  const columns = Array.from({ length: w * h }, () => [])
  const all = []
  const xCell = (x) => Math.floor((x + map.width / 2) / cell)
  const zCell = (z) => Math.floor((z + map.depth / 2) / cell)
  const pad = radius + 1e-6
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i]
    const left = Math.max(0, xCell(b.x - b.w / 2 - pad))
    const right = Math.min(w - 1, xCell(b.x + b.w / 2 + pad))
    const top = Math.max(0, zCell(b.z - b.d / 2 - pad))
    const bottom = Math.min(h - 1, zCell(b.z + b.d / 2 + pad))
    for (let z = top; z <= bottom; z++)
      for (let x = left; x <= right; x++) columns[z * w + x].push(i)
    all.push(i)
  }
  return (x, z) => {
    const col = xCell(x),
      row = zCell(z)
    if (col >= 0 && col < w && row >= 0 && row < h) return columns[row * w + col]
    return all
  }
}

// Static shot blockers include separate window frames on Vault. Split a
// copy along the longest axis so room geometry never changes order.
// Bounds are a conservative test only, even on the ridgeline rock meshes.
function subtree(boxes) {
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity
  let x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity
  for (const b of boxes) {
    x0 = Math.min(x0, b.x - b.w / 2)
    x1 = Math.max(x1, b.x + b.w / 2)
    y0 = Math.min(y0, b.y)
    y1 = Math.max(y1, b.y + b.h)
    z0 = Math.min(z0, b.z - b.d / 2)
    z1 = Math.max(z1, b.z + b.d / 2)
  }
  const pad = 1e-6
  const w = x1 - x0 + pad * 2,
    d = z1 - z0 + pad * 2,
    h = y1 - y0 + pad * 2
  const node = { x: (x0 + x1) / 2, y: y0 - pad, z: (z0 + z1) / 2, w, h, d }
  if (boxes.length <= 7) node.boxes = boxes
  else {
    const axis = w >= h && w >= d ? 'x' : d >= h ? 'z' : 'y'
    boxes.sort((a, b) => a[axis] - b[axis])
    const half = boxes.length >> 1
    node.left = subtree(boxes.slice(0, half))
    node.right = subtree(boxes.slice(half))
  }
  return node
}

const trees = new WeakMap()
export function sightTree(boxes) {
  let tree = trees.get(boxes)
  if (!tree) {
    tree = subtree(boxes.slice())
    trees.set(boxes, tree)
  }
  return tree
}
