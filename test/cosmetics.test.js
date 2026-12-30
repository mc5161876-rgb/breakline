import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { Hunt } from '../hunt.js'
import { GodDuel } from '../god-bot.js'
import { blades } from '../public/blade-catalog.js'
import { applyCosmetics, cosmetics, cosmeticsKey, readCosmetics } from '../public/cosmetics.js'
import { activate, restoreGuest, snapshot, validateSettings } from '../public/profile-settings.js'
import {
  sanitizeWardrobe,
  animatedFinishes,
  finishSheet,
  markings,
  paintable,
  paintFor,
  withFinish,
  withRole,
  roles,
  sexes,
  tones,
  outfitName,
} from '../public/wardrobe.js'

const marine = {
  wardrobe: {
    rig: 'Flint',
    head: 'Pilot',
    vest: 'Signal',
    suit: 'Marine',
    gloves: 'Rally',
    paint: 'Koi',
  },
  blade: 'Machete',
  ring: 'Orbit',
}
const alpine = {
  wardrobe: {
    rig: 'Harbor',
    head: 'Cowl',
    vest: 'Plates',
    suit: 'Glacier',
    gloves: 'Abyss',
    paint: 'Polar',
  },
  blade: 'Sabre',
  ring: 'Talon',
}
const stock = {
  wardrobe: {
    rig: 'Auto',
    head: 'Standard',
    vest: 'Standard',
    suit: 'Standard',
    gloves: 'Standard',
    paint: 'Standard',
  },
  blade: 'Knife',
  ring: 'Karambit',
}
const put = (kit) => ({ type: 'cosmetics', ...kit })
const saved = (kit) => ({ [cosmeticsKey]: JSON.stringify(kit) })
const bad = [
  null,
  'Flint',
  {},
  { ...marine, blade: marine.ring, ring: marine.blade },
  { ...marine, blade: ['Machete'] },
  { ...marine, wardrobe: { ...marine.wardrobe, head: 'constructor' } },
  { ...marine, wardrobe: { ...marine.wardrobe, rig: 'Champion' } },
  { ...marine, wardrobe: { ...marine.wardrobe, suit: ['Glacier'] } },
  { ...marine, wardrobe: { ...marine.wardrobe, seat: 1 } },
  { ...marine, wardrobe: { ...marine.wardrobe, paint: '<img src=x>' } },
  { ...marine, wardrobe: { ...marine.wardrobe, paintDelta: 'wrong' } },
  { ...marine, wardrobe: { ...marine.wardrobe, paintTempest: 'Regatta' } },
  { ...marine, wardrobe: { ...marine.wardrobe, paintCove: ['Polar'] } },
  { ...marine, ammo: 900 },
  { ...marine, ['__proto__']: { hp: 1000 } },
]

test('individual gun finishes round-trip independently and only whitelisted models add fields', () => {
  let look = marine.wardrobe
  for (const [index, id] of paintable.entries()) {
    const finish = index % 2 ? 'Regatta' : 'Standard'
    look = withFinish(look, id, finish)
    assert.equal(paintFor(look, id), finish)
    assert.equal(paintFor(marine.wardrobe, id), 'Koi')
  }
  assert.ok(validateSettings(saved({ ...marine, wardrobe: look })))
  const canonical = cosmetics({
    ...marine,
    wardrobe: { ...look, paintTempest: 'Polar', paintKnife: 'Circuit' },
  })
  assert.deepEqual(canonical.wardrobe, look)
  assert.deepEqual(withFinish(look, 'all', 'Koi'), marine.wardrobe)
  assert.deepEqual(withFinish(look, 'Tempest', 'Disco'), look)
  const restored = withFinish(look, 'Cove', 'Koi')
  assert.ok(!Object.hasOwn(restored, 'paintCove'))
  assert.equal(paintFor(restored, 'Cove'), 'Koi')
})

