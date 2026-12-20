// Cosmetic choices share the same melee timing, reach and movement rules.
// IDs also name the meshes in both views. Keep save data independent of labels.
export const blades = [
  {
    id: 'Knife',
    name: 'Knife',
    kind: 'Field knife',
    curved: false,
    description: 'Satin steel and enamel · palm roll',
    cue: 'inspectKnife',
  },
  {
    id: 'Machete',
    name: 'Machete',
    kind: 'Rescue machete',
    curved: false,
    description: 'Signal stripes and rubber grip · weight check',
    cue: 'inspectMachete',
  },
  {
    id: 'Sabre',
    name: 'Sabre',
    kind: 'Sword',
    curved: false,
    description: 'Star chart inlay and brass guard · constellation melody',
    cue: 'inspectSabre',
  },
  {
    id: 'Butterfly',
    name: 'Butterfly',
    kind: 'Balisong',
    curved: false,
    description: 'Violet titanium and etched wings · double flip',
    cue: 'inspectButterfly',
  },
  {
    id: 'Crescent',
    name: 'Crescent',
    kind: 'Bearded axe',
    curved: false,
    description: 'Hammered copper and moon inlay · shaft roll',
    cue: 'inspectCrescent',
  },
  {
    id: 'Karambit',
    name: 'Karambit',
    kind: 'Lagoon karambit',
    curved: true,
    description: 'Tidal enamel and gold · ring flourish',
    cue: 'inspectSpin',
  },
  {
    id: 'Talon',
    name: 'Talon',
    kind: 'Hooked karambit',
    curved: true,
    description: 'Red lacquer and bronze · reverse spin',
    cue: 'inspectTalon',
  },
  {
    id: 'Orbit',
    name: 'Orbit',
    kind: 'Rotor karambit',
    curved: true,
    description: 'Twin arcs and a moving dial · triple spin',
    cue: 'inspectOrbit',
  },
  {
    id: 'Switchclaw',
    name: 'Switchclaw',
    kind: 'Folding claw',
    curved: true,
    description: 'Three hooked edges and a moving iris · pressure release',
    cue: 'inspectSwitchclaw',
  },
  {
    id: 'Shear',
    name: 'Shear',
    kind: 'Matched pair',
    curved: true,
    description: 'Twin ruby blades · mirrored aerial catch',
    cue: 'inspectShear',
  },
  {
    id: 'Undertow',
    name: 'Undertow',
    kind: 'Chained pair',
    curved: true,
    description: 'Silver links and twin cutouts · orbit catch',
    cue: 'inspectUndertow',
  },
]

export function bladeId(value, curved = false) {
  return (
    blades.find((b) => b.id === value && b.curved === curved)?.id ?? (curved ? 'Karambit' : 'Knife')
  )
}

export function bladeCue(value) {
  return blades.find((b) => b.id === value)?.cue ?? 'inspectKnife'
}

// Alternate hands for as long as the pair stays equipped. A single blade
// only uses its backhand when the next strike follows the recovery.
export function pairedBlade(id) {
  return id === 'Shear' || id === 'Undertow'
}
