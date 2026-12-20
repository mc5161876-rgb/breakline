import { rolePalette } from './role-cloth.js'
import { tones } from './wardrobe.js'
import { dyes } from './outfit-gear.js'
import { fittedGear } from './street-gear.js'
import { armor } from './artisan-armor.js'
import { workshop } from './artisan-workshop.js'
import { commando } from './artisan-commando.js'

// Both Commando rigs use the same kit. The male Samurai and Toymaker
// already have their own headgear and clothing built into the base mesh.
export function artisanGear(body, kit) {
  if (!Object.hasOwn(dyes, kit.suit)) kit = { ...kit, suit: 'Standard' }
  if (kit.role === 'Commando') return fittedGear(body, kit, commando, rolePalette(kit))
  if (kit.sex !== 'Female') return []
  if (kit.role === 'Samurai') return fittedGear(body, kit, armor, rolePalette(kit))
  if (kit.role === 'Toymaker') {
    const skin = (Object.hasOwn(tones, kit.skin) ? tones[kit.skin] : null) ?? 0xc68862
    const palette =
      kit.suit === 'Standard'
        ? { shirt: 0x9e2133, pants: 0x24583d, trim: 0xe2b766, accent: 0x6a3726 }
        : rolePalette(kit)
    return fittedGear(body, kit, workshop, { ...palette, skin })
  }
  return []
}