test('animated skins persist per gun and globally without changing the player', () => {
  const game = new Game('canopy')
  game.connect(0)
  const original = structuredClone(game.players)
  assert.deepEqual(animatedFinishes, [
    'Void Bloom',
    'Sunvault',
    'Sunvault II',
    'Riptide',
    'Death Knell',
  ])
  assert.equal(new Set(animatedFinishes.map(finishSheet)).size, animatedFinishes.length)
  for (const finish of animatedFinishes) {
    assert.match(finishSheet(finish), /^pick-finish-[a-z]+\.webp$/)
    const all = withFinish(marine.wardrobe, 'all', finish)
    for (const id of [...paintable, 'Deagle', 'Tempest']) assert.equal(paintFor(all, id), finish)
    for (const id of paintable) {
      const kit = { ...marine, wardrobe: withFinish(marine.wardrobe, id, finish) }
      assert.ok(validateSettings(saved(kit)))
      game.input(0, put(kit))
      assert.equal(paintFor(game.appearance[0].wardrobe, id), finish)
      assert.deepEqual(withFinish(kit.wardrobe, 'all', finish), all)
    }
  }
  assert.deepEqual(game.players, original)
})

test('every new character version and complexion survives the profile and room boundaries', () => {
  assert.deepEqual(
    roles.map(({ id }) => id),
    [
      'Infantry',
      'Commando',
      'Football',
      'Tracker',
      'Samurai',
      'Ninja',
      'Executive',
      'Rapper',
      'Swimmer',
      'Elf',
      'Farmer',
      'Beekeeper',
      'BoxKnight',
      'Claus',
      'Toymaker',
      'ChristmasElf',
    ],
  )
  const game = new Game('canopy')
  game.connect(0)
  game.connect(1)
  const originals = structuredClone(game.players)
  const base = withFinish(marine.wardrobe, 'Cove', 'Disco')
  for (const { id, name, versions, guest } of roles)
    for (const sex of versions)
      for (const skin of Object.keys(tones)) {
        const choice = withRole(base, id, sex)
        assert.equal(outfitName(choice), id === 'Claus' && sex === 'Female' ? 'Mrs. Claus' : name)
        assert.equal(choice.rig, sex === 'Female' ? 'Flint' : 'Harbor')
        assert.equal(choice.role, id)
        assert.equal(choice.sex, sex)
        assert.equal(choice.skin, 'Default')
        assert.equal(choice.head, 'Standard')
        assert.equal(choice.vest, 'Standard')
        assert.equal(choice.paint, 'Koi')
        assert.equal(choice.paintCove, 'Disco')
        const wardrobe = { ...choice, skin, suit: 'Graphite', gloves: 'Canyon' }
        const kit = { ...marine, wardrobe }
        const other = withRole(wardrobe, id, sex === 'Male' ? 'Female' : 'Male')
        assert.equal(other.sex, guest || sex === 'Female' ? 'Male' : 'Female')
        assert.deepEqual({ ...other, sex, rig: choice.rig }, wardrobe)
        assert.deepEqual(cosmetics(kit), kit)
        assert.ok(validateSettings(saved(kit)))
        assert.ok(JSON.stringify(put(kit)).length < 2048)
        game.input(0, put(kit))
        assert.deepEqual(cosmetics(game.appearance[0]), kit)
        assert.deepEqual(game.players, originals)
        assert.equal(game.appearance[1], null)
      }
  game.input(0, put(marine))
  assert.deepEqual(cosmetics(game.appearance[0]), marine)
  assert.deepEqual(cosmetics(stock), stock)
})

test('Tribe Member face paint survives both versions and never carries into another costume', () => {
  assert.deepEqual(markings, ['Ember', 'River', 'Dusk', 'None'])
  const game = new Game('canopy')
  game.connect(0)
  for (const sex of sexes) {
    const base = withRole(marine.wardrobe, 'Tracker', sex)
    assert.equal(outfitName(base), 'Tribe Member')
    assert.equal(base.markings, 'Ember')
    for (const id of markings) {
      const wardrobe = { ...base, markings: id }
      const kit = { ...marine, wardrobe }
      assert.ok(validateSettings(saved(kit)))
      game.input(0, put(kit))
      assert.deepEqual(cosmetics(game.appearance[0]), kit)
      const other = withRole(wardrobe, 'Tracker', sex === 'Male' ? 'Female' : 'Male')
      assert.equal(other.markings, id)
      assert.ok(!Object.hasOwn(withRole(wardrobe, 'Ninja'), 'markings'))
    }
    for (const forged of [false, null, ['Dusk'], 'constructor', 'river']) {
      const kit = { ...marine, wardrobe: { ...base, markings: forged } }
      assert.equal(cosmetics(kit).wardrobe.markings, 'Ember')
      assert.ok(!validateSettings(saved(kit)))
    }
  }
})

