import { pieces } from './costume.js'
import { farmDetails, farmTones } from './rural-gear.js'
import { businessDetails, businessTones } from './city-gear.js'

export function everydayGear(body, kit) {
  if (kit.role === 'Executive') return pieces(body, kit, businessDetails, businessTones)
  if (kit.role === 'Farmer') return pieces(body, kit, farmDetails, farmTones)
  return []
}
