import assert from 'node:assert/strict'
import { setup } from './browser.js'
import { observeWardrobe } from './wardrobe-view.js'
import { cosmetics, cosmeticsKey } from '../public/cosmetics.js'
import { outfits, withRole } from '../public/wardrobe.js'

// Two independent storage contexts, two live renderers. Choose bodies opposite
// to their automatic seats, and give the same gun different finishes.
const { url, tab, done } = await setup()
const teamSize = Number(process.argv[2] ?? 1)
const tracker = process.argv.includes('--tracker')
const useRoles = tracker || process.argv.includes('--roles')
assert([1, 2].includes(teamSize))
const until = async (condition) => {
  const end = Date.now() + 20000
  while (!condition()) {
    assert(Date.now() < end, String(condition))
    await new Promise((ok) => setTimeout(ok, 30))
  }
}
async function player(link, name, paint, blade, ring) {
  const p = await tab(1040, 680, { reducedMotion: 'reduce' })
  p.setDefaultTimeout(20000)
  p.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') p.seat = m.i
      if (m.type === 'state') p.state = m
    })
  })
  const paintCove = link ? 'Gilded' : 'Circuit'
  let wardrobe = { ...outfits.find((o) => o.name === name).kit, paint, paintCove }
  if (useRoles)
    wardrobe = {
      ...withRole(
        wardrobe,
        tracker ? 'Tracker' : link ? 'Football' : 'Samurai',
        link ? 'Male' : 'Female',
      ),
      ...(tracker ? { markings: link ? 'River' : 'Dusk' } : {}),
      suit: link ? 'Forest' : 'Marine',
      gloves: link ? 'Abyss' : 'Canyon',
      skin: link ? 'Ebony' : 'Bronze',
    }
  p.outfit = { wardrobe, blade, ring }
  await p.goto(url + '/?customize&map=summit')
  if (useRoles) {
    await p.click(`#locker [data-field=role][data-option="${wardrobe.role}"]`)
    await p.click('#locker [data-tab=Gear]')
    for (const [section, fields] of [
      ['Character', ['sex', 'skin', ...(tracker ? ['markings'] : [])]],
      ['Outfit', ['suit']],
      ['Gloves', ['gloves']],
    ]) {
      await p.click(`[data-gear=${section}]`)
      for (const field of fields)
        await p.click(`#locker-Gear [data-field=${field}][data-option="${wardrobe[field]}"]`)
    }
  } else await p.click(`#locker [data-field=crew][data-option="${name}"]`)
  await p.click('#locker [data-tab=Guns]')
  await p.click(`#locker [data-option="${paint}"]`)
  await p.click('#locker-copy')
  await p.selectOption('#locker-gun', 'Cove')
  await p.click(`#locker [data-option="${paintCove}"]`)
  await p.click('#locker [data-tab=Blades]')
  await p.click(`#locker [data-option="${blade}"]`)
  await p.click(`#locker [data-option="${ring}"]`)
  await p.click('#locker-equip')
  if (link) {
    await p.goto(url + '/')
    await p.goto(link)
  }
  await p.waitForSelector('#action:enabled')
  return p
}

async function rendered(p, opponent, localItem, otherItem) {
  const local = p.outfit.wardrobe
  const remote = opponent.outfit.wardrobe
  await p.waitForFunction(
    ([here, there, role]) =>
      window.hands?.item === here &&
      window.subject?.item === there &&
      (!role || window.subject.role === role),
    [localItem, otherItem, remote.role],
  )
  const { hands, subject, saved } = await p.evaluate(
    (key) => ({
      hands: window.hands,
      subject: window.subject,
      saved: JSON.parse(localStorage.getItem(key)),
    }),
    cosmeticsKey,
  )
  assert.deepEqual(saved, p.outfit)
  assert.equal(hands.rig, local.rig === 'Harbor' ? 0 : 1)
  assert.equal(subject.rig, remote.rig)
  assert.ok(hands.cloth.includes(local.gloves))
  if (useRoles) {
    assert.equal(subject.role, remote.role)
    assert.equal(subject.sex, remote.sex)
    assert.equal(subject.skin, remote.skin)
    assert.equal(subject.markings, remote.markings)
    assert.deepEqual(new Set(subject.cloth), new Set([remote.suit, remote.gloves]))
    assert.deepEqual(subject.parts, [])
  } else {
    assert.deepEqual(new Set(subject.cloth), new Set([remote.suit, remote.gloves]))
    assert.deepEqual(
      new Set(subject.parts),
      new Set(['Headgear · ' + remote.head, 'Carrier · ' + remote.vest]),
    )
  }
  for (const [model, look] of [
    [hands, local],
    [subject, remote],
  ]) {
    assert.equal(model.secondHand, ['Undertow', 'Shear'].includes(model.item))
    assert.deepEqual(
      new Set(model.paint),
      new Set(
        model.item === 'Cove' ? [look.paintCove] : model.item === 'Delta' ? [look.paint] : [],
      ),
    )
  }
}
try {
  const dual = teamSize === 2
  const host = await player(
    null,
    'Drift',
    'Koi',
    dual ? 'Butterfly' : 'Sabre',
    dual ? 'Shear' : 'Talon',
  )
  if (teamSize !== 1) await host.click(`[data-size="${teamSize}"]`)
  await host.click('#action')
  await host.waitForSelector('#link:visible')
  const invite = await host.inputValue('#link')
  await until(() => host.state?.appearance[0]?.blade)
  assert.deepEqual(cosmetics(host.state.appearance[0]), host.outfit)
  await host.click('#maps [data-map=canopy]')
  await until(() => host.state.map === 'canopy')
  assert.deepEqual(cosmetics(host.state.appearance[0]), host.outfit)
  const guest = await player(
    invite,
    'Parry',
    'Polar',
    dual ? 'Crescent' : 'Machete',
    dual ? 'Undertow' : 'Orbit',
  )
  const pages = [host, guest]
  const synced = () => pages.every((p) => p.state?.online[1] && p.state.appearance[1]?.ring)
  await until(synced)
  assert.equal(guest.seat, 1)
  guest.state = null
  await guest.reload()
  await guest.waitForSelector('#action:enabled')
  await until(synced)
  assert.equal(guest.seat, 1)
  for (const p of pages) {
    assert.equal(p.state.map, 'canopy')
    assert.equal(p.state.teamSize, teamSize)
    assert.deepEqual(p.state.appearance.slice(0, 2).map(cosmetics), [host.outfit, guest.outfit])
    await observeWardrobe(p)
    await p.check('#free-cursor')
    await p.click('#action')
  }
  if (teamSize === 1) {
    await Promise.all(
      pages.map(async (p) => {
        await p.waitForSelector('#round-picker:visible')
        await p.keyboard.press('Enter')
      }),
    )
    await until(() => pages.every((p) => p.state.phase === 'live'))
  }
  for (const [key, a, b] of [
    ['', 'Delta', 'Delta'],
    ['6', host.outfit.ring, guest.outfit.ring],
    ['3', host.outfit.blade, guest.outfit.blade],
    ['2', 'Cove', 'Cove'],
    ['1', 'Delta', 'Delta'],
  ]) {
    if (key) for (const p of pages) await p.keyboard.press(key)
    await Promise.all([rendered(host, guest, a, b), rendered(guest, host, b, a)])
  }
  console.log(
    'Both renderers kept the correct avatar, clothing, gloves, guns and blades through map switch and guest reload.',
    teamSize + 'v' + teamSize,
  )
} finally {
  await done()
}
