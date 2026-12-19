// The hold lies between two deck cranes. A staggered pair of crosswise
// stacks protects the spawn rows while leaving space for the moving dummy.
export function freighter() {
  const width = 28,
    depth = 54,
    boxes = []
  const box = (x, z, w, d, h, material) => boxes.push({ x, z, w, d, h, material, y: 0 })
  const stack = (x, z, length, turn, layers) =>
    box(x, z, turn ? 2.48 : length, turn ? length : 2.48, 2.62 * layers, 'cargo')
  for (const s of [1, -1]) {
    box(14.3 * s, 0, 0.6, 54, 1.94, 'rail')
    box(0, 27.3 * s, 29.2, 0.6, 1.94, 'rail')
    stack(0, 14.25 * s, 7.55, false, s > 0 ? 1 : 2)
    stack(9.5 * s, 19.6 * s, 6.12, true, 2)
    stack(-9 * s, 16.5 * s, 5.9, false, 1)
    stack(7.25 * s, 9.55 * s, 6.12, true, s > 0 ? 3 : 2)
    box(12.83 * s, 10.15 * s, 2.32, 2.5, 9.5, 'crane')
    box(-6.7 * s, 22.65 * s, 2.95, 1.56, 2.16, 'locker')
    box(1.65 * s, 8.95 * s, 2.1, 1.95, 1.08, 'pale')
    box(-10.2 * s, 11.35 * s, 2.4, 1.85, 1.08, 'pale')
    box(7.5 * s, 3.09 * s, 1.8, 2.42, 1.07, 'pale')
  }
  // One long container guards the starboard crossover. A shallower stack
  // across the port lane leaves openings at both ends of the reefer.
  stack(4.47, -0.78, 8.4, true, 2)
  stack(-5.65, 1.04, 6.12, false, 2)
  stack(-11.2, -2.45, 6.12, true, 1)
  stack(10.39, -5.96, 5.46, false, 1)
  box(-4.79, 6.42, 3.1, 1.51, 2.12, 'locker')
  box(2.36, -8.21, 3.18, 1.56, 2.12, 'locker')
  return {
    id: 'freighter',
    name: 'Freighter',
    width,
    depth,
    boxes,
    deck: { inner: 14, outer: 14, flat: 2, end: 3, top: 0 },
    spawnX: 1.05,
    spawnZ: 24.25,
    dummyZ: 17.7,
  }
}
