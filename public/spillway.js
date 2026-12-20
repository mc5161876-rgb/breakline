import { facing } from './facing.js'

// The original pumps and both ramp lanes stay in place. A shallow slab
// over each motor leaves full head clearance on either side at deck level.
// Each ladder opens behind a pier, with a way out at the opposite end.
export const cabLevel = 4.54
export const chase = { z: 7.48, depth: 2.08, bottom: 3.1, top: 4.73 }
export function pumpStations(map) {
  for (const s of [1, -1]) {
    const { wall, solid, plate, sign, ladder } = facing(map, s)
    const crane = s === 1
    const finish = crane ? 'safety' : 'teal'
    // The overhead pipe chase is carried by the starter housing. Its
    // underside clears a full-height runner, while its depth screens the
    // back of the yard from both operator stations, even with glass gone.
    // The central run must also clear the climb over the low casing.
    // Deeper returns at the ends shield the outside spawn shoulders.
    solid(0, chase.z, 15.26, chase.depth, chase.bottom, chase.top, 'iron', 'edge')
    solid(1.75, 8.45, 4.92, 0.42, 2.55, chase.bottom, 'steel', 'edge')
    for (const end of [-1, 1]) {
      solid(7.21 * end, 8.02, 0.84, 1, 2.59, chase.bottom, 'iron', 'edge')
      solid(7.21 * end, 9.05, 0.84, 1.06, 2.59, 4.44, 'iron', 'edge')
    }
    const top = cabLevel + 2.74
    const title = crane ? 'Wharf crane' : 'Tide gauge'
    plate(-11.46, 0.9, 3.88, 2.45, cabLevel, 'steel', 0.29)
    // Both operators can see the yard or break the glass from outside.
    wall(
      'z',
      -9.61,
      -0.325,
      2.125,
      cabLevel,
      top,
      finish,
      [[0.02, 1.78, cabLevel + 1.05, cabLevel + 2.32, 'glass']],
      0.18,
    )
    wall(
      'z',
      -13.31,
      -0.325,
      2.125,
      cabLevel,
      top,
      finish,
      [[0.14, 1.66, cabLevel + 1.28, cabLevel + 2.24]],
      0.18,
    )
    const entry = -11.61
    for (const dir of [-1, 1]) {
      const z = 0.9 + dir * 1.225
      ladder(entry, z, 0, -dir, 2, cabLevel, title)
      wall(
        'x',
        z - dir * 0.09,
        -13.22,
        -9.7,
        cabLevel,
        top,
        finish,
        [[entry - 0.68, entry + 0.68, cabLevel, cabLevel + 2.4]],
        0.18,
      )
      sign(
        crane ? 'WHARF  7' : 'TIDE  2',
        -10.32,
        cabLevel + 1.97,
        z + dir * 0.052,
        dir < 0 ? Math.PI : 0,
        0.98,
        0.25,
      )
    }
    solid(-12.84, 0.9, 0.74, 2.06, cabLevel, cabLevel + 1.14, 'iron', 'desk')
    plate(-11.46, 0.9, 4.13, 2.67, top + 0.22, finish, 0.22)
    sign(crane ? 'CRANE' : 'TIDES', -9.483, cabLevel + 0.68, 0.9, Math.PI / 2, 1.65, 0.42)
  }
}
