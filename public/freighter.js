import { shipLayout } from './ship-layout.js'

// Four connected heights. The end galleries reach the freight roofs via
// offset gangways. Spot a ladder on either roof and take the short route to
// the jib, or climb the original tower face straight from the hatch covers.
const stackHeight = 5.24,
  boom = 9.5
export function freighter() {
  const width = 28,
    depth = 66
  const { boxes, ladders, panels, frame } = shipLayout()
  for (const s of [1, -1]) {
    const { solid, centered, ladder, shutter } = frame(s)
    centered(14.3, 0, 0.6, depth, 1.94, 'rail')
    centered(0, 33.3, 29.2, 0.6, 1.94, 'rail')
    centered(0, 14.25, 7.55, 2.48, 2.62, 'cargo')
    // A low armored loading apron masks the spawn row from both jibs.
    // Step out on top of the transverse container via a second route.
    solid(-3.64, 19.43, 3.64, 25.8, 2.4, 2.62, 'walkway')
    solid(1.19, 15.49, 3.64, 19.43, 2.4, 2.62, 'walkway')
    for (const x of [-3.5, 3.5]) centered(x, 19.56, 0.28, 0.26, 2.4, 'hoistPost')
    solid(-3.64, 19.43, -1.68, 19.66, 2.62, 3.18, 'coaming')
    ladder(3.64, 21.83, -1, 0, 2.62, 'Loading apron')
    centered(9.5, 19.6, 2.48, 6.12, stackHeight, 'cargo')
    centered(-9, 16.5, 5.9, 2.48, 2.62, 'cargo')
    centered(-6.7, 22.65, 2.95, 1.56, 2.16, 'locker')
    // Align each locker with the low crate across the aisle. Both
    // routes to the pickup stay clear of the reefer doors.
    centered(-2.36, 8.95, 3.18, 1.56, 2.12, 'locker')
    centered(1.65, 8.95, 2.1, 1.95, 1.08, 'pale')
    centered(-10.2, 11.35, 2.4, 1.85, 1.08, 'pale')
    centered(7.5, 3.09, 1.8, 2.42, 1.07, 'pale')

    // A refrigerated through-container with a breach toward the inner
    // aisle. An unbroken upper container carries the two gangways.
    solid(6.01, 6.49, 6.17, 8.11, 0, 2.44, 'reefer')
    solid(6.01, 10.35, 6.17, 12.61, 0, 2.44, 'reefer')
    shutter(6.09, 9.23, 0.12, 2.24, 0, 2.44)
    solid(8.33, 6.49, 8.49, 12.61, 0, 2.44, 'reefer')
    solid(6.01, 6.49, 8.49, 12.61, 2.44, 2.62, 'reeferRoof')
    centered(7.25, 9.55, 2.48, 6.12, 2.62, 'cargo', 2.62)
    solid(8.26, 22.66, 10.74, 25.8, 5.02, stackHeight, 'walkway')
    solid(7.01, 12.61, 9.73, 16.54, 5.02, stackHeight, 'walkway')
    solid(7.01, 13.91, 7.2, 16.54, stackHeight, 5.79, 'coaming')
    solid(9.54, 13.94, 9.73, 16.54, stackHeight, 6.15, 'coaming')
    solid(10.55, 22.66, 10.74, 25.8, stackHeight, 5.79, 'coaming')
    ladder(10.74, 20.58, -1, 0, stackHeight, 'Container tops')
    // A low toe board catches the step off a ladder. Go around either
    // end toward the long crane run or the gallery, or jump over it.
    solid(8.26, 19.14, 8.45, 22.03, stackHeight, 6.04, 'coaming')

    // Two real approaches to each walkable crane. The exposed run has
    // waist cover at the ends, open drops onto the roofs between them.
    centered(12.83, 10.15, 2.32, 2.5, boom, 'crane')
    ladder(12.83, 11.4, 0, -1, boom, 'Crane walk')
    solid(-4.68, 9.11, 11.67, 11.19, 9.15, boom, 'jib')
    ladder(7.25, 11.19, 0, -1, boom, 'Crane walk', stackHeight)
    solid(13.72, 8.9, 13.99, 11.4, boom, 10.53, 'craneShield')
    solid(11.67, 8.9, 13.72, 9.11, boom, 10.53, 'craneShield')
    solid(8.66, 9.11, 11.67, 9.31, boom, 10.42, 'craneShield')
    solid(8.66, 10.99, 11.67, 11.19, boom, 10.42, 'craneShield')
    for (const x of [8.77, 11.56]) {
      for (const z of [9.21, 11.09]) centered(x, z, 0.22, 0.2, 1.7, 'hoistPost', 10.42)
    }
    solid(8.56, 9.03, 11.77, 11.27, 12.12, 12.37, 'cabRoof')
    solid(-4.68, 9.11, -4.48, 11.19, boom, 10.31, 'craneShield')
    solid(-4.48, 9.11, -1.9, 9.27, boom, 10.31, 'craneShield')
    solid(-4.48, 11.03, -1.9, 11.19, boom, 10.04, 'craneShield')
    solid(0.82, 11.03, 4.36, 11.19, boom, 10.18, 'craneShield')
    solid(4.36, 9.11, 7.08, 9.27, boom, 10.05, 'craneShield')
    centered(-3.91, 10.15, 0.72, 0.92, 0.79, 'hook', 5.46)

    // The bridge and machine bay have the same protected spawn and
    // sightline to the practice target. Their far wings have different exits.
    const rear = s === 1,
      edge = rear ? -9.62 : -7.36
    solid(edge, 25.8, -6.16, 26.08, 0, 5.02, 'hullPanel')
    solid(-6.16, 25.8, -3.57, 26.08, 0, 5.02, 'hullPanel')
    solid(3.57, 25.8, 5.04, 26.08, 0, 5.02, 'hullPanel')
    solid(7.32, 25.8, 10.74, 26.08, 0, 5.02, 'hullPanel')
    solid(-3.57, 25.8, 3.57, 26.08, 2.62, 5.02, 'hullPanel')
    solid(5.04, 25.8, 7.32, 26.08, 3.17, 5.02, 'hullPanel')
    solid(10.45, 26.08, 10.74, 27.4, 0, 5.02, 'hullPanel')
    solid(10.45, 30.25, 10.74, 32.92, 0, 5.02, 'hullPanel')
    solid(edge, 32.62, 10.45, 32.92, 0, 5.02, 'hullPanel')
    solid(edge, 26.08, edge + 0.29, 27.4, 0, 5.02, 'hullPanel')
    solid(edge, 30.25, edge + 0.29, 32.62, 0, 5.02, 'hullPanel')
    solid(edge, 25.8, 10.74, 32.92, 5.02, stackHeight, 'serviceLevel')
    ladder(-4.81, 25.8, 0, 1, stackHeight, rear ? 'Wheelhouse' : 'Machine roof')
    if (rear) {
      solid(-8.29, 28.64, -6.6, 30.4, 0, 2.23, 'switchgear')
      solid(5.36, 29.64, 8.59, 30.83, 0, 1.13, 'manifest')
      // Exit to a perimeter balcony, or stay inside and use the windows.
      solid(-9.62, 25.8, -5.64, 26.03, stackHeight, 6.16, 'coaming')
      solid(-3.98, 25.8, 0.14, 26.03, stackHeight, 6.16, 'coaming')
      solid(2.14, 25.8, 6.84, 26.03, stackHeight, 6.16, 'coaming')
      solid(-9.62, 32.62, 10.74, 32.92, stackHeight, 8.32, 'hullPanel')
      for (const x of [-9.44, 7.02]) {
        solid(x - 0.18, 26.96, x + 0.18, 27.63, stackHeight, 8.32, 'hullPanel')
        solid(x - 0.18, 29.94, x + 0.18, 32.62, stackHeight, 8.32, 'hullPanel')
      }
      solid(-9.26, 26.96, -6.78, 27.2, stackHeight, 6.25, 'hullPanel')
      solid(-3.34, 26.96, 3.51, 27.2, stackHeight, 6.25, 'hullPanel')
      solid(-6.78, 26.96, -3.34, 27.2, 7.91, 8.32, 'hullPanel')
      solid(-3.34, 26.96, -3.08, 27.2, 6.25, 8.32, 'hullPanel')
      solid(3.28, 26.96, 3.51, 27.2, 6.25, 8.32, 'hullPanel')
      solid(-3.08, 26.96, 3.28, 27.2, 7.91, 8.32, 'hullPanel')
      solid(-9.72, 26.75, 7.32, 33.07, 8.32, 8.68, 'bridgeRoof')
      solid(-6.84, 29.74, -4.81, 30.68, stackHeight, 6.42, 'manifest')
      solid(-1.77, 28.53, 1.82, 29.73, stackHeight, 6.46, 'helm')
      solid(3.21, 30.83, 5.54, 32.62, stackHeight, 7.89, 'switchgear')
    } else {
      solid(-6.02, 28.83, -4.41, 30.34, 0, 2.68, 'switchgear')
      solid(6.89, 28.94, 8.88, 30.77, 0, 2.59, 'pump')
      solid(-7.36, 25.8, -5.68, 26.04, stackHeight, 6.16, 'coaming')
      solid(-4, 25.8, -0.43, 26.04, stackHeight, 6.16, 'coaming')
      solid(2.89, 25.8, 6.12, 26.04, stackHeight, 6.16, 'coaming')
      solid(-7.36, 32.66, 10.74, 32.92, stackHeight, 6.4, 'coaming')
      solid(-7.36, 25.8, -7.12, 32.66, stackHeight, 6.16, 'coaming')
      solid(-1.32, 29.16, 1.9, 31.78, stackHeight, 7.6, 'pump')
      solid(5.63, 27.95, 7.02, 30.16, stackHeight, 6.31, 'switchgear')
    }
    solid(10.5, 25.8, 10.74, 32.66, stackHeight, 6.16, 'coaming')
  }
  const { solid, centered, ladder, shutter } = frame()
  // The crosswise reefer has a boarded side facing the aft crane.
  // A converted load office overlooks it from the opposite stack.
  solid(-8.71, -0.2, -2.59, -0.04, 0, 2.44, 'reefer')
  solid(-8.71, 2.12, -6.64, 2.28, 0, 2.44, 'reefer')
  solid(-4.64, 2.12, -2.59, 2.28, 0, 2.44, 'reefer')
  shutter(-5.64, 2.2, 2, 0.12, 0, 2.44)
  solid(-8.71, -0.2, -2.59, 2.28, 2.44, 2.62, 'reeferRoof')
  centered(-5.65, 1.04, 6.12, 2.48, 2.62, 'cargo', 2.62)
  centered(4.47, -0.78, 2.48, 8.4, 2.62, 'cargo')
  loadControl(frame())
  centered(-11.2, -2.45, 2.48, 6.12, 2.62, 'cargo')
  centered(10.39, -5.96, 5.46, 2.48, 2.62, 'cargo')
  solid(3.62, 3.42, 7.87, 6.49, 5.02, stackHeight, 'walkway')
  solid(-8.08, -6.49, -5.93, -0.2, 5.02, stackHeight, 'walkway')
  solid(-6.11, -5.73, -5.93, -2.55, stackHeight, 6.27, 'coaming')
  solid(3.62, 4.87, 3.81, 6.49, stackHeight, 6.25, 'coaming')
  ladder(4.47, -4.98, 0, 1, stackHeight, 'Inner stack')
  ladder(-11.2, 0.61, 0, -1, 2.62, 'Port stack')
  ladder(10.39, -4.72, 0, -1, 2.62, 'Starboard stack')
  solid(8.66, -7.2, 12.13, -7.01, 2.62, 3.42, 'coaming')
  return {
    id: 'freighter',
    name: 'Freighter',
    width,
    depth,
    boxes,
    ladders,
    panels,
    deck: { inner: 14, outer: 14, flat: 2, end: 3, top: 0 },
    spawnX: 1.05,
    spawnZ: 29.67,
    dummyZ: 21.94,
  }
}

