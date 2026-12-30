import { primaryChoices } from './gear-names.js'

export const animatedFinishes = ['Void Bloom', 'Sunvault', 'Sunvault II', 'Riptide', 'Death Knell']

// Keep hosted sheet names inside the same letters-only allowlist as the original set.
export const finishSheet = (name) =>
  'pick-finish-' + name.replaceAll(' ', '').toLowerCase() + '.webp'

// Shared by the room, local preferences, replay and the fitting room. Clients
// send only catalog IDs. A stale field falls back independently of the others.
export const wardrobeOptions = {
  rig: ['Auto', 'Harbor', 'Flint'],
  head: ['Standard', 'Pilot', 'Diver', 'Scout', 'Cowl', 'Fencer', 'Comms'],
  vest: ['Standard', 'Plates', 'Signal', 'Rescue', 'Harness'],
  suit: [
    'Standard',
    'Marine',
    'Glacier',
    'Canyon',
    'Violet',
    'Forest',
    'Graphite',
    'Rally',
    'Abyss',
  ],
  gloves: [
    'Standard',
    'Marine',
    'Glacier',
    'Canyon',
    'Violet',
    'Forest',
    'Graphite',
    'Rally',
    'Abyss',
    'Relay',
    'Breaker',
    'Apex',
  ],
  paint: [
    'Standard',
    'Regatta',
    'Strata',
    'Koi',
    'Disco',
    'Gilded',
    'Polar',
    'Circuit',
    'Eclipse',
    'Pitlane',
    'Orchid',
    'Viper',
    ...animatedFinishes,
  ],
}

export const paintable = [...primaryChoices, 'Cove']
const finishKeys = paintable.map((id) => 'paint' + id)

// Original outfits still use their own rig and baked face. Character roles
// can be worn on either skeleton, independent of seat, team and skin tone.
export const sexes = ['Male', 'Female']
export const markings = ['Ember', 'River', 'Dusk', 'None']
export const tones = {
  Default: null,
  Ivory: 0xf3ceb4,
  Honey: 0xdba77b,
  Bronze: 0xb57c56,
  Umber: 0x895637,
  Ebony: 0x583728,
}
export const roles = [
  ['Infantry', 'Army infantry', 'Action'],
  ['Commando', 'Special operations', 'Action'],
  ['Football', 'Gridiron player', 'Everyday'],
  ['Tracker', 'Uncontacted forest community · fictional', 'Action', 'Tribe Member'],
  ['Samurai', 'Armored warrior', 'Action'],
  ['Ninja', 'Stealth specialist', 'Action'],
  ['Executive', 'Tailored suit', 'Everyday'],
  ['Rapper', 'Streetwear', 'Everyday'],
  ['Swimmer', 'Competition swimwear', 'Everyday'],
  ['Elf', 'Fantasy adventurer', 'Action'],
  ['Farmer', 'Field work', 'Everyday'],
  ['Beekeeper', 'Calm around bees', 'Everyday', 'Beekeeper', true],
  ['BoxKnight', 'Homemade armor', 'Everyday', 'Box Knight', true],
  ['Claus', 'Holiday host', 'Holiday', 'Santa Claus'],
  ['Toymaker', 'Workshop artisan', 'Holiday', 'Elf Toymaker'],
  ['ChristmasElf', 'Holiday helper', 'Holiday', 'Christmas Elf'],
].map(([id, description, group, name = id, guest = false]) => ({
  id,
  name,
  group,
  description,
  guest,
  versions: guest ? ['Male'] : sexes,
  kit: {
    role: id,
    sex: 'Male',
    skin: 'Default',
    ...(id === 'Tracker' ? { markings: markings[0] } : {}),
    rig: 'Harbor',
    head: 'Standard',
    vest: 'Standard',
    suit: 'Standard',
    gloves: 'Standard',
  },
}))

// Stable index order shared between the in-game cards and the portrait renderer.
export const characterPoses = roles.flatMap(({ id, versions }) =>
  versions.map((sex) => ({ role: id, sex })),
)

// Two guest outfits were replaced. A look saved with the old one gets the new one.
const replaced = [
  [/^Dr[A-Z]\w{9}$/, 'Beekeeper'],
  [/^x[A-Z]c$/, 'BoxKnight'],
]
export function roleFor(wardrobe) {
  const saved = wardrobe?.role
  const role = roles.find(({ id }) => id === saved)
  if (role || typeof saved !== 'string') return role
  const now = replaced.find(([old]) => old.test(saved))?.[1]
  return now && roles.find(({ id }) => id === now)
}

export function roleName(role, sex) {
  return role?.id === 'Claus' && sex === 'Female' ? 'Mrs. Claus' : role?.name
}

