// The two process towers sit on opposite corners of the central transfer
// platform. The pipe gallery below stays traversable from either apron.
export function flare(layout) {
  return layout(
    'flare',
    'Flare',
    32,
    38,
    { inner: 9.5, outer: 16, flat: 5, end: 14, top: 3.4 },
    2.4,
    16.6,
    10.2,
    (box, zone, s, top) => {
      if (s === 1) box(0, 0, 19, 8.4, 0.46, 'bridge', top - 0.46)
      box(3.2, 2.35, 2.45, 1.78, top - 0.46, 'pier')
      box(-7.95, 3.38, 0.75, 0.82, top - 0.46, 'pier')
      box(3.2, 2.35, 2.45, 2.45, 7.8, 'tower', top)
      box(-3.1, 3.98, 4.85, 0.38, 0.95, 'parapet', top)
      box(14.9, -3, 2.15, 1.95, 1.03, 'pale', top)
      box(10.5, 2.55, 1.96, 3.4, 2.15, 'stone', top)
      box(-14.87, -3.18, 1.85, 2.5, 2.6, zone, top)
      box(-1.5, 7.3, 6.1, 2.4, 2.85, zone)
      box(4.05, 9.2, 2.05, 2.65, 1.02, 'pale')
      box(-7.88, 11.6, 2.16, 4.1, 2.7, 'stone')
      box(7.95, 6.68, 2.12, 2.3, 1.08, 'pale')
      box(9, 17.64, 4.2, 1.92, 3.3, zone)
    },
  )
}
