import { maps } from './maps.js'

// Capture pads align with the first spawn on each side.
export function flagHome(seat) {
  const { spawnX, spawnZ } = maps.flare
  const side = seat % 2 ? -1 : 1
  return { x: -side * spawnX, y: 0, z: side * spawnZ, radius: 2.2 }
}