// These accessories can extend 13 cm past the top of the base skeleton.
export function highHat(kit) {
  return (
    ['Samurai', 'Toymaker', 'Claus', 'ChristmasElf', 'BoxKnight', 'Beekeeper'].includes(kit?.role) ||
    (kit?.role === 'Farmer' && kit.sex === 'Male')
  )
}

// Changing a character keeps both blades, individual gun finishes and a
// chosen complexion. Changing the version also keeps edited clothing dyes.
export function withRole(wardrobe, role, sex = wardrobe?.sex ?? 'Male') {
  const current = sanitizeWardrobe(wardrobe)
  const next = roles.find(({ id }) => id === role)
  if (!next) return current
  const preset = current.role === role ? null : next.kit
  return sanitizeWardrobe({ ...current, ...preset, sex, skin: current.skin })
}

export function paintFor(wardrobe, id) {
  return wardrobe?.['paint' + id] ?? wardrobe?.paint ?? 'Standard'
}

export function sanitizeWardrobe(raw) {
  const clean = {}
  for (const [key, ids] of Object.entries(wardrobeOptions)) {
    const value = raw && Object.hasOwn(raw, key) ? raw[key] : undefined
    clean[key] = ids.includes(value) ? value : ids[0]
  }
  // A role owns its head and torso meshes. Do not stack a second helmet
  // over the costume or let a stale sex/rig combination change grips.
  const role = raw && Object.hasOwn(raw, 'role') && roleFor(raw)
  if (role) {
    clean.role = role.id
    clean.sex = Object.hasOwn(raw, 'sex') && role.versions.includes(raw.sex) ? raw.sex : 'Male'
    clean.rig = clean.sex === 'Female' ? 'Flint' : 'Harbor'
    clean.skin =
      Object.hasOwn(raw, 'skin') && typeof raw.skin === 'string' && Object.hasOwn(tones, raw.skin)
        ? raw.skin
        : 'Default'
    clean.head = clean.vest = 'Standard'
    if (role.id === 'Tracker')
      clean.markings =
        Object.hasOwn(raw, 'markings') && markings.includes(raw.markings)
          ? raw.markings
          : markings[0]
  }
  // Existing profiles use one finish. Carry only individual exceptions
  // under known weapon IDs, never arbitrary keys from a remote profile.
  for (const key of finishKeys) {
    if (!raw || !Object.hasOwn(raw, key)) continue
    const finish = raw[key]
    if (finish !== clean.paint && wardrobeOptions.paint.includes(finish)) clean[key] = finish
  }
  return clean
}

export function withFinish(wardrobe, id, paint) {
  const next = { ...wardrobe }
  if (id === 'all') {
    next.paint = paint
    for (const key of finishKeys) delete next[key]
  } else if (paintable.includes(id)) next['paint' + id] = paint
  return sanitizeWardrobe(next)
}

export function rigIndex(wardrobe, seat = 0) {
  return wardrobe?.rig === 'Flint' ? 1 : wardrobe?.rig === 'Harbor' ? 0 : seat % 2
}

// Presets combine independently editable parts. Picking a new outfit leaves
// both melee slots and the player's gun finish alone.
export const outfits = [
  ['Mariner', 'Harbor', 'Diver', 'Rescue', 'Marine', 'Marine'],
  ['Drift', 'Flint', 'Cowl', 'Signal', 'Glacier', 'Graphite'],
  ['Kite', 'Harbor', 'Pilot', 'Plates', 'Rally', 'Rally'],
  ['Vesper', 'Flint', 'Fencer', 'Harness', 'Violet', 'Violet'],
  ['Lookout', 'Harbor', 'Scout', 'Signal', 'Forest', 'Forest'],
  ['Switch', 'Flint', 'Comms', 'Rescue', 'Canyon', 'Canyon'],
  ['Wraith', 'Harbor', 'Cowl', 'Harness', 'Graphite', 'Abyss'],
  ['Trench', 'Flint', 'Diver', 'Plates', 'Abyss', 'Glacier'],
  ['Parry', 'Harbor', 'Fencer', 'Plates', 'Glacier', 'Rally'],
  ['Ranger', 'Flint', 'Pilot', 'Rescue', 'Forest', 'Graphite'],
  ['Signal', 'Harbor', 'Comms', 'Signal', 'Canyon', 'Glacier'],
  ['Emberfall', 'Flint', 'Scout', 'Harness', 'Rally', 'Canyon'],
  ['Harbor', 'Harbor'],
  ['Flint', 'Flint'],
].map(
  ([name, rig, head = 'Standard', vest = 'Standard', suit = 'Standard', gloves = 'Standard']) => ({
    name,
    kit: { rig, head, vest, suit, gloves },
  }),
)

export function outfitName(wardrobe) {
  if (wardrobe.role) return roleName(roleFor(wardrobe), wardrobe.sex)
  return outfits.find(({ kit }) => Object.keys(kit).every((key) => kit[key] === wardrobe[key]))
    ?.name
}
