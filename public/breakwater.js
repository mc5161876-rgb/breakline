import { coverHeight, structure } from './structures.js'
import { facing } from './facing.js'

// The full height of both original cargo cranes is in play. Climbing starts
// at three different levels, from the quay, Customs and a stack at mid.
export const gantryLevel = 14.78
export const basketLevel = 5.72
const quay = 3.1,
  stack = 5.7,
  roof = 6.49
const girderDepth = 3.6

export function breakwater(layout) {
  const map = layout(
    'breakwater',
    'Breakwater',
    44,
    64,
    { inner: 16, outer: 22, flat: 10, end: 23.8, top: quay },
    3.5,
    27.75,
    19.75,
    (box, zone, s, top) => {
      // Truck lanes and the cut through the middle still reach both aprons.
      box(-1, 15, 8, 2.6, 2.85, zone)
      box(5.25, 19.85, 2.6, 6.2, 2.85, zone)
      box(-5.8, 11.15, 1.85, 2.35, 1.08, 'pale')
      box(3.65, 2.45, 2.6, 8, stack, zone)
      box(-2.45, 7.75, 2.1, 2, 1.04, 'pale')
      box(5.2, 10.85, 2.5, 2.35, 2.15, 'stone')
      box(10.5, 14.8, 2.6, 8, stack, zone)
      box(-10.1, 5.15, 2.6, 6.2, 2.85, zone)
      box(13.3, 2.6, 4.65, 2.25, 2.5, 'stone')
      box(17.02, 5.6, 2, 3.6, 2.35, 'stone', top)
      box(20.7, -3.25, 2.12, 3, 1.08, 'pale', top)
    },
  )
  for (const b of map.boxes) if (b.h === stack) b.walkable = true
  const parts = structure(map)
  for (const s of [1, -1]) {
    const frame = facing(map, s)
    customs(frame, s)
    crane(frame, s)
  }
  transfer(parts)
  return map
}

