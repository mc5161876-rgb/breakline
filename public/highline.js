import { facing } from './facing.js'
import { structure } from './structures.js'

// The offset sidings, exposed rails and foot contacts share these dimensions.
export const siding = { center: 2.8, halfGauge: 0.72 }
export const yard = { bed: 0.57, roof: 3.72, bridge: 5.33, signal: 8.84 }

function boxcar(map, s) {
  const { solid, plate, stairs, ladder, wall } = facing(map, s)
  const { bed, roof, bridge } = yard
  const x = -siding.center,
    paint = s > 0 ? 'oxide' : 'cobalt'
  // The doors are offset. Cutting through a wagon requires a turn and
  // gives the defender one sheltered bay at either end of the car.
  plate(x, 5.1, 3.1, 7.8, bed, 'iron', bed)
  plate(x, 5.1, 3.1, 7.8, roof, 'steel')
  wall('x', 8.91, x - 1.55, x + 1.55, bed, roof - 0.24, paint, [], 0.18)
  wall(
    'x',
    1.29,
    x - 1.55,
    x + 1.55,
    bed,
    roof - 0.24,
    paint,
    [[x - 0.95, x + 0.95, bed + 1.02, bed + 2.44, true]],
    0.18,
  )
  wall('z', x - 1.46, 1.38, 8.82, bed, roof - 0.24, paint, [[2.26, 4.69, bed, bed + 2.55]], 0.18)
  wall('z', x + 1.46, 1.38, 8.82, bed, roof - 0.24, paint, [[5.19, 7.62, bed, bed + 2.55]], 0.18)
  stairs(x - 2.39, 3.475, 1, 0, 2.36, 0.84, 0, bed, 'iron')
  stairs(x + 2.39, 6.405, -1, 0, 2.36, 0.84, 0, bed, 'iron')
  // Signal equipment masks the narrow gap between the two offset cars.
  // A single diagonal step out of spawn used to reveal the other end.
  solid(-0.51, 3.755, 1.48, 0.7, 0, 2.18, 'iron', 'machine')
  solid(x - 0.81, 7.72, 0.95, 1.65, bed, bed + 1.08, 'timber')
  // Each roof is a real intermediate level. Both side and rear approaches
  // lead to stairs up to the signal room, preserving the track below.
  ladder(x - 1.55, 7.41, 1, 0, 0, roof, 'Freight roof')
  ladder(x + 0.96, 9, 0, -1, 0, roof, 'Freight roof')
  // Catch the side approach without narrowing the rear ladder run.
  solid(x + 1.47, 7.33, 0.14, 1.55, roof, roof + 0.52, 'safety', 'edge')
  stairs(x, 5.65, 0, -1, 1.86, 3.25, roof, bridge, 'zinc')
}

function switchingRoom(map, s) {
  const { solid, wall, ladder, plate, sign } = facing(map, s)
  const { bridge } = yard,
    h = bridge - 0.24,
    paint = s > 0 ? 'cobalt' : 'oxide'
  // A personnel passage opens onto the ballast. The cut in the roof lies
  // directly over the ladder, with enough headroom on either side.
  for (const z of [-3.27, 3.27])
    wall('x', z, 7.61, 11.39, 0, h, 'zinc', [
      [8.33, 10.59, 0, 2.68],
      [10.71, 11.18, 1.12, 2.5],
    ])
  wall('z', 11.28, -3.16, 3.16, 0, h, paint, [[-1.89, 0.83, 3.44, 4.87]])
  wall('z', 7.72, -3.16, 3.16, 0, h, paint, [
    [-2.58, -0.47, 0, 2.63],
    [0.68, 2.76, 1.02, 2.57, true],
  ])
  solid(10.72, -1.17, 0.76, 2.62, 0, 1.23, 'iron', 'desk')
  plate(9.5, -2.28, 3.78, 2.2, bridge, 'iron')
  plate(11.03, 2.28, 0.72, 2.2, bridge, 'iron')
  plate(8.1, 2.28, 0.98, 2.2, bridge, 'iron')
  plate(9.63, 3.06, 2.08, 0.64, bridge, 'iron')
  solid(9.59, 1.06, 1.04, 0.24, 0, h, 'iron')
  ladder(9.59, 1.18, 0, -1, 0, bridge, 'Signal bridge')
  solid(9.59, -3.27, 2.3, 0.19, bridge, bridge + 0.74, 'safety', 'edge')
  ladder(12.81, 0, -1, 0, 2.5, bridge, 'Signal bridge')
  sign('SWITCHGEAR', 9.49, 3.25, 3.411, 0, 2.85, 0.42)
  sign(s > 0 ? 'EAST' : 'WEST', 7.57, 3.27, -1.45, -Math.PI / 2, 1.72, 0.43)
}

function signalBridge(map) {
  const { plate } = structure(map)
  const { bridge, signal } = yard
  plate(0, 0, 9.1, 4.8, bridge, 'steel')
  plate(0, 0, 9.1, 4.8, signal, 'spruce')
  for (const s of [1, -1]) {
    const { solid, plate, wall, ladder, sign } = facing(map, s)
    plate(8.68, 0, 8.26, 2.36, bridge, 'steel')
    wall('x', 2.29, -4.55, 4.55, bridge, signal - 0.24, 'spruce', [
      [-3.89, -1.71, bridge, bridge + 2.64],
      [-1.36, 1.04, bridge + 1.03, bridge + 2.63],
      [1.37, 3.96, bridge + 1.03, bridge + 2.63, true],
    ])
    wall('z', 4.44, -2.18, 2.18, bridge, signal - 0.24, 'spruce', [
      [-1.09, 1.09, bridge, bridge + 2.67],
    ])
    solid(1.41, 1.71, 3.75, 0.74, bridge, bridge + 0.97, 'zinc', 'desk')
    solid(-2.88, 0.03, 0.26, 0.32, bridge, signal - 0.24, 'safety', 'post')
    sign('HIGHLINE', -0.14, bridge + 2.93, 2.44, 0, 2.51, 0.46)
    plate(5.07, -1.75, 1.04, 1.14, bridge, 'steel')
    ladder(4.55, -1.68, -1, 0, bridge, signal, 'Signal roof')
    solid(1.67, 0.97, 1.83, 1.18, signal, signal + 0.97, 'zinc', 'machine')
    // A knee wall protects one side of each bridge approach. The other
    // remains open so a player can drop to the yard instead of turning back.
    solid(6.59, -1.09, 1.67, 0.18, bridge, bridge + 0.98, 'safety', 'screen')
  }
}

export function highline(layout) {
  const map = layout(
    'highline',
    'Highline',
    34,
    48,
    { inner: 11.5, outer: 17, flat: 7, end: 16.5, top: 2.5 },
    3,
    20,
    12,
    (box, zone, s, top) => {
      box(2.89, 14.2, 4.9, 2.4, 2.55, 'stone')
      box(4.05, 1.95, 1.9, 1.9, 1.12, 'pale')
      box(-8.95, 12.35, 3.3, 4.2, 2.9, zone)
      box(8.45, 6.4, 1.8, 4.1, 1.05, 'pale')
      box(12.7, 4.9, 2.4, 3.8, 2.6, 'stone', top)
      box(15.95, -3.75, 2.1, 4.25, 1.15, 'pale', top)
      box(12.35, 19.8, 3.6, 2.2, 2.75, zone)
    },
  )
  for (const s of [1, -1]) {
    boxcar(map, s)
    switchingRoom(map, s)
  }
  signalBridge(map)
  return map
}
