import { eyeHeight } from './stance.js'
import { eye, trace } from './arena.js'
import { visibleFrom } from './utility.js'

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

// The chase camera must not reveal someone behind the player or a wall.
export function visibleToDancer(p, others, boards) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  function visible(target) {
    return (
      target &&
      (target.x - p.x) * sin + (target.z - p.z) * cos < 0 &&
      visibleFrom(p, eyeHeight(p), target.x, target.y + eyeHeight(target), target.z, boards)
    )
  }
  return Array.isArray(others) ? others.filter(visible) : visible(others) ? others : null
}
