import { ridgeline } from './ridgeline.js'
import { vault } from './vault.js'
import { noel } from './noel.js'
import { solstice } from './solstice.js'
import { freighter } from './freighter.js'
import { hollow } from './hollow.js'
import { blackout } from './blackout.js'
import { flare } from './flare.js'
import { canopy } from './canopy.js'
import { summit } from './summit.js'
import { breakwater } from './breakwater.js'

// Shared metre-scale solids. Each half turns 180° about the origin.
function layout(id, name, width, depth, deck, spawnX, spawnZ, dummyZ, build) {
  const boxes = []
  const box = (x, z, w, d, h, material, y = 0) => boxes.push({ x, z, w, d, h, material, y })
  for (const s of [1, -1]) {
    const zone = s > 0 ? 'clay' : 'blue'
    const mirror = (x, z, ...args) => box(s * x, s * z, ...args)
    mirror(0, depth / 2 + 0.3, width + 1.2, 0.6, id === 'mercato' ? 5.6 : 4.3, zone)
    mirror(width / 2 + 0.3, 0, 0.6, depth, id === 'mercato' ? 5.9 : deck.top + 2.2, 'stone')
    build(mirror, zone, s, deck.top)
  }
  return { id, name, width, depth, boxes, deck, spawnX, spawnZ, dummyZ }
}

// A mirrored pair of sidings. Keep the freight cars, visible rails and
// footstep materials aligned while leaving a run through the middle.
export const siding = { center: 2.8, halfGauge: 0.72 }

export const maps = {
  spillway: layout(
    'spillway',
    'Spillway',
    28,
    38,
    { inner: 8, outer: 14, flat: 5, end: 12, top: 2 },
    2,
    14.5,
    6.5,
    (box, zone, s, top) => {
      if (s === 1) box(0, 0, 4, 3, 2.85, 'hub')
      // Clearance for the full moving dummy sweep, including corner trim.
      box(1.75, 9, 5, 1.55, 2.55, zone)
      box(-5.2, 6.35, 2.35, 2.35, 1.06, 'pale')
      box(5.8, 3.05, 2.1, 2.8, 3.7, zone)
      // Keep both low cabinets jumpable without blocking the pickup lane.
      box(-5.25, 1.85, 1.6, 2.35, 0.98, 'pale')
      box(-2.55, 9, 1.35, 1.45, 0.52, 'step')
      box(-8.15, 14.9, 3.25, 2.05, 2.2, 'stone')
      // Pass either side of the pump, or turn behind the low casing.
      box(10.9, -0.9, 2.2, 2.45, 2.25, 'stone', top)
      box(13.15, 3.85, 1.7, 1.8, 1.06, 'pale', top)
      box(12.15, 14.25, 1.8, 3.5, 2.55, zone)
    },
  ),
  mercato: layout(
    'mercato',
    'Mercato',
    26,
    32,
    { inner: 6, outer: 9.45, flat: 2.6, end: 12.3, top: 3.35, single: true },
    2.2,
    13.45,
    7.05,
    (box, zone, s, top) => {
      // A shaded lower arcade runs under the east-west upper crossing.
      if (s === 1) {
        box(0, 0, 12, 5.2, 0.43, 'bridge', 2.92)
        box(0, 0, 11.8, 4.65, 0.35, 'canopy', 6.5)
      }
      for (const x of [-5.65, -2.85, 2.85, 5.65]) {
        box(x, 2.18, 0.58, 0.58, 2.92, 'pier')
        if (Math.abs(x) > 5) box(x, 2.18, 0.2, 0.2, 3.15, 'post', top)
      }
      box(2.35, 2.4, 3.8, 0.36, 0.94, 'parapet', top)
      // A central stall hides each start. The alleys run behind the ramps.
      box(-1.25, 4.8, 4.65, 1.9, 2.85, zone)
      box(3.85, 8.1, 1.5, 3.8, 1.12, 'pale')
      box(11.82, 5.7, 1.62, 3.55, 2.6, zone)
      box(10.11, 10.8, 1.32, 2.15, 1.13, 'pale')
      box(-8.95, 6.1, 3.1, 1.5, 2.55, 'stone')
      box(-5.68, 8.5, 1.2, 2.8, 1.05, 'pale')
      box(8.44, -1.85, 1.66, 1.17, 1.08, 'pale', top)
    },
  ),
  highline: layout(
    'highline',
    'Highline',
    34,
    48,
    { inner: 11.5, outer: 17, flat: 7, end: 16.5, top: 2.5 },
    3,
    20,
    12,
    (box, zone, s, top) => {
      // Railcars run lengthwise. The centre gap opens onto two through tracks.
      box(-siding.center, 5.1, 3.1, 7.8, 3.6, zone)
      box(2.15, 14.2, 3.7, 2.4, 2.55, 'stone')
      box(4.05, 1.95, 1.9, 1.9, 1.12, 'pale')
      box(-8.95, 12.35, 3.3, 4.2, 2.9, zone)
      box(8.45, 6.4, 1.8, 4.1, 1.05, 'pale')
      box(9.8, -1, 3.4, 3.5, 3.15, 'stone')
      box(12.7, 4.9, 2.4, 3.8, 2.6, 'stone', top)
      box(15.95, -3.75, 2.1, 4.25, 1.15, 'pale', top)
      box(12.35, 19.8, 3.6, 2.2, 2.75, zone)
    },
  ),
  summit: summit(layout),
  breakwater: breakwater(layout),
  flare: flare(layout),
  canopy: canopy(layout),
  vault: vault(),
  ridgeline: ridgeline(),
  blackout: blackout(),
  hollow: hollow(),
  noel: noel(),
  solstice: solstice(),
  freighter: freighter(),
}

// A contested pickup, collected only at the specified walking level.
export const armorSpots = {
  solstice: { x: 0, y: 0, z: 0 },
  freighter: { x: 0, y: 0, z: 0 },
  noel: { x: 0, y: 0, z: 0 },
  blackout: { x: 0, y: 0, z: 0 },
  hollow: { x: 0, y: 0, z: 0 },
  vault: { x: 0, y: 0, z: 0 },
  ridgeline: { x: 0, y: 0, z: 0 },
  flare: { x: 0, y: maps.flare.deck.top, z: 0 },
  canopy: { x: 0, y: 0, z: 0 },
  summit: { x: 0, y: maps.summit.deck.top, z: 0 },
  breakwater: { x: 0, y: 0, z: 0 },
  spillway: { x: 3.22, y: 0, z: 0 },
  mercato: { x: 0, y: maps.mercato.deck.top, z: 0 },
  highline: { x: 0, y: 0, z: 0 },
}

// Mirrored drain covers in the plaza. Keep the visible rim and the footing
// test on the same polygon, including the small flats between its corners.
export const marketDrains = {
  radius: 0.25,
  sides: 24,
  centers: [
    [4.93, 11.6],
    [-4.53, 3.54],
    [10.72, -0.86],
  ],
}
