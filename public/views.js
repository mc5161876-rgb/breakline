import { maps } from './maps.js'
// Saved eye positions in world metres. Angles in radians, vertical FOV in degrees.
export const views = [
  { name: 'South gate', x: -2, y: 1.62, z: 14.5, yaw: 0.08, pitch: -0.045 },
  { name: 'West ascent', x: -8.85, y: 3.62, z: 4.87, yaw: 0.48, pitch: 0.285 },
  { name: 'Spillway overlook', x: 9.05, y: 3.62, z: 1.0, yaw: 1.25, pitch: -0.22 },
  { name: 'Center cut', x: 3.43, y: 1.62, z: 1.54, yaw: 0.03, pitch: -0.24 },
  { name: 'Crane cab', x: -11.74, y: 6.16, z: 1.38, yaw: -1.32, pitch: -0.15 },
  { name: 'Tide gauge', x: 11.07, y: 6.16, z: -1.35, yaw: 1.85, pitch: -0.19 },
  { name: 'North return', x: 4.55, y: 1.62, z: -11.4, yaw: 2.86, pitch: -0.05 },
]
export const fov = 72

export function viewsFor(id) {
  if (id === 'spillway') return views
  const { deck, spawnX, spawnZ } = maps[id]
  if (id === 'canopy')
    return [
      { name: 'Nursery', x: -3.68, y: 1.62, z: 13.2, yaw: -0.29, pitch: 0.16 },
      { name: 'Orchids', x: 8.99, y: 1.62, z: 16.66, yaw: 0.015, pitch: 0.12 },
      { name: 'Skywalk', x: -11.79, y: 4.27, z: 4.47, yaw: -1.64, pitch: 0.39 },
      { name: 'Lookout', x: -3.53, y: 7.56, z: 6.98, yaw: 1.24, pitch: -0.14 },
      { name: 'Garden court', x: -1.56, y: 1.62, z: 0.84, yaw: -0.86, pitch: -0.11 },
      { name: 'Lotus house', x: 11.165, y: 8.1, z: 5.111, yaw: -2.8905, pitch: -0.112 },
      { name: 'Pitcher bridge', x: -11.447, y: 8.1, z: -5.04, yaw: -1.5616, pitch: -0.078 },
      { name: 'Pitcher house', x: -13.98, y: 8.1, z: -10.21, yaw: -2.1207, pitch: -0.116 },
    ]
  if (id === 'summit')
    return [
      { name: 'Ticket hall', x: -4, y: 1.62, z: 16.35, yaw: -0.33, pitch: 0.12 },
      { name: 'Boarding gallery', x: -2.84, y: 5.22, z: 11.57, yaw: -0.76, pitch: 0.2 },
      { name: 'Haul line', x: 1.85, y: 8.67, z: 5.82, yaw: 0.18, pitch: -0.07 },
      { name: 'Cabin', x: 2.31, y: 8.67, z: 3.34, yaw: 0.31, pitch: -0.11 },
      { name: 'Underpass', x: 0, y: 1.62, z: 0, yaw: 1.15, pitch: -0.075 },
    ]
  if (id === 'breakwater')
    return [
      { name: 'Customs', x: -13.21, y: 1.62, z: 26.45, yaw: -0.131, pitch: 0.107 },
      { name: 'Inspection', x: -13.44, y: 1.62, z: 10.51, yaw: -2.629, pitch: -0.07 },
      { name: 'Quay crane', x: 18.69, y: 4.72, z: 4, yaw: 3.125, pitch: 0.32 },
      { name: 'Gantry', x: 19.4, y: 16.4, z: 10.74, yaw: 1.356, pitch: -0.103 },
      { name: 'Control walk', x: -7.5, y: 16.4, z: 7.46, yaw: -0.055, pitch: -0.099 },
    ]
  if (id === 'solstice')
    return [
      { name: 'Pool stairs', x: -1.15, y: 1.62, z: 24.8, yaw: -0.09, pitch: 0.084 },
      { name: 'Spa', x: -3.3, y: 1.62, z: 16.4, yaw: -0.818, pitch: -0.031 },
      { name: 'Atrium', x: 0, y: 1.62, z: 3.23, yaw: 0.095, pitch: 0.159 },
      { name: 'Sky lounge', x: 3.31, y: 5.14, z: 8.1, yaw: 0.234, pitch: -0.037 },
      { name: 'Helm', x: 3.59, y: 5.14, z: -10.98, yaw: 0.718, pitch: -0.044 },
      { name: 'Engine room', x: -0.24, y: -1.5, z: 7.04, yaw: -0.019, pitch: -0.064 },
      { name: 'Bow escape', x: -4.15, y: -1.5, z: -10.92, yaw: -2.96, pitch: 0.12 },
    ]
  if (id === 'freighter')
    return [
      { name: 'Wheelhouse', x: -7.92, y: 6.86, z: 31.35, yaw: -1.175, pitch: -0.031 },
      { name: 'Crane base', x: 10.86, y: 1.62, z: 16.15, yaw: -0.317, pitch: 0.28 },
      { name: 'Jib', x: 12.7, y: 11.12, z: 10.15, yaw: 1.502, pitch: -0.221 },
      { name: 'Reefer', x: 7.25, y: 1.62, z: 12.13, yaw: 0.002, pitch: -0.028 },
      { name: 'Crossing', x: 9.46, y: 6.86, z: 21.8, yaw: 0.328, pitch: -0.012 },
      { name: 'Load Control', x: 4.72, y: 4.24, z: 2.22, yaw: 0.076, pitch: -0.067 },
      { name: 'Transfer bridge', x: 9.67, y: 4.24, z: -4.13, yaw: 1.7, pitch: -0.08 },
    ]
  if (id === 'flare')
    return [
      { name: 'Pipe rack', x: -13.78, y: 1.62, z: 7.63, yaw: -0.999, pitch: 0.28 },
      { name: 'Pump room', x: 12.33, y: 1.62, z: 10.75, yaw: 1.61, pitch: -0.06 },
      { name: 'East gantry', x: 11.92, y: 7.17, z: 7.47, yaw: 1.043, pitch: 0.11 },
      { name: 'Generator roof', x: -10.69, y: 7.17, z: -12.16, yaw: -2.31, pitch: 0.014 },
      { name: 'Control room', x: 2.7, y: 10.72, z: 0.11, yaw: 1.578, pitch: -0.09 },
      { name: 'Crown', x: -1.975, y: 15.62, z: 1.318, yaw: 0.61, pitch: -0.752 },
      { name: 'Pump line', x: 1.51, y: 15.62, z: 0.588, yaw: -2.592, pitch: -0.585 },
      { name: 'Generator line', x: -1.588, y: 15.62, z: -0.5, yaw: 0.79, pitch: -0.555 },
      { name: 'Exchanger', x: -3.94, y: 1.62, z: 15.38, yaw: -0.143, pitch: 0.294 },
    ]
  if (id === 'oilrig')
    return [
      { name: 'Rescue launch', x: 21, y: -12.04, z: 5.94, yaw: 0.53, pitch: -0.04 },
      { name: 'Tank gallery', x: 10.72, y: -4.98, z: 10.23, yaw: 1.451, pitch: -0.052 },
      { name: 'Process deck', x: 7.37, y: 9.44, z: 14.26, yaw: 0.156, pitch: -0.022 },
      { name: 'Helipad', x: -27.64, y: 12.74, z: -11.6, yaw: -2.024, pitch: -0.074 },
      { name: 'Crane cab', x: 11.53, y: 14.1, z: -12.97, yaw: 1.89, pitch: -0.13 },
      { name: 'Crane arm', x: 17.78, y: 18.147, z: -12.42, yaw: 1.971, pitch: -0.269 },
      { name: 'Flare boom', x: 3.56, y: 10.925, z: 22.24, yaw: Math.PI, pitch: 0.165 },
      { name: 'Heli fuel', x: -14.88, y: 12.74, z: -11.86, yaw: -1.6195, pitch: 0.0665 },
      { name: 'Marine radio', x: -9.49, y: 9.44, z: 8.14, yaw: 3.0925, pitch: -0.0491 },
    ]
  if (id === 'noel')
    return [
      { name: 'South square', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.076, pitch: 0.11 },
      { name: 'Parcel steps', x: -14.52, y: 1.62, z: -0.38, yaw: -2.51, pitch: 0.353 },
      { name: 'Tree', x: -2.4, y: 1.62, z: 3.65, yaw: -1.1, pitch: 0.35 },
      { name: 'Noël Express', x: -9.53, y: 6.28, z: 2.67, yaw: -1, pitch: -0.17 },
      { name: 'North square', x: 4.46, y: 1.62, z: -18.84, yaw: 3.121, pitch: 0.153 },
    ]
  if (id === 'hollow')
    return [
      { name: 'South entrance', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.167, pitch: 0.116 },
      { name: 'West gallery', x: -7.62, y: 3.37, z: 1.55, yaw: -1.53, pitch: -0.18 },
      { name: 'Ballroom', x: 0, y: 1.62, z: 0, yaw: Math.PI, pitch: 0.09 },
      { name: 'Organ loft', x: -4.74, y: 5.78, z: -4.84, yaw: -1.599, pitch: -0.105 },
      { name: 'North entrance', x: -4.28, y: 1.62, z: -14.9, yaw: -2.91, pitch: 0.06 },
    ]
  if (id === 'blackout')
    return [
      { name: 'South entrance', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.16, pitch: 0.054 },
      { name: 'Operating room', x: -14.91, y: 1.62, z: 3.51, yaw: -1.04, pitch: 0.24 },
      { name: 'Observation', x: -7.6, y: 4.15, z: 8.57, yaw: -0.07, pitch: -0.12 },
      { name: 'Cold storage', x: 13, y: 1.62, z: -4.6, yaw: -2.53, pitch: 0.02 },
      { name: 'North entrance', x: -12.59, y: 1.62, z: -17.4, yaw: -2.73, pitch: 0.062 },
    ]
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
            ['Rescue station', -spawnX, spawnZ, 0, -0.166, 0.156],
            ['Trail maps', 1.31, 20.8, 0.042, 1, -0.02],
            ['Rope bridge', 14.17, -1.82, 8.4, 1.585, 0.055],
            ['Fire watch', -13.71, -0.87, 11.98, 0.985, -0.014],
            ['Weather station', -13.19, 1.09, 15.47, -1.856, -0.544],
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
  if (id === 'highline')
    return [
      { name: 'Terminal yard', x: -spawnX, y: 1.62, z: spawnZ, yaw: -0.137, pitch: 0.113 },
      { name: 'Boxcar', x: -2.1, y: 2.19, z: 7.94, yaw: 0.212, pitch: 0.009 },
      { name: 'West track', x: -6.49, y: 1.62, z: 6.6, yaw: -0.035, pitch: 0.231 },
      { name: 'Switch house roof', x: 11.54, y: 6.95, z: 0.11, yaw: 1.681, pitch: -0.067 },
      { name: 'Signal bridge', x: -3.74, y: 6.95, z: 1.18, yaw: -1.332, pitch: -0.042 },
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
      name: 'Tracks',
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
  oilrig: { x: 47, y: 55, z: 53, yaw: 0.76, pitch: -0.611, fov: 40 },
  solstice: { x: 15.7, y: 8.4, z: 28.99, yaw: 0.672, pitch: -0.177, fov: 52 },
  freighter: { x: 21.8, y: 10.1, z: -17.8, yaw: 2.367, pitch: -0.17, fov: 53 },
  noel: { x: 13.42, y: 5.53, z: -5.79, yaw: 2.3, pitch: 0.055, fov: 61 },
  hollow: { x: -0.21, y: 1.89, z: -1.27, yaw: -3.103, pitch: 0.252, fov: 60 },
  blackout: { x: 1.75, y: 1.8, z: 16.71, yaw: 0.32, pitch: 0.046, fov: 56 },
  vault: { x: -3, y: 2.3, z: -1, yaw: -1.62, pitch: 0.04, fov: 56 },
  ridgeline: { x: 9.84, y: 9.32, z: 5.18, yaw: 1.195, pitch: -0.048, fov: 54 },
  flare: { x: -19, y: 11, z: 16, yaw: -0.87, pitch: -0.13, fov: 55 },
  canopy: { x: -11.8, y: 8.8, z: 13.4, yaw: -0.72, pitch: -0.15, fov: 56 },
  spillway: { x: 11.32, y: 8.1, z: 11.58, yaw: 0.942, pitch: -0.156, fov: 57 },
  mercato: { x: -6.7, y: 4.8, z: -12, yaw: -2.61, pitch: -0.055, fov: 59 },
  summit: { x: -11.4, y: 9.95, z: 9.3, yaw: -0.87, pitch: -0.15, fov: 54 },
  breakwater: { x: -7.14, y: 19.47, z: 25.67, yaw: -0.393, pitch: -0.296, fov: 62 },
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
