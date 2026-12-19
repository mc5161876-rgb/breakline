// A single climbable steel derrick above a low service yard. The two
// approaches are narrow, exposed and face opposite ends of the yard.
export function flare(layout) {
  const arena = layout(
    'flare',
    'Flare',
    38,
    42,
    { inner: 2.8, outer: 5.04, flat: 3.1, end: 17.1, top: 5.55, single: true },
    0.55,
    19,
    13,
    (box, zone, s, top) => {
      if (s === 1) box(0, 0, 5.6, 6.2, 0.35, 'bridge', top - 0.35)
      if (s === 1) box(0, 0.4, 4.02, 4.12, 2.96, 'control', 8.94)
      box(2.36, 2.66, 0.64, 0.64, top - 0.35, 'pier')
      box(-2.36, 2.66, 0.64, 0.64, top - 0.35, 'pier')
      box(2.33, 2.58, 0.62, 0.72, 8.45, 'tower', top)
      box(-2.33, 2.58, 0.62, 0.72, 8.45, 'tower', top)
      box(-0.92, 2.93, 2.12, 0.29, 1.08, 'parapet', top)
      box(0.12, 8.2, 3.94, 2.2, 2.35, zone)
      box(-9.9, 13.1, 6.3, 2.35, 2.55, zone)
      box(9.15, 10.8, 3.1, 5.9, 3.65, 'shed')
      box(16.4, 7.8, 4.1, 2.35, 2.5, 'pipes')
      box(-10.7, 3.45, 7.4, 2.1, 2.73, 'pipes')
      box(-7.85, 8.8, 1.82, 2.2, 1.06, 'pale')
      box(12.4, 1.03, 2.2, 1.65, 1.07, 'pale')
      box(-15.3, 14.45, 2, 2, 1.06, 'pale')
    },
  )
  for (const b of arena.boxes) if (b.d === arena.depth || b.w > arena.width) b.h = 3.28
  return arena
}
