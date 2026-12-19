// Two shuttered windows in the archive. The masonry around each opening
// stays solid. All dimensions are in world metres and y is the lower edge.
export const boardHP = 3
export const vaultPanels = [-8.325, 4.35].map((z) => ({
  x: -8.15,
  z,
  w: 0.7,
  d: 2.4,
  y: 1.08,
  h: 1.2,
}))
export const vaultBoards = vaultPanels.flatMap((b) =>
  Array.from({ length: 6 }, (_, i) => ({
    x: b.x,
    z: b.z + ((i < 3 ? -1 : 1) * b.d) / 4,
    y: b.y + ((i % 3) * b.h) / 3,
    w: 0.12,
    d: b.d / 2,
    h: b.h / 3,
  })),
)

// The full wall stays in the player collision mesh. For sightlines and
// projectiles replace it with masonry around the shutter and six slats.
export function vaultFrame(b) {
  const panel = vaultPanels[b.panel]
  const top = panel.y + panel.h
  const jamb = (b.d - panel.d) / 2
  return [
    { ...panel, y: 0, h: panel.y },
    { ...panel, y: top, h: b.h - top },
    ...[-1, 1].map((sign) => ({ ...b, z: b.z + (sign * (panel.d + jamb)) / 2, d: jamb })),
  ]
}
