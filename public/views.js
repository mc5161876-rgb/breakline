import { maps } from './maps.js'
// Saved eye positions in world metres. Angles in radians, vertical FOV in degrees.
export const views = [
  { name: 'South gate', x: -2, y: 1.62, z: 14.5, yaw: 0.08, pitch: -0.045 },
  { name: 'West ascent', x: -9.05, y: 2.62, z: 8.5, yaw: -0.61, pitch: -0.07 },
  { name: 'Spillway overlook', x: 9.05, y: 3.62, z: 1.0, yaw: 1.25, pitch: -0.22 },
  { name: 'Center cut', x: 3.02, y: 1.62, z: -0.58, yaw: 0.13, pitch: -0.07 },
  { name: 'North return', x: 4.55, y: 1.62, z: -11.4, yaw: 2.86, pitch: -0.05 },
]
export const fov = 72

export function viewsFor(id) {
  if (id === 'spillway') return views
  const { deck, spawnX, spawnZ } = maps[id]
  if (id === 'mercato')
    return [
      { name: 'Citrus court', x: -2.2, y: 1.62, z: spawnZ, yaw: -0.12, pitch: 0.07 },
      { name: 'East approach', x: 7.3, y: 3.295, z: 7.45, yaw: 0.47, pitch: 0.09 },
      { name: 'Upper market', x: 7.23, y: 4.97, z: 1.05, yaw: 1.38, pitch: -0.105 },
      { name: 'Arcade', x: -4.3, y: 1.62, z: 0.12, yaw: -1.53, pitch: -0.065 },
      { name: 'Flower alley', x: 11.22, y: 1.62, z: -11.5, yaw: 2.91, pitch: 0.05 },
    ]
  const x = deck.inner + 1
  return [
    { name: 'South entrance', x: -spawnX, z: spawnZ, y: 1.62, yaw: 0.05, pitch: -0.04 },
    {
      name: 'West ascent',
      x: -x,
      y: 1.62 + deck.top / 2,
      z: (deck.flat + deck.end) / 2,
      yaw: -0.65,
      pitch: -0.085,
    },
    { name: 'East platform', x, y: 1.62 + deck.top, z: 0.2, yaw: 1.28, pitch: -0.2 },
    { name: ({ summit: 'Underpass', breakwater: 'Berth', flare: 'Pipe gallery', canopy: 'Garden court' })[id] ?? 'Tracks', x: 0, y: 1.62, z: 0, yaw: 1.15, pitch: -0.075 },
    { name: 'North return', x: spawnX, y: 1.62, z: -spawnZ, yaw: 2.94, pitch: -0.05 },
  ]
}

const plazas = {
  flare: { x: -11.5, y: 7.2, z: 13.7, yaw: -0.67, pitch: -0.13, fov: 57 },
  canopy: { x: -12, y: 6.6, z: 14.5, yaw: -0.57, pitch: -0.19, fov: 53 },
  spillway: { x: -10, y: 4.8, z: 4, yaw: -1.07, pitch: -0.065, fov: 54 },
  mercato: { x: -6.7, y: 4.8, z: -12, yaw: -2.61, pitch: -0.055, fov: 59 },
  summit: { x: -14, y: 10, z: 22, yaw: -0.48, pitch: -0.23, fov: 50 },
  breakwater: { x: -12.3, y: 7.4, z: 17.8, yaw: -0.58, pitch: -0.2, fov: 54 },
  highline: { x: 7.5, y: 6, z: 14, yaw: 0.44, pitch: -0.09, fov: 58 },
}
export function overview(id, seconds = 0) {
  const v = plazas[id]
  if (!seconds) return { ...v }
  // A slow sideways track, turning gently toward the centre of the plaza.
  const track = 0.66 * Math.sin(seconds * 0.15)
  return {
    ...v,
    x: v.x + Math.cos(v.yaw) * track,
    z: v.z - Math.sin(v.yaw) * track,
    yaw: v.yaw + track * 0.033,
    y: v.y + 0.099 * Math.sin(seconds * 0.19),
  }
}