// A dispatch cabin fills the second tier of the centre stack. The inner ladder
// still reaches the roof. A second ladder enters under the crossing,
// and a short bridge connects the starboard stack to its other end.
function loadControl({ solid, ladder, shutter }) {
  const deck = 2.62
  const ceiling = 5.02
  const wall = (x0, z0, x1, z1, y, top, detail = 'wall') =>
    solid(x0, z0, x1, z1, y, top, 'loadControl', { detail })
  solid(3.23, -4.98, 5.71, 3.42, ceiling, stackHeight, 'loadControl', {
    walkable: true,
    detail: 'roof',
  })
  wall(3.23, -4.98, 5.71, -4.82, deck, ceiling, 'hydraulics')
  wall(3.23, 3.24, 5.71, 3.42, 4.68, ceiling, 'lintel')
  ladder(4.47, 3.42, 0, -1, deck, 'Load control')

  // An open sill facing armor. The forward pane breaks independently.
  function side(x, start, end, sills, endDetail) {
    const lintel = 4.81
    let z = start
    for (const [a, b, rise, glass] of sills) {
      wall(x, z, x + 0.16, a, deck, ceiling)
      wall(x, a, x + 0.16, b, deck, deck + rise, 'sill')
      wall(x, a, x + 0.16, b, lintel, ceiling, 'beam')
      if (glass)
        shutter(x + 0.08, (a + b) / 2, 0.12, b - a, deck + rise, lintel - (deck + rise), 'glass')
      z = b
    }
    wall(x, z, x + 0.16, end, deck, ceiling, endDetail)
  }
  side(3.23, -4.82, 3.24, [
    [-4.3, -1.69, 1.12, true],
    [-0.88, 2.48, 0.99],
  ])
  side(5.55, -2.41, 3.24, [[-2.01, 0.49, 1.04]], 'vents')
  wall(5.55, -4.82, 5.71, -4.66, deck, ceiling)
  wall(5.55, -4.66, 5.71, -2.41, 4.68, ceiling, 'lintel')
  wall(5.26, 0.98, 5.55, 2.47, deck, 4.72, 'cabinet')
  wall(3.39, 2.59, 3.98, 3.24, deck, 4.68, 'breaker')

  solid(5.71, -4.72, 9.43, -2.3, 2.4, deck, 'walkway')
  ladder(6.75, -4.72, 0, 1, deck, 'Transfer bridge')
  // Screen the sightline through the bow hangar behind the ladder.
  // There is still a clear passage under the sign.
  wall(5.52, -5.94, 8.5, -5.76, 2.4, 4.44, 'guard')
  wall(5.52, -5.76, 5.71, -4.98, 2.4, 4.44)
  solid(6.87, -2.47, 9.43, -2.3, deck, 3.49, 'coaming')
}
