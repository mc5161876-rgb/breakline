import { ground, radius } from './arena.js'
import { stridePose, footCurve } from './gait.js'
import { siding, maps, marketDrains } from './maps.js'

// Estimate the sole centre from the same planted stride as rigLeg. A snapshot
// can arrive a little past contact, so use the remaining forward reach, not a
// second gait clock. A two-foot landing samples the player's support point.
function contact(p, foot) {
  if (foot === undefined) return p
  const side = foot % 2 ? -1 : 1
  const phase = Math.max(foot * Math.PI, p.gait ?? 0)
  const pose = stridePose({ ...p, on: true }, phase)
  const { amount, across, forward } = pose
  const { offset } = footCurve(pose, side)
  const lateral = Math.abs(across)
  const yaw = p.yaw ?? 0
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  // The two exported rigs share the same stagger at rest.
  const x =
    side * 0.18 * (1 - amount) + amount * (side * (0.121 + 0.043 * lateral) + across * offset)
  const z =
    (0.018 + side * 0.105) * (1 - amount) +
    amount * (side * (0.02 + 0.104 * lateral) - forward * offset)
  const toe = yaw - amount * (across * (0.64 + 0.19 * side * across) * 0.93 + side * 0.056)
  return {
    x: p.x + x * cos + z * sin - 0.05 * Math.sin(toe),
    z: p.z + z * cos - x * sin - 0.05 * Math.cos(toe),
  }
}

// Keep painted metals (including spruce green) distinct from the wood
// finishes in land-structures. Wrapped parcels have timber boxes inside.
const planks = new Set(['timber', 'walnut', 'pine', 'larch'])

// Only a top supporting the player's feet can override the floor. Match the
// collision cylinder at the lip of a crate, even if one boot overhangs it.
function boxTop(map, p) {
  for (const b of map.boxes) {
    if (Math.abs(p.y - b.y - b.h) > 0.001 || b.w >= map.width || b.d >= map.depth) continue
    const dx = Math.max(0, Math.abs(p.x - b.x) - b.w / 2)
    const dz = Math.max(0, Math.abs(p.z - b.z) - b.d / 2)
    if (dx * dx + dz * dz >= radius * radius) continue
    if (b.detail) {
      if (b.parcel || b.ribbon || planks.has(b.material)) return 'wood'
      if (b.walkable && b.material === 'porcelain') return 'tile'
      if (b.walkable && b.material === 'sand') return 'concrete'
    }
    // Mercato's wood ceiling is under a tiled bridge. Its produce bins
    // and stalls have timber frames. Highline uses plank cargo crates.
    if (map.terrain) {
      if (['steel', 'iron', 'oxide', 'spruce', 'zinc'].includes(b.material)) return 'metal'
      return b.material === 'logs' || b.material === 'pale' || planks.has(b.material)
        ? 'wood'
        : 'gravel'
    }
    if (map.interior) return ['archive', 'desk', 'pale'].includes(b.material) ? 'wood' : 'metal'
    if (map.id === 'mercato') {
      if (['pale', 'clay', 'blue'].includes(b.material)) return 'wood'
      return b.material === 'stone' ? 'concrete' : 'tile'
    }
    if (map.id !== 'spillway' && b.material === 'pale') return 'wood'
    // The pump cabinets, vaults and short Spillway steps all have metal lids.
    return 'metal'
  }
}

