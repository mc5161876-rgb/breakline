import { coverHeight } from './structures.js'

// Solstice's lowest deck. The stair and escape hatch on each half open
// through the teak itself. Render and collision use the same cut lines.
export const machinery = {
  floor: -3.12,
  ceiling: -0.22,
  halfBeam: 10.55,
  end: 11.84,
  stair: -8.5,
  run: 4.8,
  stairHalf: 1.2,
  hatch: 3.61,
  lip: 6.41,
  depth: 1.8,
  hatchHalf: 0.88,
}

export function engineRoom(boxes, frame) {
  const { floor, ceiling, halfBeam, end, stair, run, stairHalf, hatch, lip, depth, hatchHalf } =
    machinery
  const start = boxes.length
  const openings = []
  for (const s of [-1, 1]) {
    const { solid, centered, stairs, ladder, shutter } = frame(s)
    const opening = (x, z, w, d) => openings.push({ x: x * s, z: z * s, w, d })
    const plate = (x0, z0, x1, z1, y = floor) =>
      solid(x0, z0, x1, z1, y, 0, 'hull', { walkable: true })

    // The strip around the play area is solid to the waterline. Split the
    // ceiling over the aisle so the access ladder has real headroom.
    const a = stair - stairHalf,
      b = stair + stairHalf
    plate(-12, 0, -halfBeam, end)
    plate(halfBeam, 0, 12, end)
    plate(-12, end, a, end + run)
    plate(b, end, 12, end + run)
    plate(-12, end + run, 12, 28)
    plate(-halfBeam, 0, halfBeam, lip, ceiling)
    plate(-halfBeam, lip, hatch - hatchHalf, lip + depth, ceiling)
    plate(hatch + hatchHalf, lip, halfBeam, lip + depth, ceiling)
    plate(-halfBeam, lip + depth, halfBeam, end, ceiling)
    opening(stair, end + run / 2, stairHalf * 2, run)
    opening(hatch, lip + depth / 2, hatchHalf * 2, depth)
    stairs(stair, end, stairHalf * 2, run, floor, 0, 14)
    ladder(hatch, lip, 0, -1, 0, s > 0 ? 'Pool escape' : 'Bow escape', floor)
    // Leave the mouth and landing open, including the approach from
    // below. Rail cheeks at deck level prevent sideways falls.
    for (const q of [-1, 1]) {
      centered(stair + q * (stairHalf + 0.07), end + run / 2, 0.14, run, 0.95, 'coaming')
      centered(hatch + q * (hatchHalf + 0.07), lip + depth / 2, 0.14, depth, 0.81, 'coaming')
    }
    centered(stair, end - 0.08, 2 * stairHalf + 0.28, 0.16, 0.95, 'coaming')

    // A real bulkhead backs each ladder. The window opens into the
    // outboard aisle. Its sill covers a crouched player after a breach.
    solid(2.24, lip - 0.26, 4.83, lip, floor, ceiling, 'hatchFrame')
    solid(4.83, lip - 0.26, 7.42, lip, floor, floor + coverHeight, 'sill')
    solid(4.83, lip - 0.26, 7.42, lip, floor + 2.48, ceiling, 'sill')
    solid(7.42, lip - 0.26, 7.69, lip, floor, ceiling, 'sill')
    shutter(6.125, lip - 0.13, 2.59, 0.12, floor + coverHeight, 2.48 - coverHeight, 'glass')

    // Stagger the blocks to make a long centre sightline with a short
    // cross route at each end. A low panel by the foot of the stairs
    // protects a turn but leaves the opposing ladder visible.
    centered(-2.55, 1.65, 2.2, 4.8, 2.22, 'diesel', floor)
    centered(-8.44, 4.93, 4.22, 1.06, coverHeight, 'workbench', floor)
    centered(8.74, 0.58, 3.62, 1.32, 2.9, 'switchboard', floor)
    centered(7.84, 11.08, 5.42, 1.52, 2.9, 'switchboard', floor)
    centered(-1.42, 8.62, 3.7, 1.12, coverHeight, 'workbench', floor)
  }
  for (let i = start; i < boxes.length; i++) boxes[i].lower = true
  return { lowerDeck: floor, openings }
}
