import { bladeId } from './blade-catalog.js'
import { sanitizeWardrobe } from './wardrobe.js'

export const cosmeticsKey = 'breakline.wardrobe'

// Keep one strict, renderer-free catalog at every boundary. A saved cosmetic
// cannot change a magazine, player slot, collision shape or damage profile.
export function cosmetics(value) {
  return {
    wardrobe: sanitizeWardrobe(value?.wardrobe),
    blade: bladeId(value?.blade),
    ring: bladeId(value?.ring, true),
  }
}

export function readCosmetics() {
  try {
    return cosmetics(JSON.parse(localStorage.getItem(cosmeticsKey)))
  } catch {
    return cosmetics()
  }
}

export function applyCosmetics(view, value) {
  const { wardrobe, blade, ring } = cosmetics(value)
  view.setWardrobe(wardrobe)
  view.setBlades(blade, ring, -1000)
}
