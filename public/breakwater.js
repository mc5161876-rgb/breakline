// A working berth. The paired truck lanes stay open all the way to the
// other apron. Break through the stacks to cut between them at the pickup.
export function breakwater(layout) {
  return layout(
    'breakwater',
    'Breakwater',
    44,
    64,
    { inner: 16, outer: 22, flat: 10, end: 23.8, top: 3.1 },
    3.5,
    27.75,
    19.75,
    (box, zone, s, top) => {
      // Staggered cargo divides each apron and shields the practice target.
      box(-1, 15, 8, 2.6, 2.85, zone)
      box(5.25, 19.85, 2.6, 6.2, 2.85, zone)
      box(-5.8, 11.15, 1.85, 2.35, 1.08, 'pale')
      // The two inner stacks form a protected passage with open exits
      // at both ends. The wider passages see across the yard at mid.
      box(3.65, 2.45, 2.6, 8, 5.7, zone)
      box(-2.45, 7.75, 2.1, 2, 1.04, 'pale')
      box(5.2, 10.85, 2.5, 2.35, 2.15, 'stone')
      // Loading bays give a choice of a covered cut or an exposed sprint.
      box(-11.8, 20.25, 5.6, 2.6, 2.85, zone)
      box(10.5, 14.8, 2.6, 8, 5.7, zone)
      box(-13.95, 9.75, 3.55, 3.1, 2.35, 'stone')
      box(-10.1, 5.15, 2.6, 6.2, 2.85, zone)
      box(13.3, 2.6, 4.65, 2.25, 2.5, 'stone')
      // Split cover leaves a clear passing lane on each elevated quay.
      box(17.02, 5.6, 2, 3.6, 2.35, 'stone', top)
      box(20.7, -3.25, 2.12, 3, 1.08, 'pale', top)
    },
  )
}