// The negative half of the station is rotated 180°, including sleeper spacing.
function station(x, z) {
  const u = Math.abs(x),
    v = x < 0 ? -z : z
  if (u > 7.5 && Math.abs(z) > 18) return 'snow'
  if (Math.abs(u - 6.17) <= 2.55 / 2) {
    const row = Math.round((v + 23.7) / 0.64)
    const gap = Math.abs(v - (-23.7 + row * 0.64))
    const rail = Math.min(Math.abs(u - 5.45), Math.abs(u - 6.89))
    if (rail <= 0.11 || (rail <= 0.175 && gap <= 0.088)) return 'metal'
    if (Math.abs(u - 6.17) <= 2.27 / 2 && gap <= 0.105) return 'wood'
    return 'gravel'
  }
  // The short sidings in works-detail.js are laid directly on the slab.
  const along = -v
  const offset = Math.abs(u - siding.center)
  if (along >= 1.05 && along <= 23.99 && Math.abs(offset - siding.halfGauge) <= 0.0625)
    return 'metal'
  const row = Math.round((along - 9.19) / 0.63)
  if (row >= 0 && row < 24 && offset <= 2.23 / 2 && Math.abs(along - (9.19 + row * 0.63)) <= 0.083)
    return 'wood'
  return 'concrete'
}

const sector = (2 * Math.PI) / marketDrains.sides
const apothem = marketDrains.radius * Math.cos(sector / 2)
function onGrate(x, z) {
  if (Math.abs(x) > marketDrains.radius || Math.abs(z) > marketDrains.radius) return false
  const normal = sector * (Math.floor(Math.atan2(z, x) / sector) + 0.5)
  return x * Math.cos(normal) + z * Math.sin(normal) <= apothem + 1e-9
}

export function footing(mapId, p, foot) {
  const map = maps[mapId]
  if (map?.terrain) return boxTop(map, p) ?? 'gravel'
  if (mapId === 'solstice') return p.y < -0.02 ? 'metal' : 'wood'
  if (mapId === 'freighter' || mapId === 'oilrig') return boxTop(map, p) ?? 'metal'
  if (mapId === 'flare') return boxTop(map, p) ?? (p.y > 0 ? 'metal' : 'gravel')
  if (mapId === 'noel') return boxTop(map, p) ?? 'snow'
  if (mapId === 'hollow') return 'wood'
  if (map?.interior) return boxTop(map, p) ?? 'tile'
  if (!map?.deck) return 'concrete'
  const { x, z } = contact(p, foot)
  const floor = mapId === 'mercato' ? 'tile' : 'concrete'
  if (p.y > 0) {
    const top = boxTop(map, p)
    if (top) return top
    const d = map.deck
    // Match the actual elevation before testing the boot, so the leading
    // shoe can cross a crest while the player is still on the approach.
    if (
      !d.single &&
      Math.abs(p.y - ground(p.x, p.z, radius, mapId)) < 0.001 &&
      Math.abs(x) >= d.inner &&
      Math.abs(x) <= d.outer &&
      Math.abs(z) <= d.flat
    )
      return 'metal'
    return floor
  }
  // If the toe projects into a wall or cargo, keep the surface supporting
  // the player. A hidden rail or snow patch cannot take over through a solid.
  if (
    Math.abs(x) > map.width / 2 ||
    Math.abs(z) > map.depth / 2 ||
    map.boxes.some((b) => !b.y && Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2)
  )
    return foot === undefined ? floor : footing(mapId, p)
  if (mapId === 'highline') return station(x, z)
  if (mapId === 'spillway' && Math.abs(Math.abs(x) - 7.36) <= 0.12 && Math.abs(z) <= 18)
    return 'metal'
  if (mapId === 'mercato') {
    for (const [u, v] of marketDrains.centers)
      if (onGrate(x - u, z - v) || onGrate(x + u, z + v)) return 'metal'
  }
  return floor
}

// The same material vibrates differently on a solid deck, a loose grate
// and a narrow rail. Keep the material for hearing distance, and use the
// supporting structure only to choose the close sound layers.
export function footSurface(mapId, p, foot) {
  const material = footing(mapId, p, foot)
  if (material === 'metal') {
    const support =
      p.y > 0 || mapId === 'solstice' ? 'plate' : mapId === 'highline' ? 'rail' : 'grate'
    return { material, support }
  }
  if (material === 'wood') {
    const support = mapId === 'highline' && !p.y ? 'sleeper' : 'crate'
    return { material, support }
  }
  return { material }
}