function customs({ solid, plate, ladder, stairs, wall, sign }, s) {
  const paint = s === 1 ? 'oxide' : 'cobalt'
  // The full start row is protected, including beneath the laminated
  // skylight. Cut back the front eave to reveal the suspended cage.
  plate(-1.28, 29.13, 22.28, 5.62, 3.84, 'zinc', 0.36)
  plate(-9.325, 24.82, 6.19, 3, 3.84, 'zinc', 0.36)
  solid(-2.01, 24.82, 8.44, 3, 3.48, 3.84, 'zinc', 'skylight', { walkable: true })
  plate(6.035, 24.82, 7.65, 3, 3.84, 'zinc', 0.36)
  plate(0.47, 22.51, 17.78, 1.62, 3.84, 'zinc', 0.36)
  solid(0.47, 21.83, 17.78, 0.26, 3.27, 3.48, paint, 'edge')
  for (const x of [-12.05, -6.42, 6.68, 9.38]) solid(x, 23.58, 0.33, 0.36, 0, 3.48, paint, 'post')

  // Twin ground-level entrances. The scanner room has a rolling door
  // into traffic and a breachable shorter path just below the dispatcher.
  wall('x', 23.11, -15.64, -8.66, 0, 2.86, paint, [
    [-14.96, -12.54, 0, 2.49],
    [-11.52, -9.21, 0, 2.49],
  ])
  wall('x', 9.41, -15.64, -8.66, 0, 2.86, 'porcelain', [[-14.41, -11.88, 0, 2.54]])
  wall('z', -15.53, 9.52, 23, 0, 2.86, 'porcelain')
  wall('z', -8.77, 9.52, 23, 0, 2.86, paint, [
    [10.49, 12.89, 0, 2.4, true],
    [15.22, 17.68, 0, 2.56],
    [19.82, 21.96, 0.94, 2.4],
  ])
  solid(-10.33, 14.02, 2.38, 1.13, 0, coverHeight, 'steel', 'inspection')
  solid(-11.19, 18.84, 1.17, 1.72, 0, 1.03, 'safety', 'machine')
  solid(-12.58, 19.38, 0.22, 4.83, 0, 4.02, 'iron')
  stairs(-13.75, 21.73, 0, -1, 2.1, 4.76, 0, quay)

  // Half of the upstairs is a windowed office. The outdoor landing
  // projects over the cargo doors and joins the sloping sea wall.
  plate(-12.15, 13.135, 6.98, 7.67, quay)
  plate(-10.68, 20.095, 4.04, 6.25, quay)
  plate(-15.22, 20.095, 0.84, 6.25, quay)
  plate(-13.75, 22.45, 2.1, 1.54, quay)
  plate(-13.79, 8.14, 4.42, 2.32, quay)
  plate(-15.82, 9.82, 0.36, 1.04, quay)
  solid(-13.75, 22.94, 2.12, 0.18, quay, 4.05, 'iron', 'edge')
  solid(-12.89, 7.09, 2.6, 0.22, quay, 3.98, 'safety', 'edge')
  solid(-8.78, 10.61, 0.24, 2.62, quay, 4.03, paint, 'edge')
  solid(-10.14, 9.42, 2.48, 0.24, quay, 3.96, paint, 'edge')
  wall('x', 12.19, -15.64, -8.66, quay, 6.23, paint, [
    [-14.94, -12.58, quay, 5.72],
    [-11.96, -9.36, 4.14, 5.72],
  ])
  wall('x', 23.11, -15.64, -8.66, quay, 6.23, 'porcelain', [[-11.81, -9.38, 4.09, 5.69]])
  wall('z', -15.53, 12.3, 23, quay, 6.23, 'porcelain', [[14.16, 17.72, 4.08, 5.83]])
  wall('z', -8.77, 12.3, 23, quay, 6.23, 'porcelain', [
    [13.17, 16.17, 4.16, 5.72, true],
    [17.96, 21.95, 4.16, 5.72],
  ])
  solid(-10.31, 16.96, 2.05, 1.07, quay, 4.24, paint, 'desk')
  solid(-9.32, 22.19, 0.76, 0.98, quay, 5.54, 'iron', 'machine')
  plate(-12.15, 17.65, 6.98, 11.14, roof, 'steel', 0.26)
  solid(-10.26, 20.84, 2.15, 2.44, roof, 7.67, paint, 'machine')
  solid(-15.52, 15.86, 0.24, 7.56, roof, 7.26, 'iron', 'edge')
  solid(-12.15, 23.1, 6.98, 0.24, roof, 7.53, paint, 'edge')
  ladder(-10.68, 12.08, 0, 1, quay, roof, 'Customs roof')
  sign('CUSTOMS', -13.73, 2.682, 23.271, 0, 2.55, 0.31)
  sign(s === 1 ? 'INSPECTION' : 'DISPATCH', -10.34, 2.685, 23.271, 0, 2.29, 0.273)
  sign('CUSTOMS', -8.608, 3.34, 18.38, Math.PI / 2, 5.12, 0.65)
  sign('QUAY', -13.73, 5.954, 12.029, Math.PI, 2.11, 0.327)
}

