import { structure } from './structures.js'

// Two sheltered arrivals feed a central square and a pair of alleys.
// Keep the dummy sweep and the approach to the armor clear in both directions.
export function noel() {
  const width = 32,
    depth = 42,
    boxes = []
  function box(x, z, w, d, h, material, y = 0) {
    boxes.push({ x, z, w, d, h, material, y })
  }
  for (const s of [-1, 1]) {
    box(0, s * 21.3, 33.2, 0.6, 8, 'chalet')
    box(s * 16.3, 0, 0.6, 42, 8, 'chalet')
    box(0, s * 9.85, 7.4, 2.7, 3.45, 'kiosk')
    box(s * 8.1, s * 15.55, 3.8, 2.25, 2.25, 'logs')
    box(-s * 10, s * 13.2, 4.8, 2.6, 3.4, 'kiosk')
    box(s * 8.55, s * 7.35, 2.65, 4.5, 3.65, 'kiosk')
    box(-s * 8.35, s * 5.4, 3.2, 1.75, 2.3, 'logs')
    box(s * 12.2, s * 2.35, 3.4, 2.35, 3.35, 'kiosk')
    box(s * 5.25, s * 10.2, 1.8, 1.7, 1.07, 'pale')
    box(s * 1.6, s * 4.65, 1.95, 1.6, 1.06, 'pale')
    box(-s * 13, s * 7.2, 1.8, 2.2, 1.08, 'pale')
    box(-s * 10.75, s * 16.85, 2.65, 1.6, 1.08, 'pale')
  }
  // The gift plinth and widening lower branches shelter the approach.
  box(4.7, 0, 3.1, 3.1, 2.08, 'fir')
  box(4.7, 0, 2.15, 2.15, 2.72, 'crown', 2.08)
  box(4.7, 0, 1.46, 1.46, 2.35, 'crown', 4.8)
  box(4.7, 0, 0.8, 0.8, 3.47, 'crown', 7.15)
  const map = {
    id: 'noel',
    name: 'Noël',
    width,
    depth,
    boxes,
    deck: { inner: 16, outer: 16, flat: 2, end: 3, top: 0 },
    spawnX: 1.15,
    spawnZ: 18.5,
    dummyZ: 12.8,
  }
  railway(map)
  giftShop(map)
  return map
}

// Cross behind the gift counter through the staggered side doors. The
// service hatch faces the square. Opening it reveals the armour and can
// also give away a position inside the shop.
function giftShop(map) {
  const { wall, plate, solid } = structure(map)
  const left = -6.675,
    right = -3.125,
    eave = 3.076
  wall('x', 1.475, left, right, 0, eave, 'spruce', [[-6.23, -4.47, 0, 2.363]], 0.2)
  wall('x', -1.475, left, right, 0, eave, 'spruce', [[-5.52, -3.66, 0, 2.363]], 0.2)
  wall('z', left + 0.1, -1.375, 1.375, 0, eave, 'timber', [[-0.915, 0.887, 1.18, 2.24]], 0.2)
  wall('z', right - 0.1, -1.375, 1.375, 0, eave, 'oxide', [[-1.076, 1.076, 1.06, 2.44, true]], 0.2)
  solid(-3.616, 0, 0.582, 2.24, 0, 1.06, 'walnut', 'edge')
  plate(-4.9, 0, 3.55, 3.15, 3.297, 'walnut', 3.297 - eave)
}

// A giant toy train on the west side of the square. Cross the carriage,
// peek through its windows or drop back between the stalls from the door.
function railway(map) {
  const { solid, plate, ladder, wall } = structure(map)
  const y = 4.66
  plate(-9.08, 0, 3.4, 15.84, y, 'timber')
  plate(-11.8, 6.82, 2.04, 2.2, y, 'timber')
  ladder(-10.78, -6.64, 1, 0, 0, y, 'Parcel platform')
  ladder(-7.38, 2.55, -1, 0, 0, y, 'Carriage door')

  // Twenty parcels become one continuous flight. Full-height risers keep
  // feet and sightlines consistent with the stack at the side of the stairs.
  const tread = (5.72 - 0.16) / 20
  for (let i = 1; i <= 20; i++) {
    const top = (y * i) / 20
    solid(
      -11.8,
      0.16 + (i - 0.5) * tread,
      1.96,
      tread,
      0,
      top,
      i % 2 ? 'spruce' : 'oxide',
      'tread',
      { step: true, walkable: true, dx: 0, dz: 1, parcel: i },
    )
  }
  for (const s of [-1, 1]) {
    solid(-9.08, s * 7.8, 3.4, 0.24, y, 6.93, 'spruce', 'edge')
    solid(-7.48, s * 5.69, 0.2, 3.98, y, 5.03, 'spruce', 'edge')
    solid(-7.415, s * 6 - 0.555, 0.07, 0.07, 5.03, 8.25, 'safety', 'edge')
    // Trestles bear on the kiosk roof to the north and the stacked logs to
    // the south. The outer faces line up with the supports on the ground.
    for (const x of [-9.3, -7.95])
      solid(x, s < 0 ? -6.84 : 5.38, 0.29, 0.42, s < 0 ? 3.65 : 2.3, y - 0.24, 'walnut', 'post')
  }
  solid(-11.8, 7.8, 2.04, 0.24, y, 6.93, 'spruce', 'edge')
  solid(-10.68, 1.75, 0.2, 5.34, 0, y, 'spruce', 'edge')
  for (const s of [-1, 1]) {
    solid(-7.86, s < 0 ? -10.23 : 11.33, 0.28, 1.28, 0, 2.44, 'walnut', 'post')
    solid(-5.85, s * 10.72, 4.3, 0.3, 2.44, 3.45, 'spruce', 'edge')
    solid(-4.5, s * 10.72, 7, 0.3, 3.45, 5.04, 'spruce', 'edge')
  }
  // Boiler, cab and funnel occupy the east half of the engine.
  solid(-8.24, -4.93, 1.28, 3.14, y, 5.88, 'oxide', 'edge')
  solid(-8.24, -3.85, 1.28, 0.98, 5.88, 6.92, 'spruce', 'edge')
  solid(-8.24, -5.95, 0.58, 0.58, 5.88, 7.03, 'oxide', 'edge')
  solid(-8.04, 4.79, 1.18, 1.42, y, 5.83, 'oxide', 'edge', { ribbon: 1 })
  solid(-8.14, 6.35, 1.31, 1.38, y, 6.28, 'spruce', 'edge', { ribbon: 2 })
  const eaves = 7.14
  solid(-9.08, 0.2, 3.4, 6.64, eaves, 7.38, 'spruce', 'edge')
  wall(
    'z',
    -10.66,
    -3.12,
    3.52,
    y,
    eaves,
    'oxide',
    [
      [-2.75, -0.96, 5.45, 6.77],
      [-0.6, 1.18, 5.45, 6.77, true],
      [1.54, 3.12, 5.45, 6.77],
    ],
    0.24,
  )
  wall(
    'z',
    -7.5,
    -3.12,
    3.52,
    y,
    eaves,
    'oxide',
    [
      [-2.75, -0.96, 5.45, 6.77, true],
      [-0.6, 1.18, 5.45, 6.77],
      [1.54, 3.25, y, 6.92],
    ],
    0.24,
  )
}
