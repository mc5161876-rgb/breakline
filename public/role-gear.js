import { swimGear } from './starting-block.js'
import { everydayGear } from './everyday-gear.js'
import { elfGear } from './woodland.js'
import { guestGear } from './guest-looks.js'
import { forestGear } from './forest-kit.js'
import { patrolGear } from './patrol.js'
import { artisanGear } from './artisan-gear.js'
import { streetGear } from './street-gear.js'

export function roleGear(body, kit) {
  if (kit.role === 'Infantry') return patrolGear(body, kit)
  if (kit.role === 'Beekeeper' || kit.role === 'BoxKnight') return guestGear(body, kit)
  if (kit.role === 'Commando' || kit.role === 'Samurai' || kit.role === 'Toymaker')
    return artisanGear(body, kit)
  if (kit.role === 'Executive' || kit.role === 'Farmer') return everydayGear(body, kit)
  if (kit.role === 'Swimmer') return swimGear(body, kit)
  if (kit.role === 'Elf') return elfGear(body, kit)
  if (kit.role === 'Tracker') return forestGear(body, kit)
  return streetGear(body, kit)
}
