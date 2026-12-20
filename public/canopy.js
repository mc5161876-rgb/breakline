import { orchidLevel, propagationHouse, ringLevel as crown } from './canopy-houses.js'
import { facing } from './facing.js'

const nursery = 3.24
const half = Math.PI / 2

// The two nurseries form a diagonal chicane under a continuous treetop
// walk. Keep the floor of the central court and its armor in the sunlight.
function gardens(map, s) {
  const { solid, plate, stairs, wall, ladder, sign } = facing(map, s)
  const flowers = s === 1 ? 'FERNS' : 'PALMS'
  const wood = s === 1 ? 'timber' : 'walnut'
  const ceiling = nursery - 0.25
  plate(-2.16, 8.13, 6.52, 3.94, nursery, 'spruce', 0.25)
  wall('x', 9.99, -5.42, 1.1, 0, ceiling, wood, [[-4.78, -3.03, 0, 2.4]])
  wall('x', 6.27, -5.42, 1.1, 0, ceiling, wood, [
    [-4.44, -2.37, 1.03, 2.35, true],
    [-1.08, 0.58, 0, 2.43],
  ])
  wall('z', -5.31, 6.38, 9.88, 0, ceiling, 'spruce', [[7.14, 9.21, 0, 2.46]])
  wall('z', 0.99, 6.38, 9.88, 0, ceiling, 'spruce', [[7.12, 9.28, 0, 2.52, true]])
  solid(-3.39, 6.71, 2.45, 0.63, 0, 0.88, 'larch', 'edge')
  solid(-1.24, 9.38, 2.04, 0.61, 0, 1.15, 'timber', 'edge')
  ladder(0.27, 10.1, 0, -1, 0, nursery, 'Nursery roof')
  sign(flowers, -3.88, 2.69, 10.15, 0, 1.76, 0.34)
  sign('NURSERY', -0.13, 2.72, 6.106, Math.PI, 1.97, 0.34)

  // A covered shortcut off the outer aisle. The intact shutter forces
  // entry from an end, but a cut through the slats opens a third approach.
  plate(9.17, 11.67, 2.32, 5.38, orchidLevel, 'pine', 0.2)
  wall('z', 8.12, 8.98, 14.36, 0, 2.85, 'spruce', [[10.49, 12.86, 0, 2.51, true]])
  wall('z', 10.22, 8.98, 14.36, 0, 2.85, wood, [
    [9.61, 11.03, 1.34, 2.46],
    [11.65, 13.74, 1.34, 2.46],
  ])
  sign('ORCHIDS', 9.15, 2.92, 14.405, 0, 1.66, 0.32)

  // A live tree in a raised bed. Its solid trunk gives cover below and
  // above. The buttresses and foliage are drawn against this same core.
  solid(3.07, 3.06, 2.61, 2.52, 0, 1.02, 'timber', 'edge')
  // The broad side screens the outer spawn pair even if a sniper
  // punches through the shutter on the lower nursery window.
  solid(3.07, 3.06, 1.56, 1.12, 1.02, 10.35, 'walnut', 'post')
  // Two long opposing flights lead directly from the original galleries.
  // The undercroft remains a completely separate, uninterrupted route.
  stairs(-10.5, 4.53, 1, 0, 1.8, 4.4, map.deck.top, crown, 'pine')
  plate(0, 5.12, 12.2, 1.96, crown, 'larch')
  plate(5.12, 0, 1.96, 8.28, crown, 'larch')
  solid(-1.02, 4.25, 2.57, 0.22, crown, crown + 0.91, 'spruce', 'screen')
  solid(2.18, 5.96, 3.58, 0.26, crown, crown + 0.69, 'timber', 'edge')
  solid(5.96, 1.54, 0.26, 2.53, crown, crown + 1.02, 'spruce', 'screen')
  solid(4.24, -1.58, 0.2, 1.93, crown, crown + 0.76, 'timber', 'edge')

  // Hang a lookout over the lower roof. Approach from behind by ladder
  // or run in from the ring. The rails stop short of the ladder platform.
  plate(-4.03, 7.115, 4.14, 2.03, crown, 'timber')
  const lid = 8.79
  plate(-4.03, 7.07, 4.34, 2.43, lid + 0.18, 'spruce', 0.18)
  for (const x of [-5.92, -2.14])
    for (const z of [6.32, 7.94]) solid(x, z, 0.26, 0.27, crown, lid, 'spruce', 'post')
  wall('z', -5.92, 6.455, 7.805, crown, lid, wood, [
    [6.52, 7.74, crown + 0.83, crown + 2.19, 'glass'],
  ])
  solid(-2.14, 7.13, 0.25, 1.35, crown, crown + 0.73, 'timber', 'edge')
  solid(-5.18, 8.023, 1.83, 0.2, crown, crown + 1.09, 'spruce', 'screen')
  ladder(-3.47, 8.13, 0, -1, nursery, crown, 'Treetop lookout')
  sign('CROWN', -4.03, 8.79, 5.82, Math.PI, 2.25, 0.42)

  // Vine-covered pergolas shade each start from the full loop overhead.
  plate(-2.67, 17.32, 11.28, 9.16, 3.13, 'spruce', 0.22)
  solid(-2.67, 12.85, 11.28, 0.22, 2.28, 2.91, 'timber', 'edge')
  // The wing is set back from the crate. Both the jump and the
  // practice sightline stay open beneath the rain collector.
  plate(5.325, 18.02, 4.71, 7.76, 3.13, 'spruce', 0.22)
  solid(5.325, 14.25, 4.71, 0.22, 2.03, 2.91, 'timber', 'edge')
  solid(2.86, 13.55, 0.22, 1.18, 2.01, 2.91, 'timber', 'edge')
  plate(-6.465, 11.86, 3.69, 1.76, 3.13, 'spruce', 0.22)
  solid(-6.465, 11.09, 3.69, 0.22, 2.08, 2.91, 'timber', 'edge')
  for (const x of [-6.12, 2.72])
    for (const z of [13.12, 21.66]) solid(x, z, 0.26, 0.26, 0, 2.91, 'timber', 'post')
}

export function canopy(layout) {
  const map = layout(
    'canopy',
    'Canopy',
    32,
    44,
    { inner: 10.5, outer: 16, flat: 5.6, end: 15.8, top: 2.65 },
    2.6,
    18.6,
    12,
    (box, zone, s, top) => {
      box(-3.65, 2.7, 2.35, 1.95, 1.06, 'pale')
      box(4.25, 12.1, 2.35, 2.2, 1.09, 'pale')
      box(11.48, 2.55, 1.9, 2.65, 2.32, 'stone', top)
      box(15.12, -2.42, 1.7, 2.03, 1.1, 'pale', top)
      box(-11.25, 19.9, 3.2, 2.45, 2.45, zone)
    },
  )
  for (const s of [-1, 1]) gardens(map, s)
  for (const s of [-1, 1]) propagationHouse(map, s)
  return map
}
