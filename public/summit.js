import { facing } from './facing.js'
import { structure } from './structures.js'

const cable = 7.05
const half = Math.PI / 2

// The ticket hall, boarding gallery and high platforms line up vertically.
// The centre and side catwalks leave the full original underpass open.
function terminal(map, s) {
  const { plate, solid, stairs, wall, ladder, sign } = facing(map, s)
  const mid = map.deck.top
  const line = s === 1 ? 'signal' : 'cobalt'
  const platform = s === 1 ? 'PLATFORM 01' : 'PLATFORM 02'
  const ceiling = mid - 0.31
  plate(-1.1, 9.225, 8.9, 5.55, mid, 'zinc', 0.31)
  wall('x', 11.89, -5.55, 3.35, 0, ceiling, 'porcelain', [
    [-5.05, -3.23, 0, 2.58],
    [1.83, 2.85, 1.09, 2.34],
  ])
  wall('x', 6.56, -5.55, 3.35, 0, ceiling, 'porcelain', [
    [-2.15, 0.1, 0, 2.56],
    [0.78, 2.75, 1.08, 2.31, true],
  ])
  wall('z', -5.44, 6.67, 11.78, 0, ceiling, line, [[8.89, 10.96, 0, 2.6]])
  wall('z', 3.24, 6.67, 11.78, 0, ceiling, line, [[8.52, 10.78, 0, 2.52, true]])
  solid(-3.83, 7.48, 2.46, 1.47, 0, 2.29, 'steel', 'machine')
  solid(0.26, 9.97, 2.67, 0.73, 0, 1.05, 'cobalt', 'desk')
  sign('TICKETS', -4.14, 2.89, 12.045, 0, 2.16, 0.44)
  sign(platform, -1, 2.89, 6.405, Math.PI, 2.84, 0.42)

  // A sheltered route from either arm of the armour bridge. The short
  // wing goes directly to the ramp. The other drops behind the bridge.
  plate(-8.775, 7.2, 6.45, 1.5, mid, 'steel')
  solid(-8.61, 7.87, 3.64, 0.16, mid, mid + 0.86, line, 'edge')
  plate(1.84, 4.725, 1.92, 3.45, mid, 'steel')
  solid(2.72, 4.93, 0.16, 2.16, mid, mid + 0.85, line, 'edge')
  stairs(0.48, 18.02, 0, -1, 1.88, 6.02, 0, mid, 'steel')
  ladder(3.35, 7.5, -1, 0, 0, mid, 'Boarding gallery')

  // The operations booth can be entered from either face. Its side
  // shutter opens a crossfire onto the ramp and the boarding ladder.
  const lid = cable - 0.28
  plate(-0.075, 8.425, 6.85, 3.95, cable, 'steel', 0.28)
  for (const x of [-3.18, 3.04])
    for (const z of [6.79, 10.03]) solid(x, z, 0.32, 0.34, mid, lid, 'zinc', 'post')
  wall('x', 9.96, -2.95, 1.24, mid, lid, line, [[-1.76, 0.24, mid, mid + 2.46]])
  wall('x', 7.36, -2.95, 1.24, mid, lid, line, [[-2.39, -0.57, mid + 0.89, mid + 2.37]])
  wall('z', -2.84, 7.47, 9.85, mid, lid, 'zinc', [[7.76, 9.57, mid + 0.96, mid + 2.4, true]])
  wall('z', 1.13, 7.47, 9.85, mid, lid, 'zinc', [[7.82, 9.45, mid, mid + 2.41]])
  solid(-1.56, 7.85, 1.76, 0.6, mid, mid + 0.96, 'steel', 'desk')
  solid(-4.93, 10.91, 0.93, 1.49, mid, mid + 1.12, line, 'machine')
  sign('GONDOLA', -0.8, 6.38, 10.11, 0, 2.96, 0.52)
  ladder(-3.5, 8.28, 1, 0, mid, cable, 'West boarding ladder')
  ladder(2.12, 10.4, 0, -1, mid, cable, 'Rear boarding ladder')
  solid(-0.93, 10.26, 3.41, 0.25, cable, cable + 1.04, line, 'screen')
  solid(3.22, 7.95, 0.24, 2.94, cable, cable + 0.82, line, 'edge')
  solid(-3.25, 6.82, 0.33, 0.41, cable, 11.73, 'steel', 'post')
  solid(3.08, 6.82, 0.33, 0.41, cable, 11.73, 'steel', 'post')
  solid(-0.08, 6.82, 6.82, 0.5, 11.73, 12.21, 'safety', 'edge')

  // Two stationary cable cars hang over the bridge. Each has one open
  // lookout and frosted glass facing the opposing line. The narrow service
  // runs join at the centre so a runner can switch cabins mid-crossing.
  const car = 1.85
  plate(car, 2.25, 2.78, 3.3, cable, line, 0.31)
  plate(car, 5.175, 1.46, 2.55, cable, 'iron', 0.17)
  plate(car, -2.925, 1.46, 7.05, cable, 'iron', 0.17)
  solid(2.51, -2.94, 0.14, 3.07, cable, cable + 0.77, 'zinc', 'edge')
  solid(1.19, 5.33, 0.14, 1.97, cable, cable + 0.77, 'zinc', 'edge')
  const roof = 9.81
  for (const z of [0.69, 3.81])
    wall('x', z, 0.46, 3.24, cable, roof, line, [[1.13, 2.57, cable, cable + 2.36]], 0.18)
  for (const x of [0.55, 3.15]) {
    wall(
      'z',
      x,
      0.78,
      3.72,
      cable,
      roof,
      line,
      [[1.07, 3.43, cable + 0.81, cable + 2.35, x < 1 && 'glass']],
      0.18,
    )
    solid(x < 1 ? 0.82 : 2.88, 2.25, 0.36, 1.84, cable, cable + 0.44, 'iron', 'edge')
  }
  plate(car, 2.25, 2.86, 3.38, 10.01, 'porcelain', 0.2)

  // Covered starts protect the entire four-player line from the new
  // high angles, while leaving the practice target and lateral exits free.
  plate(-2.75, 23.33, 10.72, 10.48, 3.25, 'porcelain', 0.23)
  for (const x of [-7.86, 2.34])
    for (const z of [18.35, 28.31]) solid(x, z, 0.27, 0.28, 0, 3.02, 'zinc', 'post')
  sign('BASE CAMP', -2.88, 2.95, 18.02, Math.PI, 4.11, 0.46)
}

export function summit(layout) {
  const map = layout(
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
      for (const x of [-9.65, -4.1, 4.1, 9.65]) box(x, 2.5, 0.85, 0.95, top - 0.56, 'pier')
      box(-4, 2.83, 4.2, 0.34, 1.05, 'parapet', top)
      box(9.25, 2.83, 4.5, 0.34, 1.05, 'parapet', top)
      box(4.6, 5.5, 2.6, 2.2, 1.05, 'pale')
      box(-9.6, 4.88, 2.7, 2.4, 1.05, 'pale')
      box(-9.65, 17.5, 3.3, 4.8, 3.4, 'stone')
      box(9.7, 11.7, 3.15, 6, 4.2, zone)
      box(4.6, 17.65, 2.8, 2.9, 2.75, 'stone')
      box(13.8, 4.6, 2.65, 3.6, 2.7, zone, top)
      box(18.56, -3.65, 2.8, 3.4, 1.05, 'pale', top)
      box(13.8, 25.7, 4.4, 3.3, 3.3, zone)
    },
  )
  for (const s of [-1, 1]) terminal(map, s)
  structure(map).plate(0, 0, 2.24, 1.02, cable, 'safety', 0.17)
  return map
}
