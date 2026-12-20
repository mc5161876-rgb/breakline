import { engineRoom } from './engine-room.js'
import { shipLayout } from './ship-layout.js'

// The bridge and pool terraces feed opposite corners of a hollow sky
// lounge. Each has stairs on one side and a through room on the other.
// Keep the long promenade clear even when both sides of a room are sealed.
export const skyLevel = 3.52,
  stateroomExit = -2.57
export function solstice() {
  const width = 24,
    depth = 56,
    sky = skyLevel
  const { boxes, ladders, panels, frame } = shipLayout()
  for (const s of [-1, 1]) {
    const { solid, centered, ladder, stairs, shutter } = frame(s)
    centered(0, 28.16, 24.64, 0.32, 2.16, 'railing')
    centered(12.16, 0, 0.32, 56, 2.16, 'railing')
    centered(8.82, 10.45, 3.18, 2.8, 2.51, 'vent')
    centered(-8.62, 22.35, 3.36, 1.82, 1.94, 'bar')
    centered(8.92, 17.87, 2.51, 2.03, 1.07, 'pale')
    centered(-8.18, 5.62, 2.11, 2.25, 1.07, 'pale')
    centered(1.01, 6.99, 2.32, 1.96, 1.07, 'pale')

    // Two entrances from spawn. Turn through the chart room or the spa
    // toward the pickup, or take a stair flight straight to the skywalk.
    const wall = (x0, z0, x1, z1, y = 0, top = 3.24, material = 'bulkhead') =>
      solid(x0, z0, x1, z1, y, top, material)
    wall(-4.85, 17.08, -4.18, 17.32)
    wall(-2.1, 17.08, 2.5, 17.32, 0, 3.24, 'smoke')
    wall(4.5, 17.08, 4.85, 17.32)
    wall(-4.18, 17.08, -2.1, 17.32, 2.54)
    wall(2.5, 17.08, 4.5, 17.32, 2.54)
    // Offset the inside doorway to keep the outer start rows out of
    // each other's sight until they have crossed the open deck.
    wall(-4.85, 10.18, stateroomExit - 1, 10.42)
    wall(stateroomExit + 1, 10.18, 4.85, 10.42, 0, 3.24, 'smoke')
    wall(stateroomExit - 1, 10.18, stateroomExit + 1, 10.42, 2.54)
    wall(-4.85, 10.42, -4.61, 10.94)
    wall(-4.85, 13.14, -4.61, 14.34)
    wall(-4.85, 16.54, -4.61, 17.08)
    wall(-4.85, 10.94, -4.61, 13.14, 2.38)
    shutter(-4.73, 12.04, 0.12, 2.2, 0, 2.38)
    wall(-4.85, 14.34, -4.61, 16.54, 2.54)
    wall(4.61, 10.42, 4.85, 17.08, 0, 3.24, 'smoke')
    wall(2.26, 11.24, 2.5, 16.98, 0, sky, 'slats')
    stairs(3.55, 16.68, 2.1, -5.44, 0, sky, 16)
    // Leave the head of the stair clear. Only the low end has a ceiling.
    solid(-4.85, 10.18, 2.26, 17.32, 3.24, sky, 'sunfloor')
    solid(2.26, 10.18, 4.85, 11.24, 3.24, sky, 'sunfloor')
    solid(2.26, 15.82, 4.85, 17.32, 3.24, sky, 'sunfloor')
    solid(1.32, 4.05, 4.85, 10.18, 3.24, sky, 'sunfloor')
    solid(4.65, 4.05, 4.85, 15.82, sky, 4.07, 'railcap')
    solid(1.32, 5.56, 1.56, 8.66, sky, 4.56, 'windbreak')
    solid(-4.85, 10.18, -4.64, 17.32, sky, 4.45, 'windbreak')
    solid(-4.85, 10.18, 1.32, 10.42, sky, 4.47, 'windbreak')
    centered(-1.23, 13.64, 2.17, 1.26, 1.08, s > 0 ? 'spaDesk' : 'plotter')
    if (s > 0) {
      // Step off the wet ladders onto the pool lip. The short second lifts
      // continue through real breaks in the rail, either side of the bar.
      centered(0, 18.01, 3.96, 1.38, 2.04, 'pool')
      for (const x of [-1.19, 1.19]) {
        ladder(x, 18.7, 0, -1, 2.04, 'Plunge pool')
        ladder(x, 17.32, 0, -1, sky, 'Sun bar', 2.04)
      }
      for (const [a, b] of [
        [-4.85, -1.86],
        [-0.52, 0.52],
        [1.86, 4.85],
      ])
        solid(a, 17.08, b, 17.32, sky, 4.45, 'windbreak')
      solid(-4.6, 12.24, -3.7, 15.92, sky, 4.43, 'lounger')
      solid(-2.2, 14.42, 0.55, 15.41, sky, 4.59, 'skyBar')
      solid(-4.85, 11.88, 2.26, 16.28, 6.29, 6.55, 'awning')
      for (const x of [-4.36, 1.86]) centered(x, 15.96, 0.24, 0.24, 2.77, 'canopyLeg', sky)
    } else {
      // The forward observation cabin has a roof and side firing apertures.
      // It opens onto the stair landing and the narrow crossing.
      solid(-4.85, 10.18, 4.85, 17.32, 6.48, 6.81, 'awning')
      wall(-4.85, 10.18, -4.57, 17.32, 5.92, 6.48)
      wall(-4.85, 10.18, 1.32, 10.42, 5.92, 6.48)
      // The bow has its own fast approach through the bridge door.
      // Keep its exit clear of the console and just outside the stairwell.
      ladder(1.65, 17.32, 0, -1, sky, 'Bridge hatch')
      for (const [a, b] of [
        [-4.85, 0.98],
        [2.32, 4.85],
      ]) {
        solid(a, 17.08, b, 17.32, sky, 4.45, 'windbreak')
        wall(a, 17.08, b, 17.32, 4.45, 6.48, 'smoke')
      }
      wall(0.98, 17.08, 2.32, 17.32, 5.98, 6.48)
      for (const z of [10.34, 13.13, 16.89]) centered(-4.74, z, 0.22, 0.24, 1.47, 'canopyLeg', 4.45)
      wall(4.61, 10.42, 4.85, 17.08, 5.92, 6.48)
      for (const z of [10.34, 16.89]) centered(4.75, z, 0.2, 0.24, 2.41, 'canopyLeg', 4.07)
      wall(-0.35, 10.18, 1.32, 10.42, 4.47, 5.92, 'slats')
      solid(-2.51, 14.11, 0.91, 15.16, sky, 4.79, 'helm')
    }

    // A real opening over armor. A player can fire or drop through it,
    // and can flank both end staircases from either external ladder.
    solid(2.57, -2.86, 5.06, 2.86, 0, 3.24, 'aquarium')
    solid(1.61, -4.05, 5.06, 4.05, 3.24, sky, 'sunfloor')
    solid(-1.61, 1.76, 1.61, 4.05, 3.24, sky, 'sunfloor')
    solid(1.61, -1.76, 1.76, 1.76, sky, 4.03, 'railcap')
    solid(4.83, 0.91, 5.06, 4.05, sky, 4.47, 'windbreak')
    solid(4.83, -4.05, 5.06, -0.91, sky, 4.47, 'windbreak')
    solid(4.83, 0.91, 5.06, 1.32, 4.47, 6.54, 'bulkhead')
    solid(4.83, 3.57, 5.06, 4.05, 4.47, 6.54, 'bulkhead')
    solid(4.83, 1.32, 5.06, 3.57, 5.78, 6.54, 'bulkhead')
    shutter(4.945, 2.445, 0.12, 2.25, 4.47, 1.31, 'glass')
    solid(-4.83, 3.81, -1.13, 4.05, sky, 4.47, 'windbreak')
    solid(-1.13, 3.81, 1.32, 4.05, sky, 6.54, 'slats')
    solid(-4.83, 3.81, -4.55, 4.05, 4.47, 6.54, 'bulkhead')
    solid(-4.55, 3.81, -1.13, 4.05, 5.85, 6.54, 'bulkhead')
    ladder(5.06, 0, -1, 0, sky, 'Sky lounge')
  }
  const { solid, ladder } = frame()
  solid(-5.06, -4.05, 5.06, 4.05, 6.54, 6.92, 'awning')
  // The outside bars are deliberately different. Port has a low gallery
  // of planters. Starboard has a high sail and a sheltered passage through it.
  solid(-10.82, -1.99, -8.53, -0.71, 0, 1.12, 'garden')
  solid(-9.06, 0.64, -7.27, 1.9, 0, 0.93, 'garden')
  // A third approach to the lounge. Cross the open air from the tea
  // pavilion at a run, or climb up from the bow end of the promenade.
  solid(7.53, -2.43, 11.28, 3.56, 3.24, sky, 'sunfloor')
  ladder(9.54, -2.43, 0, 1, sky, 'Tea terrace')
  solid(11.04, -2.43, 11.28, 3.56, sky, 4.47, 'windbreak')
  solid(7.53, 3.32, 11.04, 3.56, sky, 4.47, 'windbreak')
  solid(7.53, -2.43, 8.61, -2.19, sky, 4.23, 'railcap')
  solid(9.38, 1.93, 10.67, 3.17, sky, 4.78, 'garden')
  solid(7.53, -2.43, 7.79, 0.45, 0, 3.24, 'slats')
  solid(11.04, 0.77, 11.28, 3.56, 0, 3.24, 'slats')
  solid(7.53, 2.73, 9.48, 3.56, 0, 1.08, 'teaBar')
  return {
    id: 'solstice',
    ...engineRoom(boxes, frame),
    name: 'Solstice',
    width,
    depth,
    boxes,
    ladders,
    panels,
    deck: { inner: 12, outer: 12, top: 0, end: 3, flat: 2 },
    spawnX: 1.15,
    spawnZ: 24.8,
    dummyZ: 19.35,
  }
}
