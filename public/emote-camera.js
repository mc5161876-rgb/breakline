import { eyeHeight } from './stance.js'
import { eye, trace } from './arena.js'
import { visibleFrom } from './utility.js'
import { headCenter } from './pose.js'
import { fov } from './views.js'

// A short chase shot shows the feet and the direction of travel. Shorten
// the boom at cover. At a spawn backed into a wall, try the other shoulder
// before falling back to the player's eye until there is room.
export function followDancer(camera, dancer, boards, reduced) {
  const { x, y, z, yaw } = dancer
  const offset = reduced ? 0 : 0.43
  let distance = 0,
    dx,
    dz
  for (const angle of [offset, -offset, 0]) {
    const sx = Math.sin(yaw + angle),
      sz = Math.cos(yaw + angle)
    const space = trace(dancer, null, [sx, 0, sz], boards).distance - 0.22
    if (space > distance) {
      distance = Math.min(3.14, space)
      dx = sx
      dz = sz
    }
    if (distance >= 2.15) break
  }
  if (distance < 1.1) return false
  camera.position.set(x + dx * distance, y + eye, z + dz * distance)
  camera.lookAt(x, y + (dancer.emote === 'griddy' ? 0.87 : 1.08), z)
  const width = Math.max(dancer.emote === 'griddy' ? 2.51 : 2.97, 2.24 / camera.aspect)
  const fov = (Math.atan(width / (2 * distance)) * 360) / Math.PI
  if (camera.fov !== fov) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  return true
}

// A wide or offset chase shot must never reveal enemies outside the
// player's first person view. Test the original eye ray before drawing
// from the shoulder, including cover ducked behind during a low move.
const tanHalf = Math.tan((fov * Math.PI) / 360)
export function visibleToDancer(p, others, boards, aspect = 16 / 9, effects) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const up = Math.sin(p.pitch ?? 0),
    level = Math.cos(p.pitch ?? 0)
  const height = eyeHeight(p)
  const lowered = Math.min(height, headCenter(p).y - p.y)
  function visible(target) {
    if (!target) return false
    const y = target.y + eyeHeight(target)
    const dx = target.x - p.x,
      dy = y - p.y - height,
      dz = target.z - p.z
    const ahead = -dx * sin - dz * cos
    const half = (ahead * level + dy * up) * tanHalf
    if (
      ahead <= 0 ||
      Math.abs(dx * cos - dz * sin) > half * aspect ||
      Math.abs(dy * level - ahead * up) > half
    )
      return false
    // Check the point on the original eye ray nearest each active cloud.
    // The offset camera could otherwise see around the side of the smoke.
    for (const e of effects ?? []) {
      if (e.kind !== 'smoke' || !e.active) continue
      const x = e.x - p.x,
        cy = e.y + 1.32 - p.y - height,
        z = e.z - p.z
      const t = Math.max(
        0,
        Math.min(1, (x * dx + cy * dy + z * dz) / (dx * dx + dy * dy + dz * dz)),
      )
      if (Math.hypot(x - dx * t, cy - dy * t, z - dz * t) < e.radius) return false
    }
    return (
      visibleFrom(p, height, target.x, y, target.z, boards) &&
      (lowered === height || visibleFrom(p, lowered, target.x, y, target.z, boards))
    )
  }
  return Array.isArray(others) ? others.filter(visible) : visible(others) ? others : null
}
