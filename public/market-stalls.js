import { coverHeight } from './structures.js'

// Both kiosks turn with their half of the piazza.
export const marketStall = [-1.25, 4.8, 4.65, 1.9, 2.85]

// Only sight, gunfire and thrown utility can pass through these openings.
// Keep the movement hull intact, as at Vault's archive.
export function servingWindows(map) {
  map.panels = []
  map.sightBoxes = map.boxes.flatMap((b) => {
    const s = Math.sign(b.z)
    if (b.x !== s * marketStall[0] || Math.abs(b.z) !== marketStall[1]) return b

    // The scale housing splits the sightlines. Its full depth protects
    // the opposite spawn row even if every slat has been broken.
    const x = b.x - s * 0.68,
      w = 0.58,
      y = coverHeight,
      h = 0.51
    const { z, d, material } = b
    b.counter = { x, y, w, h }
    for (const sign of [-1, 1]) map.panels.push({ x: x + sign * w, z, y, w, h, d: 0.12 })

    function solid(from, to, lo = 0, hi = b.h) {
      return { x: (from + to) / 2, y: lo, z, w: to - from, h: hi - lo, d, material }
    }
    const left = x - 1.5 * w,
      right = x + 1.5 * w
    return [
      solid(b.x - b.w / 2, left),
      solid(right, b.x + b.w / 2),
      solid(left, right, 0, y),
      solid(left, right, y + h),
      solid(x - w / 2, x + w / 2, y, y + h),
    ]
  })
}