test('invalid character fields cannot name a model, override a rig or stack a second helmet', () => {
  const role = withRole(stock.wardrobe, 'Football', 'Female')
  for (const id of ['Beekeeper', 'BoxKnight']) {
    const guest = withRole(role, id, 'Male')
    for (const sex of sexes) {
      assert.deepEqual(withRole(role, id, sex), guest)
      const forged = { ...marine, wardrobe: { ...role, role: id, sex } }
      assert.equal(cosmetics(forged).wardrobe.sex, 'Male')
      assert.ok(!validateSettings(saved(forged)))
    }
  }
  for (const field of [
    { role: 'Champion' },
    { role: ['Ninja'] },
    { role: '__proto__' },
    { role: '<script>' },
    { sex: 'Flint' },
    { sex: 0 },
    { sex: ['Female'] },
    { rig: 'Harbor' },
    { head: 'Pilot' },
    { vest: 'Signal' },
    { skin: 'constructor' },
    { skin: ['Ivory'] },
    { skin: 42 },
    { skin: 'url(bad)' },
  ]) {
    const raw = { ...stock, wardrobe: { ...role, ...field } }
    assert.ok(!validateSettings(saved(raw)))
    const clean = cosmetics(raw)
    assert.equal(clean.wardrobe.head, 'Standard')
    assert.equal(clean.wardrobe.vest, 'Standard')
    assert.ok(validateSettings(saved(clean)))
    if (Object.hasOwn(field, 'role')) assert(!Object.hasOwn(clean.wardrobe, 'role'))
    if (Object.hasOwn(field, 'skin')) assert.equal(clean.wardrobe.skin, 'Default')
    if (Object.hasOwn(field, 'sex')) assert.equal(clean.wardrobe.rig, 'Harbor')
  }
  const legacy = { ...marine, wardrobe: { ...marine.wardrobe, sex: 'Female', skin: 'Honey' } }
  assert.deepEqual(cosmetics(legacy), marine)
  assert(!validateSettings(saved(legacy)))
})

test('the profile accepts every blade in its own slot and rejects non-catalog data', () => {
  for (const { id, curved } of blades) {
    const raw = { ...marine, [curved ? 'ring' : 'blade']: id }
    assert.deepEqual(cosmetics(raw), raw)
    assert.ok(validateSettings(saved(raw)))
    const wrong = { ...marine, [curved ? 'blade' : 'ring']: id }
    assert.ok(!validateSettings(saved(wrong)))
  }
  assert.deepEqual(cosmetics(), stock)
  for (const raw of bad) assert.ok(!validateSettings(saved(raw)))
  const calls = []
  applyCosmetics(
    {
      setWardrobe: (look) => calls.push(look),
      setBlades: (a, b) => calls.push([a, b]),
    },
    { ...marine, wardrobe: { ...marine.wardrobe, rig: null }, ring: 'Sabre' },
  )
  assert.deepEqual(calls, [{ ...marine.wardrobe, rig: 'Auto' }, [marine.blade, 'Karambit']])
})

test('cloud and guest outfits stay separate, and bad local JSON falls back without syncing', (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const fields = new Map()
  const store = {
    getItem: (key) => fields.get(key) ?? null,
    setItem: (key, value) => fields.set(key, String(value)),
    removeItem: (key) => fields.delete(key),
  }
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true })
  t.after(() =>
    prior
      ? Object.defineProperty(globalThis, 'localStorage', prior)
      : delete globalThis.localStorage,
  )
  store.setItem(cosmeticsKey, '{')
  assert.deepEqual(readCosmetics(), stock)
  assert.deepEqual(snapshot(), {})
  store.setItem(cosmeticsKey, JSON.stringify(alpine))
  activate('one', saved(marine))
  assert.deepEqual(readCosmetics(), marine)
  assert.deepEqual(snapshot(), saved(marine))
  assert.throws(() => activate('two', saved(bad.at(-1))))
  assert.deepEqual(readCosmetics(), marine)
  activate('two', {})
  assert.deepEqual(readCosmetics(), stock)
  restoreGuest()
  assert.deepEqual(readCosmetics(), alpine)
  store.getItem = () => {
    throw Error('Storage blocked')
  }
  assert.deepEqual(readCosmetics(), stock)
})

