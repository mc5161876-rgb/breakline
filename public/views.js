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
  if (id === 'solstice' || id === 'freighter' || id === 'flare') {
    const tower = id === 'flare'
    return [
      { name: 'Arrival', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.33, pitch: 0.07 },
      { name: 'Left turn', x: tower ? -6.9 : -5.35, y: 1.62, z: 11, yaw: -0.42, pitch: 0.14 },
      {
        name: tower ? 'Derrick' : 'Center',
        x: 0,
        y: 1.62 + deck.top,
        z: 0,
        yaw: -1.18,
        pitch: -0.09,
      },
      { name: 'Right turn', x: tower ? 6.9 : 5.35, y: 1.62, z: -11, yaw: 2.73, pitch: 0.06 },
      { name: 'Return', x: spawnX, y: 1.62, z: -spawnZ, yaw: 2.68, pitch: 0.12 },
    ]
  }
  if (id === 'noel')
    return [
      { name: 'South square', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.47, pitch: 0.06 },
      { name: 'West street', x: -14.5, y: 1.62, z: 9.4, yaw: -0.77, pitch: 0.06 },
      { name: 'Tree', x: -2.4, y: 1.62, z: 3.65, yaw: -1.1, pitch: 0.35 },
      { name: 'East street', x: 14.5, y: 1.62, z: -8, yaw: 2.35, pitch: 0.04 },
      { name: 'North square', x: spawnX, y: 1.62, z: -spawnZ, yaw: 2.68, pitch: 0.12 },
    ]
  if (id === 'hollow' || id === 'blackout') {
    const home = id === 'hollow'
    return [
      { name: 'South entrance', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.42, pitch: 0 },
      home
        ? { name: 'West gallery', x: -8, y: 3.37, z: -0.9, yaw: -1.72, pitch: -0.18 }
        : { name: 'Operating room', x: -15, y: 1.62, z: 3, yaw: -0.6, pitch: -0.08 },
      {
        name: home ? 'Ballroom' : 'Ward',
        x: 0,
        y: 1.62,
        z: 0,
        yaw: home ? Math.PI : -1.5,
        pitch: 0.09,
      },
      home
        ? { name: 'East gallery', x: 8, y: 3.37, z: 0.9, yaw: 1.42, pitch: -0.18 }
        : { name: 'Cold storage', x: 13, y: 1.62, z: -4.6, yaw: -2.53, pitch: 0.02 },
      { name: 'North entrance', x: spawnX, y: 1.62, z: -spawnZ, yaw: 2.75, pitch: 0 },
    ]
  }
  if (id === 'vault' || id === 'ridgeline') {
    const points =
      id === 'vault'
        ? [
            ['South vestibule', -spawnX, spawnZ, 0, -0.28],
            ['Archive aisle', -6, 8.5, 0, -0.28],
            ['Safe door', -3, -1, 0, -1.62],
            ['Security gates', 6, -9, 0, 2.55],
            ['North vestibule', spawnX, -spawnZ, 0, 2.84],
          ]
        : [
            ['South trail', -spawnX, spawnZ, 0, 0.4],
            ['West summit', -15.5, -2, 8.4, -1.87, -0.25],
            ['Saddle', 0, 0, 0, 1.42, 0.36],
            ['East ridge', 14, 5.4, 5.6, 1.31, 0.1],
            ['North trail', spawnX, -spawnZ, 0, 2.49],
          ]
    return points.map(([name, x, z, h, yaw, pitch = 0]) => ({
      name,
      x,
      z,
      y: h + 1.62,
      yaw,
      pitch,
    }))
  }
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
    {
      name:
        { summit: 'Underpass', breakwater: 'Berth', flare: 'Pipe gallery', canopy: 'Garden court' }[
          id
        ] ?? 'Tracks',
      x: 0,
      y: 1.62,
      z: 0,
      yaw: 1.15,
      pitch: -0.075,
    },
    { name: 'North return', x: spawnX, y: 1.62, z: -spawnZ, yaw: 2.94, pitch: -0.05 },
  ]
}

const plazas = {
  solstice: { x: 15, y: 8.5, z: 30, yaw: 0.56, pitch: -0.14, fov: 57 },
  freighter: { x: -13.9, y: 9, z: -8, yaw: -2.55, pitch: -0.23, fov: 66 },
  noel: { x: -2.7, y: 3.3, z: 8.4, yaw: -0.61, pitch: 0.1, fov: 63 },
  hollow: { x: 0, y: 2.22, z: -0.65, yaw: Math.PI, pitch: 0.29, fov: 60 },
  blackout: { x: -0.57, y: 1.72, z: 15.82, yaw: -0.15, pitch: 0.045, fov: 60 },
  vault: { x: -3, y: 2.3, z: -1, yaw: -1.62, pitch: 0.04, fov: 56 },
  ridgeline: { x: 16, y: 11, z: 18, yaw: 0.78, pitch: -0.25, fov: 55 },
  flare: { x: -8.91, y: 2.3, z: 10, yaw: -0.68, pitch: 0.422, fov: 70 },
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
