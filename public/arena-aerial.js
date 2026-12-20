// Turn about the playable area. Zoom the lens instead of flying through
// rooftops, tree lines or the hook of the offshore crane.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const angles = {
  spillway: 0.91,
  flare: -0.85,
  oilrig: 0.76,
  solstice: -1.1,
  freighter: -2.16,
  ridgeline: 1.18,
}
export function aerialStart(id) {
  return { yaw: angles[id] ?? 1, pitch: id === 'oilrig' ? -0.65 : -0.84, zoom: 1 }
}
export function aerialView(map, orbit, aspect) {
  const rig = map.id === 'oilrig'
  const yaw = orbit.yaw,
    pitch = clamp(orbit.pitch, -1.45, -0.62)
  const range = rig ? 83 : map.depth * 1.23
  const level = rig ? 2.9 : map.terrain ? 4 : map.depth * 0.048
  const r = range * Math.cos(pitch)
  // Preserve width when the user rotates the phone. Give each ship room
  // along its length, including the two outboard routes on the rig.
  const tan = ((rig ? 0.439 : 0.454) * Math.max(1, 1.26 / aspect)) / clamp(orbit.zoom, 0.82, 2.18)
  const fov = clamp((2 * Math.atan(tan) * 180) / Math.PI, 19, 106)
  return {
    x: r * Math.sin(yaw),
    y: level - range * Math.sin(pitch),
    z: r * Math.cos(yaw),
    yaw,
    pitch,
    fov,
    aerial: range,
  }
}

// Project a stop through the same YXZ camera as the game. Return pixel
// positions relative to the viewport so the pins stay over the landmarks.
export function projectStop(pose, v, width, height) {
  const x = v.x - pose.x,
    y = v.y - pose.y,
    z = v.z - pose.z
  const c = Math.cos(pose.yaw),
    s = Math.sin(pose.yaw)
  const up = Math.cos(pose.pitch),
    down = Math.sin(pose.pitch)
  const ahead = x * s + z * c,
    depth = y * down - ahead * up
  if (depth <= 0) return
  const pixel = height / (2 * depth * Math.tan((pose.fov * Math.PI) / 360))
  return { x: width / 2 + (x * c - z * s) * pixel, y: height / 2 - (y * up + ahead * down) * pixel }
}
