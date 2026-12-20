import { structure } from './structures.js'

// A miniature country house. The two gallery stairs flank the ballroom.
// Servants' passages run at floor level behind the gallery shelving.
export function hollow() {
  const width = 24,
    depth = 32,
    height = 7.2,
    boxes = []
  const box = (x, z, w, d, h, material = 'wall', y = 0) =>
    boxes.push({ x, z, w, d, h, material, y })
  box(0, 0, width, depth, 0.16, 'ceiling', height)
  for (const s of [-1, 1]) {
    box(12.3 * s, 0, 0.6, depth, height, 'windows')
    box(0, 16.3 * s, 25.2, 0.6, height, 'end')
    box(0, 7.4 * s, 7, 1.4, height, s > 0 ? 'hearth' : 'portrait')
    // A pair of open portals demarcates each vestibule.
    box(0, 7.4 * s, 24, 0.72, 2.45, 'lintel', 4.75)
    // A concealed library door lines up with the sloping gallery. Split
    // the full-height shelf so either team can open a short cut halfway
    // up the stairs, without exposing the floor of the loft.
    box(6.48 * s, 3.885 * s, 1.04, 1.97, height, 'books')
    box(6.48 * s, 7.795 * s, 1.04, 0.61, height, 'books')
    box(6.48 * s, 6.18 * s, 1.04, 2.62, height - 2.8, 'lintel', 2.8)
    // Leave a walkable return between the end of the shelving and
    // the low cabinet for anyone dropping off the gallery ramp.
    box(6.48 * s, -5.575 * s, 1.04, 5.05, height, 'books')
    box(9.65 * s, 0, 0.5, 5.8, 2.72, 'books')
    box(11.51 * s, 4.85 * s, 0.98, 1, 3.75, 'books')
    box(9.89 * s, -4.5 * s, 0.98, 1, 3.75, 'books')
    box(6.55 * s, 0, 0.9, 1, height, 'column')
    box(3.01 * s, 3.6 * s, 0.96, 0.96, height, 'column')
    box(-3.01 * s, 3.6 * s, 0.96, 0.96, height, 'column')
    box(1.35 * s, 3.6 * s, 2, 1.64, 1.08, 'pale')
    box(5.03 * s, -1.07 * s, 1.68, 1.73, 1.08, 'pale')
    box(6.2 * s, 13 * s, 2, 1.84, 1.08, 'pale')
    box(-7.25 * s, 13.2 * s, 2.6, 1.14, 3.64, 'books')
  }
  const map = {
    id: 'hollow',
    name: 'Hollow',
    interior: true,
    width,
    depth,
    boxes,
    deck: { inner: 7, outer: 9.4, flat: 1.8, end: 6.8, top: 1.75 },
    spawnX: 1,
    spawnZ: 14.2,
    dummyZ: 8.95,
    panels: [-1, 1].map((s) => ({ x: 6.021 * s, y: 0, z: 6.18 * s, w: 0.12, d: 2.62, h: 2.8 })),
  }
  // The outer end meets a slope. Split the threshold along the grade,
  // so opening either half gives a usable passage in both directions.
  const { stairs } = structure(map)
  for (const s of [-1, 1]) {
    stairs(6.081 * s, 5.37 * s, s, 0, 1, 0.919, 0, 0.436, 'walnut')
    // Stop the lower tread where the ramp flattens. Keeping the last
    // metre level lets players and bots cross through the other half.
    stairs(6.081 * s, 6.15 * s, s, 0, 0.56, 0.919, 0, 0.218, 'walnut')
  }
  loft(map)
  return map
}

// The organ wraps the north end of the ballroom, above the old floor route.
// Ladders start on the level part of the stairs, through the recess between
// the book stacks and the pier. Either wing can drop back into the ballroom.
function loft(map) {
  const { plate, solid, ladder } = structure(map)
  const y = 4.16
  plate(0, -5.42, 11.92, 2.56, y, 'walnut')
  solid(0, -4.24, 2.1, 0.2, y, y + 0.94, 'walnut', 'edge')
  for (const s of [-1, 1]) {
    plate(4.78 * s, -3.5, 2.36, 1.28, y, 'walnut')
    plate(5.48 * s, -1.72, 3.76, 2.28, y, 'walnut')
    ladder(7.36 * s, -1.41, -s, 0, 1.75, y, s < 0 ? 'West organ loft' : 'East organ loft')
    solid(4.78 * s, -6.56, 2.36, 0.28, y, 5.31, 'walnut', 'screen')
    solid(2.53 * s, -6.49, 1.72, 0.42, y, 6.47, 'walnut', 'edge')
    solid(2.53 * s, -6.12, 1.56, 0.32, y, 4.96, 'walnut', 'edge')
    solid(4.78 * s, -0.68, 2.36, 0.2, y, 5.04, 'walnut', 'edge')
    solid(3.69 * s, -1.533, 0.18, 1.49, y, 4.69, 'walnut', 'edge')
    solid(4.73 * s, 7.4, 2.46, 0.72, 2.98, 4.75, 'walnut', 'edge')
  }
}
