// The nursery aisles turn past two specimen rooms. Both elevated galleries
// can be crossed in either direction without passing through the central court.
export function canopy(layout) {
  return layout(
    'canopy',
    'Canopy',
    32,
    44,
    { inner: 10.5, outer: 16, flat: 5.6, end: 15.8, top: 2.65 },
    2.6,
    18.6,
    12,
    (box, zone, s, top) => {
      box(-1.8, 8.9, 5.8, 2.4, 2.95, zone)
      box(3.9, 4.2, 3.15, 4, 3.8, 'stone')
      box(-3.65, 2.7, 2.35, 1.95, 1.06, 'pale')
      box(4.25, 12.1, 2.35, 2.2, 1.09, 'pale')
      box(-9.2, 4.4, 2.5, 4.65, 2.65, zone)
      box(9.25, 12.45, 2.3, 3.75, 2.45, 'stone')
      box(11.48, 2.55, 1.9, 2.65, 2.32, 'stone', top)
      box(15.12, -2.42, 1.7, 2.03, 1.1, 'pale', top)
      box(-11.25, 19.9, 3.2, 2.45, 2.45, zone)
    },
  )
}
