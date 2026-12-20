import { coverHeight, structure } from './structures.js'

// Trauma hall links a surgical suite on the west to the cold store in the east.
export function blackout() {
  const width = 36,
    depth = 48,
    height = 5.25,
    boxes = []
  const box = (x, z, w, d, h, material, y = 0) => boxes.push({ x, z, w, d, h, material, y })
  const wall = (l, a, r, b, mat = 'wall') =>
    box((l + r) / 2, (a + b) / 2, r - l, b - a, height, mat)
  wall(-18.5, -24.5, 18.5, -24, 'north')
  wall(-18.5, 24, 18.5, 24.5, 'south')
  wall(-18.5, -24, -18, 24)
  wall(18, -24, 18.5, 24)
  box(0, 0, width, depth, 0.12, 'ceiling', height)

  // Triage and evacuation wings, four entrances to each spawn.
  for (const s of [-1, 1]) {
    const z = s * 12
    box(0, z, 9, 0.56, height, 'triage')
    box(-9.4, z, 3.6, 0.56, height, 'wall')
    box(9.4, z, 3.6, 0.56, height, 'wall')
    box(-16.4, z, 3.2, 0.56, height, 'wall')
    box(16.4, z, 3.2, 0.56, height, 'wall')
  }
  wall(-9.2, -11.72, -8.64, -8.2)
  wall(-9.2, -4.7, -8.64, 1.65)
  wall(-9.2, 5.1, -8.64, 11.72)
  wall(8.64, -2.35, 9.2, 3.3)
  wall(-18, -6.9, -14.1, -6.34)
  wall(-13.35, 7.15, -9.2, 7.71)
  wall(14.4, 7.95, 18, 8.51)
  wall(9.2, -7.85, 12.8, -7.29)
  box(16.95, 0, 2.1, 11.8, 3.55, 'morgue')
  box(-13, -0.85, 1.36, 2.86, 1.13, 'table')
  box(-16.96, 3.56, 2.08, 3.1, 2.24, 'locker')
  box(11.5, 0.5, 1.18, 2.68, 1.32, 'bed')
  box(-3.62, 3.65, 1.14, 1.14, height, 'pillar')
  box(3.5, -3.3, 1.14, 1.14, height, 'pillar')
  box(-1.4, 3.65, 3.3, 1.14, coverHeight, 'bed')
  box(1.26, -3.3, 3.34, 1.14, coverHeight, 'bed')
  box(-3.85, -3.8, 1.12, 2.68, 2.24, 'locker')
  box(3.49, 4.64, 1.16, 2.6, 2.24, 'locker')
  box(-9.1, 17.2, 1.14, 2.85, 1.32, 'bed')
  box(8.75, -18.7, 3.15, 1.1, 1.32, 'bed')
  box(-14.8, 18, 2.1, 3.8, 2.24, 'locker')
  box(15.4, -16.65, 2.1, 3.8, 2.24, 'locker')
  for (const [x, z] of [
    [10, 17],
    [-10, -16.9],
    [1.45, 8.55],
    [-1.6, -8.5],
    [-11.45, -4.4],
    [11.45, 4.7],
  ])
    box(x, z, 2.1, 1.95, 1.06, 'pale')
  const map = {
    id: 'blackout',
    name: 'Blackout',
    interior: true,
    width,
    depth,
    boxes,
    deck: { inner: width / 2, outer: width / 2, flat: 2, end: 3, top: 0 },
    spawnX: 1.15,
    spawnZ: 21.5,
    dummyZ: 16.05,
  }
  observation(map)
  // The mortuary has a service entrance and a shuttered collection
  // counter. One is a second return into the ward, one is an angle
  // from behind cover. Keep the wall behind the armour intact.
  const { wall: partition } = structure(map)
  partition(
    'z',
    8.92,
    -11.72,
    -5.5,
    0,
    height,
    'porcelain',
    [[-10.86, -8.48, 1.06, 2.39, true]],
    0.56,
  )
  partition('z', 8.92, 6.8, 11.72, 0, height, 'porcelain', [[8.86, 11.24, 0, 2.48, true]], 0.56)
  return map
}

// The gallery straddles both of the operating theatre's former doorways.
// One bay is in quarantine. Breaking a single vertical stack of slats opens
// that shortcut while the other bay always has a clear drop to the theatre.
function observation(map) {
  const { plate, wall, ladder, solid } = structure(map)
  const y = 2.53
  plate(-7.37, 0, 2.54, 18.3, y, 'steel')
  wall('z', -6.21, -9.15, 9.15, y, 5.25, 'porcelain', [
    [-7.7, -4.26, 3.28, 4.77],
    [-2.72, -0.34, y, 4.86, true],
    [1.41, 4.92, 3.18, 4.77],
    [6.01, 7.72, 3.36, 4.77, true],
  ])
  for (const s of [-1, 1]) {
    ladder(-7.35, s * 9.15, 0, -s, 0, y, s < 0 ? 'North observation' : 'South observation')
    solid(-8.52, s * 8.58, 0.24, 1.14, y, 5.25, 'teal', 'post')
    solid(-6.05, 12 * s, 3.1, 0.56, 2.27, 5.25, 'porcelain', 'edge')
    // A low duct carries each ward's number above the observation walk.
    // It leaves 2.24 m clear while stopping a jump at its underside.
    solid(-7.48, 4.7 * s, 2.32, 0.204, 4.77, 5.25, 'teal', 'edge')
  }
  plate(-10.17, -7.08, 3.06, 1.92, y, 'steel')
  plate(-10.17, 3.42, 3.06, 2.8, y, 'steel')
  wall('z', -8.78, -8.2, -4.7, y, 5.25, 'teal', [[-8.02, -6.14, y, 4.89, true]])
  wall('z', -8.78, 1.65, 5.1, y, 5.25, 'teal', [[2.06, 4.78, y, 4.89]])
  for (const z of [-7.08, 3.42]) {
    ladder(-11.7, z, 1, 0, 0, y, z < 0 ? 'Isolation bay' : 'Theatre gallery')
    solid(-10.45, z < 0 ? -7.92 : 4.7, 2.5, 0.24, y, 3.29, 'teal', 'edge')
  }
}
