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
// Each panel stores its actual aperture size. Split the long horizontal
// dimension in two so either side of a full-height doorway can open.
export function panelBoards(panels) {
  return panels.flatMap((b) =>
    Array.from({ length: 6 }, (_, i) => {
      const alongX = b.w > b.d
      const side = (i < 3 ? -1 : 1) / 4
      return {
        x: b.x + (alongX ? side * b.w : 0),
        z: b.z + (alongX ? 0 : side * b.d),
        y: b.y + ((i % 3) * b.h) / 3,
        w: alongX ? b.w / 2 : Math.min(0.12, b.w),
        d: alongX ? Math.min(0.12, b.d) : b.d / 2,
        h: b.h / 3,
        ...(b.glass ? { glass: true } : {}),
      }
    }),
  )
}
// Glass uses the same six cells for hit testing and replay snapshots, but
// breaks as one sheet. Timber can open one slat or a whole vertical lane.
// Only the write copy is changed. Every shot in a tick sees the same cover.
export function damagePanel(health, boards, index, power, melee = false) {
  if (boards[index].glass || melee) {
    const span = boards[index].glass ? 6 : 3
    const first = index - (index % span)
    health.fill(0, first, first + span)
  } else health[index] = Math.max(0, health[index] - power)
}

export const vaultBoards = panelBoards(vaultPanels)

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
