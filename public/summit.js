// Two instrument yards linked by the exposed upper gantry. The survey
// corridor beneath it stays open in both directions, even at full jump.
export function summit(layout) {
  return layout(
    'summit',
    'Summit',
    40,
    58,
    { inner: 12, outer: 20, flat: 8, end: 21, top: 3.6 },
    4,
    25,
    15,
    (box, zone, s, top) => {
      if (s === 1) box(0, 0, 24, 6, 0.56, 'bridge', top - 0.56)
      for (const x of [-9.65, -4.1, 4.1, 9.65])
        box(x, 2.5, 0.85, 0.95, top - 0.56, 'pier')
      // Rail sections break sight lines across the platform but allow
      // a direct drop into the lower corridor from the middle.
      box(-4, 2.83, 4.2, 0.34, 1.05, 'parapet', top)
      box(9.25, 2.83, 4.5, 0.34, 1.05, 'parapet', top)
      box(-2.4, 10, 5.8, 4, 3.9, zone)
      box(4.6, 5.5, 2.6, 2.2, 1.05, 'pale')
      box(-9.6, 6.1, 2.7, 2.4, 1.05, 'pale')
      box(-9.65, 17.5, 3.3, 4.8, 3.4, 'stone')
      box(9.7, 11.7, 3.15, 6, 4.2, zone)
      box(2.4, 17.65, 3.8, 2.9, 2.75, 'stone')
      box(13.8, 4.6, 2.65, 3.6, 2.7, zone, top)
      box(18.56, -3.65, 2.8, 3.4, 1.05, 'pale', top)
      box(13.8, 25.7, 4.4, 3.3, 3.3, zone)
    },
  )
}
