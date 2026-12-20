import { facing } from './facing.js'
import { structure } from './structures.js'

const half = Math.PI / 2
export const peaks = { loft: 3.36, summit: 8.4, watch: 11.98, crown: 15.47 }

function lodge(map, s) {
  const { solid, wall, plate, stairs, ladder, sign } = facing(map, s)
  const { loft } = peaks,
    ceiling = loft - 0.24,
    roof = 6.68
  const paint = s > 0 ? 'timber' : 'larch'
  // Keep an offset entrance on each face. The chimney blocks a straight
  // spawn-to-spawn shot if both windows have been shot out.
  wall('x', 21.78, -7.21, 2.37, 0, ceiling, paint, [
    [-5.9, -3.36, 1.14, 2.6, true],
    [-1.29, 0.93, 0, 2.63],
  ])
  wall('x', 15.32, -7.21, 2.37, 0, ceiling, paint, [
    [-6.35, -4.05, 0, 2.63],
    [-2.47, 0.31, 1.06, 2.55, true],
  ])
  wall('z', -7.1, 15.43, 21.67, 0, ceiling, paint, [[17.53, 19.59, 1.03, 2.5]])
  wall('z', 2.26, 15.43, 21.67, 0, ceiling, paint, [
    [16.06, 18.1, 0, 2.66],
    [19.18, 21.04, 1.12, 2.58],
  ])
  solid(-2.42, 18.55, 9.15, 6.24, 0, 0.042, 'timber', 'plate', { walkable: true })
  solid(-3.54, 18.45, 2.72, 1.07, 0, 1.04, 'walnut')
  solid(-1.63, 18.45, 1.1, 1.35, 0, ceiling, 'sand')
  plate(-2.42, 18.55, 9.58, 6.68, loft, 'timber')
  sign(s > 0 ? 'RESCUE' : 'RANGERS', -3.27, 2.85, 21.927, 0, 3.15, 0.35)
  sign(s > 0 ? 'SOUTH' : 'NORTH', -5.22, 2.88, 15.179, Math.PI, 2.05, 0.31)
  // A gallery at the top of the external stairs wraps a second room.
  // The short rear ladder lets a defender flank the stairs from inside.
  stairs(-8.22, 21.72, 0, -1, 1.91, 4.69, 0, loft, 'pine')
  plate(-8.22, 16.12, 2.02, 1.82, loft, 'timber')
  solid(-8.96, 15.59, 0.26, 0.27, 0, ceiling, 'walnut', 'post')
  ladder(1.68, 21.89, 0, -1, 0, loft, 'Lodge balcony')
  const lintel = loft + 2.61
  wall('x', 16.76, -5.74, 0.38, loft, roof - 0.24, 'pine', [
    [-5.16, -3.13, loft, lintel],
    [-2.63, -0.13, loft + 1.06, lintel],
  ])
  wall('x', 20.16, -5.74, 0.38, loft, roof - 0.24, 'pine', [
    [-5.23, -2.67, loft + 0.97, lintel],
    [-2.27, -0.26, loft, lintel],
  ])
  wall('z', -5.63, 16.87, 20.05, loft, roof - 0.24, 'pine', [[17.51, 19.44, loft, lintel]])
  wall('z', 0.27, 16.87, 20.05, loft, roof - 0.24, 'pine', [
    [17.43, 19.51, loft + 1.1, lintel, 'glass'],
  ])
  plate(-2.68, 18.46, 6.12, 3.62, roof, 'walnut')
  solid(-1.63, 18.45, 1.1, 1.15, loft, roof - 0.24, 'sand')
  solid(-3.74, 19.58, 1.96, 0.82, loft, loft + 0.53, 'timber')
  solid(-1.63, 18.45, 0.8, 0.89, roof, roof + 1.32, 'sand')
  ladder(0.38, 17.47, -1, 0, loft, roof, 'Lodge roof')
  for (const x of [-2.28, -0.39]) solid(x, 15.29, 1.76, 0.16, loft, loft + 0.76, 'timber', 'edge')
}

