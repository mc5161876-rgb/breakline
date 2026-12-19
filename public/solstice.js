// The forward bridge, open transfer lobby and aft spa occupy different
// footprints. The promenade runs the full length on either side.
export function solstice() {
  const width = 24,
    depth = 56,
    boxes = []
  function box(x, z, w, d, h, material, y = 0) {
    boxes.push({ x, z, w, d, h, material, y })
  }
  for (const s of [-1, 1]) {
    box(0, s * 28.16, 24.64, 0.32, 2.16, 'railing')
    box(s * 12.16, 0, 0.32, 56, 2.16, 'railing')
    box(s * 3.59, -s * 1.45, 2.42, 6.2, 3.52, 'lift')
    box(s * 8.82, s * 10.45, 3.18, 2.8, 2.51, 'vent')
    box(-s * 8.62, s * 22.35, 3.36, 1.82, 1.94, 'bar')
    box(s * 8.92, s * 17.87, 2.51, 2.03, 1.07, 'pale')
    box(-s * 8.82, s * 3.5, 2.11, 2.25, 1.07, 'pale')
    box(s * 1.01, s * 6.99, 2.32, 1.96, 1.07, 'pale')
  }
  box(0, -13, 7.89, 4.99, 2.95, 'wheelhouse', 3.8)
  box(0, -13.35, 9.42, 6.1, 3.8, 'cabin')
  box(0, 12.78, 9.32, 5.2, 3.74, 'club')
  box(0, 16.58, 7.95, 2.4, 2.04, 'pool')
  box(0, 0, 10.12, 8.1, 3.4, 'salon', 3.52)
  return {
    id: 'solstice',
    name: 'Solstice',
    width,
    depth,
    boxes,
    deck: { inner: 12, outer: 12, top: 0, end: 3, flat: 2 },
    spawnX: 1.15,
    spawnZ: 24.8,
    dummyZ: 19.35,
  }
}