function crane({ solid, plate, ladder, sign }, s) {
  const y = gantryLevel
  // A continuous walk runs along each box girder. Gaps in the low
  // wind guards leave the ladder mouths and the transfer walk clear.
  plate(0, 10.8, 43.64, girderDepth, y, 'signal', 1.47)
  for (const x of [-21.65, 21.65]) solid(x, 10.8, 0.29, 3.6, y, y + 1.05, 'iron', 'edge')
  for (const [a, b] of [
    [-21.48, -15.02],
    [-12.47, -5.52],
    [-3.15, 2.08],
    [6.32, 12.65],
    [14, 19.42],
  ])
    solid((a + b) / 2, 12.49, b - a, 0.22, y, y + 0.81, 'iron', 'edge')
  for (const [a, b] of [
    [-21.48, -15.08],
    [-12.82, -9.58],
    [-5.62, -1.41],
    [0.85, 2.62],
    [5.12, 9.92],
    [12.38, 18.54],
  ]) {
    // The west crane walk joins the inside of one of these bays.
    if (s === -1 && a < 8.92 && b > 6.28) continue
    solid((a + b) / 2, 9.11, b - a, 0.22, y, y + 0.68, 'iron', 'edge')
  }
  solid(-17.04, 11.98, 2.36, 0.74, y, y + 1.77, 'signal', 'machine')
  solid(10.95, 11.98, 2.27, 0.74, y, y + 1.49, 'signal', 'machine')
  solid(20.43, 9.24, 1.14, 0.48, quay, 13.31, 'iron', 'post')
  solid(-13.78, 12.36, 1.14, 0.48, roof, 13.31, 'iron', 'post')
  ladder(20.43, 9, 0, 1, quay, y, 'Quay crane')
  ladder(-13.78, 12.6, 0, -1, roof, y, 'Customs crane')
  // Catch a player holding forward through the transition off the rungs.
  // Openings on either side still allow a deliberate jump or drop.
  for (const [x, z, w] of [
    [20.43, 12.49, 1.74],
    [-13.78, 9.11, 1.54],
    [3.65, 12.49, 1.92],
  ])
    solid(x, z, w, 0.22, y, y + 0.76, 'safety', 'edge')
  // An exposed service ladder inside mid reaches a sheltered short
  // crossing. The second climb is offset, so it can be challenged.
  ladder(3.65, -1.55, 0, 1, 0, stack, 'Stack walk')
  plate(3.65, 8, 2.6, 3.1, stack, 'steel')
  solid(3.65, 9.24, 1.14, 0.48, stack, 13.31, 'iron', 'post')
  for (const x of [2.65, 4.65]) solid(x, 8, 0.23, 3.1, 5.09, 5.46, 'iron', 'edge')
  solid(2.44, 7.73, 0.18, 2.47, stack, stack + 0.86, 'iron', 'edge')
  ladder(3.65, 9, 0, 1, stack, y, 'Stack crane')
  // The trolley and spreader both have weight and stop projectiles.
  solid(10, 10.8, 7, 3.74, 12.65, 13.31, 'safety', 'edge')
  solid(10, 10.8, 6.6, 2.1, 9.035, 9.385, 'safety', 'edge')
  solid(8, 8.96, 2.4, 2.08, 10.68, 12.65, 'cobalt', 'desk')
  // An inspection cage hangs from the second trolley at mid-height.
  // Approach from the yard, or jump out from the Customs roof.
  plate(-3.15, 10.84, 5.64, 3.34, basketLevel, 'safety', 0.35)
  ladder(-4.31, 9.17, 0, 1, 0, basketLevel, 'Inspection cage')
  solid(-3.15, 12.4, 5.64, 0.22, basketLevel, basketLevel + 0.91, 'iron', 'edge')
  solid(-0.44, 10.73, 0.24, 3.12, basketLevel, basketLevel + 0.71, 'iron', 'edge')
  solid(-1.76, 9.28, 2.86, 0.22, basketLevel, basketLevel + 0.69, 'iron', 'edge')
  for (const x of [-5.86, -0.44])
    for (const z of [9.28, 12.4]) solid(x, z, 0.22, 0.22, basketLevel, 8.38, 'safety', 'post')
  for (const z of [9.28, 12.4]) solid(-3.15, z, 5.64, 0.22, 8.38, 8.61, 'safety', 'edge')
  solid(-3.15, 10.84, 5.67, 3.4, 12.88, 13.31, 'iron', 'edge')
  sign('CRANE  14.8', 19.05, 13.98, 8.93, Math.PI, 2.48, 0.58)
}

// A single lateral choice up high. The open run becomes a sheltered
// control cabin above the west truck lane, with a gap under either sill.
function transfer({ solid, plate, wall }) {
  const y = gantryLevel
  plate(-7.6, 0, 2.64, 18, y, 'steel')
  for (const s of [-1, 1]) {
    solid(-7.6 + s * 1.21, 5.33, 0.22, 3.36, y, y + 0.82, 'safety', 'edge')
    solid(-7.6 + s * 1.21, -5.66, 0.22, 3.99, y, y + 0.82, 'safety', 'edge')
    plate(-7.6 + s * 2.04, 0, 1.44, 5.82, y, 'zinc')
    wall('z', -7.6 + s * 2.65, -2.91, 2.91, y, y + 2.8, 'cobalt', [
      [-2.54, -0.33, y + 0.92, y + 2.46],
      [0.33, 2.54, y + 0.92, y + 2.46],
    ])
    for (const t of [-1, 1]) solid(-7.6 + s * 1.78, t * 2.8, 1.3, 0.22, y, y + 2.8, 'zinc')
  }
  solid(-9.59, 0, 1.04, 2.82, y, y + 1.18, 'cobalt', 'desk')
  plate(-7.6, 0, 5.76, 6.08, y + 3.04, 'steel')
}
