// Keep scene nodes, room messages and existing local preferences compatible.
// Order also defines the six number shortcuts in the picker.
export const primaryChoices = ['Ember', 'Delta', 'Ridge', 'Quarry', 'Surge', 'Swift']
const names = {
  Ember: 'AK',
  Delta: 'M4',
  Ridge: 'Ballista',
  Quarry: 'DSR',
  Cove: 'Glock',
  Deagle: 'Gold Deagle',
  Surge: 'FAMAS',
  Swift: 'MPX',
}
export const gearName = (id) => (Object.hasOwn(names, id) ? names[id] : id)

// Accept both the historic review links and the names shown on the cards.
export function primaryId(label) {
  if (!label) return
  return primaryChoices.find(
    (id) => id === label || gearName(id).toLowerCase() === label.toLowerCase(),
  )
}
