// Keep scene nodes, room messages and existing local preferences compatible.
// Order also defines the number shortcuts in the picker.
export const primaryChoices = [
  'Ember',
  'Delta',
  'Ridge',
  'Quarry',
  'Surge',
  'Swift',
  'Spas',
  'Lever',
  'Belt',
]
export const isLeverOrBelt = (id) => id === 'Lever' || id === 'Belt'
const names = {
  Ember: 'AK',
  Delta: 'M4',
  Ridge: 'Ballista',
  Quarry: 'DSR',
  Cove: 'Glock',
  Deagle: 'Gold Deagle',
  Tempest: 'Tempest',
  Surge: 'FAMAS',
  Swift: 'MPX',
  Spas: 'SPAS-12',
  Lever: 'Lever Action',
  Belt: 'LMG',
}
export const gearName = (id) => (Object.hasOwn(names, id) ? names[id] : id)

// Accept both the historic review links and the names shown on the cards.
export function primaryId(label) {
  if (typeof label !== 'string') return
  if (/^lever(?:[ -]?action)?$/i.test(label)) return 'Lever'
  if (/^spas(?:[ -]?12)?$/i.test(label)) return 'Spas'
  return primaryChoices.find(
    (id) => id === label || gearName(id).toLowerCase() === label.toLowerCase(),
  )
}