function watchtower(map) {
  const { solid, plate, wall, stairs, ladder, sign } = structure(map)
  const { summit, watch, crown } = peaks
  // The lookout stands on four legs over the west summit. Keep the old
  // hiking route open under the deck. Cut both the stair and ladder wells.
  for (const x of [-19.73, -12.25])
    for (const z of [-5.29, 2.85]) solid(x, z, 0.39, 0.38, 0, watch - 0.24, 'walnut', 'post')
  stairs(-17.65, -3.78, 0, 1, 1.53, 4.85, summit, watch, 'pine')
  ladder(-14.83, -0.72, 0, 1, summit, watch, 'Fire watch')
  solid(-14.83, -0.56, 1.21, 0.32, summit, watch - 0.24, 'walnut')
  const strips = [
    [-20.17, -18.55, -5.78, 3.32],
    [-18.55, -16.75, -5.78, -4.53],
    [-18.55, -16.75, 1.07, 3.32],
    [-16.75, -15.62, -5.78, 3.32],
    [-15.62, -14.04, -5.78, -2.43],
    [-15.62, -14.04, -0.72, 3.32],
    [-14.04, -11.77, -5.78, 3.32],
  ]
  for (const [a, b, c, d] of strips) plate((a + b) / 2, (c + d) / 2, b - a, d - c, watch, 'timber')
  const sill = watch + 0.92,
    lintel = watch + 2.62
  wall('x', -4.66, -19.06, -12.93, watch, crown - 0.24, 'oxide', [
    [-18.55, -16.16, sill, lintel, 'glass'],
    [-15.67, -13.49, sill, lintel],
  ])
  wall('x', 1.36, -19.06, -12.93, watch, crown - 0.24, 'oxide', [
    [-18.62, -16.46, watch, lintel],
    [-15.98, -13.49, sill, lintel],
  ])
  wall('z', -18.95, -4.55, 1.25, watch, crown - 0.24, 'oxide', [
    [-4.06, -2.22, sill, lintel],
    [-1.37, 0.78, sill, lintel],
  ])
  wall('z', -13.04, -4.55, 1.25, watch, crown - 0.24, 'oxide', [
    [-2.38, -0.15, watch, lintel],
    [0.05, 1.01, sill, lintel],
  ])
  solid(-14.74, -3.84, 2.09, 1.08, watch, watch + 0.89, 'timber')
  plate(-15.995, -1.65, 6.13, 6.24, crown, 'iron')
  ladder(-12.93, -3.46, -1, 0, watch, crown, 'Weather station')
  ladder(-19.06, -1.79, 1, 0, watch, crown, 'Weather station')
  for (const x of [-18.07, -14.02])
    solid(x, x < -16 ? -0.18 : -1.23, 1.18, 1.36, crown, crown + 1.08, 'spruce', 'machine')
  sign('FIRE WATCH', -12.89, watch + 2.93, -1.55, half, 3.88, 0.45)
  sign('WEST PEAK', -15.99, watch + 2.93, 1.514, 0, 3.81, 0.43)
  for (const z of [-5.67, 3.21])
    for (const x of [-18.56, -13.41]) solid(x, z, 3.06, 0.18, watch, watch + 0.83, 'walnut', 'edge')
}

export const span = { west: -12.31, east: 12.89, z: -1.65, count: 36, depth: 2.15 }
export function bridgeLevel(t) {
  return peaks.summit - 1.51 * 4 * t * (1 - t)
}

function suspensionBridge(map) {
  const { solid, plate, stairs, sign } = structure(map)
  const { west, east, z, count, depth } = span,
    { summit } = peaks
  // Each panel follows a shallow catenary approximation. The exact same
  // heights define the treads and the hanger ends in the renderer.
  plate(-13.19, z, 1.76, 2.95, summit, 'timber')
  plate(14.89, z, 4, 2.95, summit, 'timber')
  stairs(15.65, 5.47, 0, -1, 1.82, 5.645, 5.6, summit, 'timber')
  const width = (east - west) / count
  for (let i = 0; i < count; i++) {
    const fraction = (i + 0.5) / count
    const top = bridgeLevel(fraction)
    solid(
      west + width * (i + 0.5),
      z,
      width,
      depth,
      top - 0.237,
      top,
      i % 3 === 1 ? 'larch' : 'timber',
      'tread',
      { walkable: true, step: true, dx: fraction < 0.5 ? -1 : 1, dz: 0 },
    )
  }
  for (const s of [-1, 1]) {
    const x = s < 0 ? west - 0.31 : east + 0.43
    for (const dir of [-1, 1]) solid(x, z + dir * 1.254, 0.345, 0.308, 0, 11.62, 'walnut', 'post')
    solid(x, z, 0.345, 2.81, 11.62, 11.98, 'timber')
    sign(s < 0 ? 'WEST PEAK' : 'EAST PEAK', x + s * 0.202, 11.31, z, half * s, 2.12, 0.4)
  }
  for (const v of [-2.81, -0.48]) solid(16.62, v, 0.34, 0.34, 0, summit - 0.24, 'walnut', 'post')
}

export function ridgeRoutes(map) {
  for (const s of [1, -1]) lodge(map, s)
  watchtower(map)
  suspensionBridge(map)
  return map
}
