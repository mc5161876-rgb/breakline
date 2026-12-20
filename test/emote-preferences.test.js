import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindings } from '../public/bindings.js'
import { emoteList } from '../public/emotes.js'
import { emotePreferences, emotePreferencesKey } from '../public/emote-preferences.js'

const [one, two, three] = emoteList.map((move) => move.id)
const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k), setItem: (k, v) => saved.set(k, v) },
})

test('favorites retain wheel order across reloads and can be removed independently of keys', () => {
  saved.clear()
  const prefs = emotePreferences(bindings())
  assert.equal(prefs.toggleFavorite('constructor'), false)
  assert.equal(prefs.toggleFavorite(three), true)
  prefs.toggleFavorite(one)
  prefs.bind(three, 'Digit7')
  const restored = emotePreferences(bindings())
  assert.deepEqual(restored.favorites, [three, one])
  assert.equal(restored.toggleFavorite(three), false)
  assert.equal(restored.emoteFor('Digit7'), three)
  assert.deepEqual(emotePreferences(bindings()).favorites, [one])
})

test('shortcuts never steal controls or overwrite another move, even after rebinding', () => {
  saved.clear()
  const controls = bindings()
  const prefs = emotePreferences(controls)
  for (const code of ['Escape', 'Enter', 'Mouse3', 'WheelUp', 'KeyN', 'Digit6', 'KeyG', 'Space']) {
    assert.equal(prefs.bind(one, code), false)
    assert.equal(prefs.keyFor(one), undefined)
  }
  assert(prefs.bind(one, 'Digit7'))
  assert(!prefs.bind(two, 'Digit7'))
  assert.equal(prefs.emoteFor('Digit7'), one)
  assert(prefs.bind(one, 'KeyU'))
  assert.equal(prefs.emoteFor('Digit7'), undefined)
  assert.equal(prefs.keyFor(one), 'KeyU')
  controls.assign('jump', 1, 'KeyU')
  assert.match(prefs.conflict(one, 'KeyU'), /Jump/)
  assert.equal(prefs.emoteFor('KeyU'), undefined)
  assert.equal(prefs.keyFor(one), undefined)
  controls.undo()
  assert.equal(prefs.emoteFor('KeyU'), one)
  prefs.bind(one, null)
  assert.equal(emotePreferences(controls).emoteFor('KeyU'), undefined)
})

test('malformed data is ignored and disabled storage still supports tab-only use', (t) => {
  saved.clear()
  saved.set(emotePreferencesKey, '{')
  assert.deepEqual(emotePreferences(bindings()).favorites, [])
  saved.set(
    emotePreferencesKey,
    JSON.stringify({
      favorites: [one, one, null, 'toString'],
      keys: { [one]: 'Digit8', [two]: 'Digit8', [three]: 'Mouse4', extra: 'KeyU' },
    }),
  )
  const prefs = emotePreferences(bindings())
  assert.deepEqual(prefs.favorites, [one])
  assert.equal(prefs.keyFor(two), undefined)
  assert.equal(prefs.emoteFor('Mouse4'), undefined)
  assert.equal(prefs.emoteFor('KeyU'), undefined)
  t.mock.method(localStorage, 'setItem', () => {
    throw Error('Storage unavailable')
  })
  assert(prefs.toggleFavorite(two))
  assert(prefs.bind(two, 'KeyU'))
  assert.equal(prefs.saved, false)
  assert.equal(prefs.emoteFor('KeyU'), two)
})

test('wheel pins persist independently, swap positions, and allow automatic picks again', () => {
  saved.clear()
  const prefs = emotePreferences(bindings())
  assert(!prefs.setSlot(-1, one))
  assert(!prefs.setSlot(8, one))
  assert(!prefs.setSlot(2, 'constructor'))
  assert(prefs.setSlot(3, one))
  assert(prefs.setSlot(0, two))
  assert(prefs.setSlot(0, one))
  prefs.toggleFavorite(three)
  const restored = emotePreferences(bindings())
  assert.deepEqual(restored.wheel, [one, null, null, two, null, null, null, null])
  restored.setSlot(3, null)
  assert.equal(emotePreferences(bindings()).wheel[3], null)
  saved.set(emotePreferencesKey, JSON.stringify({ wheel: [4, one, one, null, 'constructor', two] }))
  assert.deepEqual(emotePreferences(bindings()).wheel, [
    null,
    one,
    null,
    null,
    null,
    two,
    null,
    null,
  ])
})
