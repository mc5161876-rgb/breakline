import { ridgeRoutes } from './ridgeline-routes.js'

// A 2 m triangulated survey. The west face falls sharply into the saddle,
// while the long north and south approaches are gentle enough to run up.
const halfX = 26,
  halfZ = 34,
  step = 2
const row = halfX + 1
const survey = []
for (let z = -halfZ; z <= halfZ; z += step)
  for (let x = -halfX; x <= halfX; x += step) {
    const west =
      8.4 -
      Math.hypot(
        Math.max(0, Math.abs(x + 16) - 3) * (x > -16 ? 0.99 : 0.47),
        Math.max(0, Math.abs(z + 2) - 3) * 0.52,
      )
    const east =
      5.6 -
      Math.hypot(Math.max(0, Math.abs(x - 14) - 2) * 0.51, Math.max(0, Math.abs(z - 6) - 3) * 0.47)
    const spur = 3.7 - Math.hypot(x - 18, z + 10) * 0.36
    // Keep the saddle level between the lodge exits so the east ridge
    // doesn't slow the south approach. The main ascent still reaches 5.6 m.
    const creekBank = Math.max(0, (x - 4) * 0.58)
    survey.push(Math.max(0, west, Math.min(east, creekBank), spur))
  }

// Cell diagonal always joins the two opposite equal-sum corners of
// the rendered triangle pair. Both halves are linear, including the seam.
export function ridgeHeight(x, z) {
  const u = Math.max(0, Math.min(halfX, (x + halfX) / step))
  const v = Math.max(0, Math.min(halfZ, (z + halfZ) / step))
  const i = Math.min(halfX - 1, Math.floor(u))
  const j = Math.min(halfZ - 1, Math.floor(v))
  const t = j * row + i
  const a = u - i,
    b = v - j
  if (a + b <= 1) return survey[t] * (1 - a - b) + survey[t + 1] * a + survey[t + row] * b
  return survey[t + row + 1] * (a + b - 1) + survey[t + 1] * (1 - b) + survey[t + row] * (1 - a)
}

// March to the next tile edge or diagonal, interpolating the exact contact
// inside a face. This visits only triangles along the ray, including shallow
// grazing shots where fixed time steps can miss a ridge.
function nextEdge(coord, speed) {
  if (!speed) return Infinity
  const axis = (coord * Math.sign(speed)) / step
  return ((Math.floor(axis) + 1 - axis) * step) / Math.abs(speed)
}
export function ridgeTrace([x, y, z], [dx, dy, dz], limit) {
  if (y > 8.4 && dy >= 0) return limit
  let start = 0,
    gap = y - ridgeHeight(x, z)
  if (gap <= 0) return 0
  let tx = nextEdge(x, dx),
    tz = nextEdge(z, dz),
    diag = nextEdge(x + z, dx + dz)
  const sx = step / Math.abs(dx),
    sz = step / Math.abs(dz),
    sd = step / Math.abs(dx + dz)
  while (start < limit) {
    const end = Math.min(tx, tz, diag, limit)
    const next = y + end * dy - ridgeHeight(x + end * dx, z + end * dz)
    if (next <= 0) return start + ((end - start) * gap) / (gap - next)
    if (tx === end) tx += sx
    if (tz === end) tz += sz
    if (diag === end) diag += sd
    gap = next
    start = end
  }
  return limit
}

export function ridgeline() {
  const boxes = []
  const box = (x, z, w, d, h, material) => boxes.push({ x, z, w, d, h, y: 0, material })
  for (const s of [1, -1]) {
    box(0, s * 34.3, 53.2, 0.6, 4.3, 'boundary')
    // The creek face is low while the west rim runs beside the upper
    // slope. Both leave over 2.7 m above the highest adjacent terrain.
    box(s * 26.3, 0, 0.6, 68, s > 0 ? 3.66 : 8, 'boundary')
    box(3.5 * s, 25 * s, 2.5, 2, 1.06, 'pale')
    box(-8.9 * s, 27 * s, 2.75, 2.55, 1.08, 'pale')
    box(12.3 * s, 28 * s, 2.75, 2.75, 1.1, 'pale')
    box(-16 * s, 26 * s, 5.2, 3.2, 2.95, 'logs')
    box(7.1 * s, 17 * s, 3.6, 4, 3.3, 'rock')
    box(-2.85 * s, 4.5 * s, 3.6, 3.1, 2.7, 'rock')
    // Stagger timber stacks across the two approach lanes. The first
    // exchange happens below the ridge, clear of the lodge windows.
    box(1.28 * s, 10.87 * s, 3.72, 2.28, 2.28, 'logs')
  }
  box(-13, -9, 3.3, 3.4, 8.55, 'rock')
  box(-14.8, 6, 3.5, 3, 8.65, 'rock')
  box(15, 8, 2.85, 2.1, 7.2, 'rock')
  box(11, 1, 2.2, 3, 6.3, 'rock')
  box(19, -8, 3.85, 3.55, 6.08, 'rock')
  box(4, -10, 3, 3.2, 2.63, 'logs')
  box(-6, 11.4, 3.25, 2.3, 2.3, 'logs')
  return ridgeRoutes({
    id: 'ridgeline',
    name: 'Ridgeline',
    terrain: true,
    width: 52,
    depth: 68,
    spawnX: 2.8,
    spawnZ: 30.5,
    dummyZ: 23.4,
    boxes,
    deck: { inner: 26, outer: 26, flat: 2, end: 3, top: 0 },
  })
}
