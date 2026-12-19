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
  box(-4.9, 0, 3.55, 3.15, 3.7, 'kiosk')
  return {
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
}
