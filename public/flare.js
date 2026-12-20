import { cable } from './zipline.js'
import { coverHeight, structure } from './structures.js'

// The flag stays on the service deck. Climb again to run through the
// instrument room or take the long exposed staircase from the west works.
export const controlLevel = 9.1
export const crownLevel = 14

export function flare(layout) {
  const arena = layout(
    'flare',
    'Flare',
    44,
    46,
    { inner: 2.8, outer: 5.04, flat: 3.1, end: 17.1, top: 5.55, single: true },
    0.55,
    20.38,
    13,
    (box, zone, s, top) => {
      if (s === 1) box(0, 0, 5.6, 6.2, 0.35, 'bridge', top - 0.35)
      box(2.36, 2.66, 0.64, 0.64, top - 0.35, 'pier')
      box(-2.36, 2.66, 0.64, 0.64, top - 0.35, 'pier')
      box(2.27, 2.58, 0.53, 0.72, 8.45, 'tower', top)
      box(-2.27, 2.58, 0.53, 0.72, 8.45, 'tower', top)
      box(-0.92, 2.93, 2.12, 0.29, 1.08, 'parapet', top)
      box(0.12, 8.2, 3.94, 2.2, 2.35, zone)
      box(-9.9, 13.1, 6.3, 2.35, 2.55, zone)
      box(17.4, 7.8, 4.1, 2.35, 2.5, 'pipes')
      box(-10.7, 3.45, 7.4, 2.1, 2.73, 'pipes')
      box(-7.85, 8.8, 1.82, 2.2, 1.06, 'pale')
      box(14, 1.03, 2.2, 1.65, 1.07, 'pale')
      box(-15.3, 14.45, 2, 2, 1.06, 'pale')
      box(16.2, 18.95, 3.45, 2.65, 3.3, zone)
    },
  )
  for (const b of arena.boxes) if (b.d === arena.depth || b.w > arena.width) b.h = 3.28
  const { plate, wall, ladder, solid, stairs, sign } = structure(arena)
  const mid = arena.deck.top,
    booth = controlLevel,
    crown = crownLevel
  for (const s of [-1, 1]) {
    // Steel awnings cut sight from the new crown to each team's spawn.
    plate(0, 19.34 * s, 11.8, 7.08, 3.18, 'oxide', 0.21)
    solid(0, 15.54 * s, 11.76, 0.52, 2.73, 3.18, 'iron', 'edge')
    for (const x of [-5.1, 5.1])
      for (const z of [16.05, 22.6]) solid(x, z * s, 0.25, 0.25, 0, 2.97, 'iron', 'post')
    sign(s > 0 ? 'A' : 'B', -5.1 * s, 2.06, 15.902 * s, s > 0 ? Math.PI : 0, 0.66, 0.67)
    ladder(1.14 * s, 3.1 * s, 0, -s, 0, mid, 'Service deck')
    // Keep the west ladder beside the staircase. The east climb
    // dismounts directly through the instrument-room doorway.
    ladder(3.1 * s, s > 0 ? 0.24 : -1.24, -s, 0, mid, booth, 'Control room')
    ladder(0.81 * s, 2.27 * s, 0, -s, booth, crown, 'Crown')
    // A staggered screen blocks a portion of the skyline from the yard,
    // leaving a climber room to dismount and a counter-angle from below.
    solid(-0.8 * s, 2.13 * s, 1.52, 0.22, crown, crown + 0.92, 'ochre', 'screen')
    solid(2.535 * s, -0.72 * s, 0.2, 1.65, crown, crown + 0.54, 'iron', 'screen')
    // Walk all the way round the booth. The short shutters give a view
    // down the ramps, but shooting them also exposes the operator inside.
    wall('x', 1.52 * s, -1.78, 1.78, booth, 11.97, 'ochre', [[-1.25, 1.25, 10.08, 11.32, true]])
    wall('z', 1.67 * s, -1.41, 1.41, booth, 11.97, 'ochre', [[-0.83, 0.83, booth, 11.52]])
  }
  plate(0, 0, 6.2, 7.8, booth, 'iron', 0.26)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      plate(3.545 * sx, 2.8 * sz, 0.89, 2.2, booth, 'iron', 0.26)
      // These short returns cover the exposed corners without sealing
      // off the passage between either control-room door and the crown.
      solid(3.862 * sx, 2.8 * sz, 0.235, 2.196, booth, booth + 0.87, 'ochre', 'screen')
    }
  plate(0, 0, 3.74, 3.34, 12.12, 'iron', 0.15)
  plate(0, 0, 5.28, 4.54, crown, 'oxide', 0.25)
  solid(0.49, -1.12, 1.6, 0.51, booth, 9.94, 'teal', 'desk')
  sign('R-17', 1.84, 11.75, 0, Math.PI / 2, 1.46, 0.28)
  // External facing plate and relay cabinet. A modest risk/reward choice
  // between the fast tower ladders and a long flank via either works roof.
  plate(7.72, 0, 5.36, 1.9, mid, 'iron')
  plate(9.46, 3.93, 1.88, 5.96, mid, 'iron')
  plate(-9.56, -3.88, 1.96, 6.22, mid, 'iron')
  plate(-8.92, 0, 3.24, 1.54, mid, 'iron')
  stairs(-7.3, 0, 1, 0, 1.54, 4.2, mid, booth, 'oxide')
  for (const s of [-1, 1]) {
    const east = s === 1
    const x0 = east ? 7.1 : -13.15,
      x1 = east ? 12.9 : -7.05
    const z0 = east ? 6.91 : -14.35,
      z1 = east ? 15.38 : -6.99
    const x = (x0 + x1) / 2,
      z = (z0 + z1) / 2
    const finish = east ? 'teal' : 'sand'
    plate(x, z, x1 - x0 + 0.2, z1 - z0 + 0.2, mid, finish, 0.32)
    const ceiling = mid - 0.32
    // The pump lab has an internal baffle and a breakable side entrance.
    // The western generator building has a crossing service trench instead.
    if (east) {
      wall('x', z0, x0, x1, 0, ceiling, finish, [
        [7.54, 9.24, 0, 2.62],
        [10.08, 12.32, 1, 2.38, 'glass'],
      ])
      wall('x', z1, x0, x1, 0, ceiling, finish, [[9.56, 11.77, 0, 2.62]])
      wall('z', x0 + 0.11, z0 + 0.11, z1 - 0.11, 0, ceiling, finish, [
        [9.08, 11.05, 0, 2.35, true],
        [12.54, 14.59, 0.94, 2.39],
      ])
      wall('z', x1 - 0.11, z0 + 0.11, z1 - 0.11, 0, ceiling, finish, [[10.26, 12.31, 0, 2.55]])
      solid(10.45, 12.04, 2.55, 0.77, 0, 1.07, 'sand', 'desk')
      solid(11.87, 8.74, 1.19, 1.71, 0, 3.44, 'iron', 'machine')
      solid(11.66, 13.16, 1.4, 1.81, mid, mid + 1.12, 'teal', 'machine')
      // Open stairs outside the lab. A shot under the high end can
      // catch the far lane while the runner above crosses the yard.
      plate(13.89, 14.44, 1.78, 2.06, mid, 'steel')
      stairs(13.89, 5.67, 0, 1, 1.78, 7.74, 0, mid, 'steel')
      sign('PUMP 03', 10, 3.73, 15.56, 0, 3.61, 0.74)
      sign('PUMP 03', 9.94, 3.73, 6.72, Math.PI, 3.61, 0.74)
    } else {
      wall('x', z0, x0, x1, 0, ceiling, finish, [
        [-12.45, -10.52, 0, 2.52],
        [-9.86, -7.76, 0.96, 2.31, 'glass'],
      ])
      wall('x', z1, x0, x1, 0, ceiling, finish, [[-11.41, -8.83, 0, 2.57]])
      wall('z', x0 + 0.11, z0 + 0.11, z1 - 0.11, 0, ceiling, finish, [
        [-12.58, -10.36, 0, 2.35, true],
      ])
      wall('z', x1 - 0.11, z0 + 0.11, z1 - 0.11, 0, ceiling, finish, [[-11.94, -9.49, 0, 2.58]])
      solid(-10.9, -9.96, 1.49, 2.14, 0, 2.26, 'oxide', 'machine')
      solid(-7.78, -13.5, 1.01, 0.97, 0, 1.22, 'iron', 'desk')
      solid(-8.3, -8.45, 1.36, 1.52, mid, mid + 1.08, 'sand', 'machine')
      ladder(-10.19, -14.46, 0, 1, 0, mid, 'Generator roof')
      ladder(-13.25, -8.49, 1, 0, 0, mid, 'Generator roof')
      sign('GEN SET', -8.48, 3.68, -14.54, Math.PI, 2.26, 0.56)
      sign('GEN SET', -10.2, 3.68, -6.8, 0, 3.49, 0.74)
    }
    // Air-cooled exchangers screen the two spawn rows from the high
    // diagonal across the yard. Keep the cross-lane open underneath.
    solid(
      -2.91 * s,
      8.77 * s,
      5.82,
      2.13,
      2.35,
      mid - 0.22,
      s === 1 ? 'teal' : 'ochre',
      'exchanger',
    )
    plate(-2.91 * s, 8.77 * s, 6.08, 2.54, mid, 'steel', 0.22)
    solid(-3.21 * s, 7.79 * s, 5.42, 0.16, mid, mid + coverHeight, 'iron', 'screen')
    solid(-5.399 * s, 8.77 * s, 0.38, 2.02, 0, 2.35, 'oxide', 'post')
    ladder(-3.13 * s, 10.04 * s, 0, -s, 0, mid, 'Exchanger')
    // Offset gantry supports, not columns down the middle of a runway.
    for (const u of [0, 3.55])
      solid(9.61 * s, (0.33 + u) * s, 0.29, 0.31, 0, mid - 0.24, 'oxide', 'post')
    solid(16.78 * s, -4.23 * s, 2.56, 3.17, 0, 2.45, 'iron', 'machine')
    solid(20.01 * s, 12.13 * s, 3.9, 0.36, 0, coverHeight, 'sand', 'barrier')
    solid(-17.87 * s, 10.28 * s, 0.35, 4.1, 0, 2.09, 'oxide', 'screen')
  }
  arena.cables = [
    cable(0, 'Pump roof', { x: 2.2, y: crown, z: 1.12 }, { x: 10.08, y: mid, z: 10.62 }, 1.04),
    cable(
      1,
      'Generator roof',
      { x: -2.2, y: crown, z: -1.12 },
      { x: -8.82, y: mid, z: -11.75 },
      1.43,
    ),
  ]
  for (const { mast, end } of arena.cables) {
    solid(mast.x, mast.z, 0.3, 0.3, end.y, end.y + 3.09, 'ochre', 'post')
  }
  return arena
}
