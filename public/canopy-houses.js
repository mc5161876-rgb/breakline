import { facing } from './facing.js'
import { coverHeight } from './structures.js'

export const orchidLevel = 3.05
export const ringLevel = 5.94
export const houseLevel = 6.48
export const houseName = (s) => (s === 1 ? 'LOTUS' : 'PITCHER')

// The gardens at each end are different collections. The same frame
// supports both so each team gets the same lines and travel distances.
export function propagationHouse(map, s) {
  const { solid, wall, plate, stairs, ladder } = facing(map, s)
  const deck = houseLevel,
    lid = deck + 2.61,
    trim = s === 1 ? 'teal' : 'oxide',
    wood = s === 1 ? 'timber' : 'walnut'
  // The tunnel is still a low shortcut. Above it, the approach ladder
  // lines up with a flight across the ramp, leaving a clear landing
  // for a running jump from the corner of the existing crown.
  ladder(8.01, 13.36, 1, 0, 0, orchidLevel, 'Orchid roof')
  stairs(10.33, 13.29, 1, 0, 1.84, 3, orchidLevel, deck, 'pine')
  plate(14.15, 12.93, 1.64, 2.78, deck, 'larch')
  solid(14.85, 12.915, 0.24, 2.75, deck, deck + 1.08, trim, 'edge')
  // Broad, stepped planting screens flank the exposed flight. The lower
  // apron remains a through-route underneath both of them.
  solid(9.25, 14.32, 2.48, 0.2, orchidLevel, 5.04, 'spruce', 'edge')
  for (const [a, b, top] of [
    [10.49, 11.34, 6.04],
    [11.34, 12.38, 7.2],
    [12.38, 13.42, 7.97],
    [13.42, 14.97, 8.37],
  ]) {
    solid((a + b) / 2, 14.32, b - a, 0.2, orchidLevel, top, 'spruce', 'edge')
  }
  solid(11.02, 12.36, 1.68, 0.2, orchidLevel, 6.67, wood, 'edge')
  solid(12.61, 12.36, 1.5, 0.2, orchidLevel, 7.44, wood, 'edge')
  solid(9.17, 9.1, 2.32, 0.24, orchidLevel, 4.69, trim, 'edge')
  solid(8.13, 10.76, 0.24, 3.08, orchidLevel, orchidLevel + coverHeight, wood, 'edge')
  // The landing at the front is reached from the high side lane. Open
  // the timber screen to enter from the ladder or escape an ambush.
  plate(12.48, 7.78, 4.98, 7.52, deck, 'larch')
  solid(14.17, 4.19, 0.76, 0.34, map.deck.top, deck - 0.24, 'spruce', 'post')
  ladder(14.17, 4.02, 0, 1, map.deck.top, deck, 'Potting bench')
  solid(12.97, 4.85, 0.2, 1.66, deck, lid, trim)
  wall('x', 5.57, 13.07, 14.75, deck, lid, wood, [[13.07, 14.75, deck, deck + 2.41, true]])
  wall('x', 4.13, 10.2, 12.87, deck, lid, trim, [[10.64, 12.46, deck + 0.95, deck + 2.25]])
  solid(14.86, 7.78, 0.22, 7.52, deck, lid, 'spruce', 'edge')
  wall('x', 11.43, 10.21, 14.75, deck, lid, trim, [[13.23, 14.75, deck, deck + 2.42]])
  wall('z', 10.1, 4.02, 11.54, deck, lid, wood, [
    [4.31, 6.07, deck, deck + 2.42],
    [7.04, 9.36, deck + 0.95, deck + 2.32, 'glass'],
  ])
  solid(12.48, 7.78, 4.98, 7.52, lid, lid + 0.26, 'spruce', 'skylight')
  // A high counter breaks up the diagonal between the two open doors.
  // The glass panel lets a standing player check the ring from the bench.
  solid(13.63, 7.67, 2.24, 0.86, deck, deck + coverHeight, 'walnut', 'edge')
  solid(10.74, 10.53, 1.06, 1.56, deck, deck + 0.94, 'spruce', 'edge')
  // Service walk. Leave the southeast corner open for the original leap
  // straight to the Orchid roof, without climbing either set of steps.
  // A hanging wayfinding board intercepts shots under the stair
  // toward the far spawn. Runners pass underneath at full speed.
  solid(7.795, 4.25, 3.83, 0.24, 2.78, 5.7, 'spruce', 'edge')
  solid(8.415, 4.25, 2.59, 0.24, 5.7, 5.94, 'spruce', 'edge')
  solid(8.748, 4.25, 1.924, 0.24, 5.94, 6.12, 'spruce', 'edge')
  plate(6.61, 5.12, 1.02, 1.96, ringLevel, 'larch')
  stairs(7.12, 5.12, 1, 0, 1.96, 1, ringLevel, deck, 'pine')
  plate(9.055, 5.12, 1.87, 1.96, deck, 'larch')
  solid(9.055, 4.25, 1.87, 0.22, deck, deck + 0.76, 'spruce', 'edge')
  solid(9.055, 5.99, 1.87, 0.22, deck, deck + 1.0, 'spruce', 'edge')
}
