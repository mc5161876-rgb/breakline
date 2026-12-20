import { applyCosmetics, cosmetics } from './cosmetics.js'

// A replay seek or live camera change can skip several slot changes.
// Only refresh meshes that differ from the ones already in hand.
export function dressView(view, player) {
  const { style = 'Delta', suppressed = false } = player.appearance ?? {}
  const current = view.status()
  const kit = cosmetics(player.appearance)
  if (
    kit.blade !== current.blade ||
    kit.ring !== current.ring ||
    Object.keys(kit.wardrobe).length !== Object.keys(current.wardrobe).length ||
    Object.keys(kit.wardrobe).some((key) => current.wardrobe[key] !== kit.wardrobe[key])
  )
    applyCosmetics(view, kit)
  if (current.style !== style || current.suppressed !== suppressed) view.select(style, suppressed)
  const knife = !!player.knife
  if (current.knife !== knife || (knife && current.karambit !== !!player.karambit))
    view.setKnife(knife, -1000, !!player.karambit)
  if (view.sidearm !== !!player.sidearm) view.setSidearm(!!player.sidearm, -1000)
}

export function restoreView(view, saved) {
  view.seekUtility?.()
  view.setSeat(saved.seat)
  applyCosmetics(view, saved)
  view.select(saved.style, saved.suppressed)
  // Restore empty slots too. A borrowed blade must never carry over.
  if (view.knife || saved.knife) view.setKnife(saved.knife, -1000, saved.karambit)
  view.setSidearm(saved.sidearm, -1000)
}