test('an equipped skin never changes the weapon, counters, rules, seat, health or other players', () => {
  const game = new Game('summit')
  game.input(0, put(marine))
  assert.equal(game.appearance[0], null)
  game.connect(0)
  game.connect(1)
  game.input(0, { type: 'appearance', style: 'Spas', suppressed: true })
  game.input(1, put(alpine))
  const before = structuredClone(game.state())
  const raw = structuredClone(marine)
  game.input(0, {
    ...put(raw),
    style: 'Tempest',
    suppressed: true,
    seat: 1,
    ammo: 900,
    config: { damage: 1000 },
    hp: 0,
    teamSize: 4,
    scores: [1, 2],
    appearance: [],
    infected: true,
    picks: ['flash', 'flash'],
  })
  raw.wardrobe.gloves = 'Marine'
  const expected = { style: 'Spas', suppressed: false, ...marine }
  assert.deepEqual(game.state(), { ...before, appearance: [expected, before.appearance[1]] })
  game.input(0, {
    ...put({ ...alpine, blade: 'Orbit', ring: ['Talon'] }),
    wardrobe: { ...alpine.wardrobe, suit: {}, rig: 'Tempest', paint: 'Koi', seat: 1 },
  })
  assert.deepEqual(game.appearance[0], {
    style: 'Spas',
    suppressed: false,
    ...stock,
    wardrobe: { ...alpine.wardrobe, rig: 'Auto', suit: 'Standard', paint: 'Koi' },
  })
  game.input(0, put(marine))
  game.input(0, { type: 'appearance', style: 'Ridge', suppressed: true, ...alpine })
  assert.deepEqual(game.appearance[0], { style: 'Ridge', suppressed: true, ...marine })
  for (const seat of [0, 1]) game.input(seat, { type: 'ready', epoch: game.epoch })
  const selected = structuredClone(game.appearance)
  for (const phase of ['countdown', 'live', 'result']) {
    assert.equal(game.phase, phase)
    game.input(0, put(alpine))
    game.input(1, put(marine))
    assert.deepEqual(game.appearance, selected)
    if (phase === 'countdown') for (let i = game.ticks; i > 0; i--) game.tick()
    else if (phase === 'live') game.finish(0)
  }
})

test('a shared infection primary preserves individual uniforms and the host’s saved loadout', () => {
  const game = new Game('flare')
  game.connect(0)
  game.input(0, put(marine))
  game.input(0, { type: 'appearance', style: 'Ridge', suppressed: true })
  game.input(0, { type: 'mode', mode: 'infected', epoch: game.epoch })
  game.connect(1)
  game.input(1, put(alpine))
  for (const seat of [0, 1]) game.input(seat, { type: 'ready', epoch: game.epoch })
  const shared = { style: game.appearance[0].style, suppressed: false }
  assert.deepEqual(game.appearance, [
    { ...shared, ...marine },
    { ...shared, ...alpine },
  ])
  game.leave(1)
  game.input(0, put(alpine))
  game.input(0, { type: 'mode', mode: 'elimination', epoch: game.epoch })
  assert.deepEqual(game.appearance, [{ ...alpine, style: 'Ridge', suppressed: true }, null])
})

test('bot drills and the challenge allow the human Locker but isolate bot equipment', () => {
  for (const game of [
    new GodDuel('vault'),
    new Hunt('vault', 'hunt'),
    new Hunt('vault', 'sweep'),
  ]) {
    game.connect(0)
    const bots = structuredClone(game.appearance.slice(1))
    game.input(0, put(alpine))
    for (let i = 1; i < game.online.length; i++) game.input(i, put(marine))
    game.input(0, { type: 'ready', epoch: game.epoch })
    assert.equal(game.phase, 'countdown')
    assert.deepEqual(game.appearance, [{ style: 'Delta', suppressed: false, ...alpine }, ...bots])
  }
})

test('a look saved with a replaced guest outfit opens as the new one', () => {
  for (const [old, now] of [
    ['Dr' + 'Disrespect', 'Beekeeper'],
    ['x' + 'Qc', 'BoxKnight'],
  ]) {
    const look = { ...withRole({}, now), role: old, suit: 'Forest', paint: 'Ember' }
    assert.deepEqual(sanitizeWardrobe(look), sanitizeWardrobe({ ...look, role: now }))
    assert.equal(sanitizeWardrobe(look).role, now)
  }
  for (const role of ['Dragon', 'x', 'constructor', 7, null]) assert.equal(sanitizeWardrobe({ role }).role, undefined)
})
