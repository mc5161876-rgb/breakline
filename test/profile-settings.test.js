import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activate,
  activeId,
  restoreGuest,
  snapshot,
  validateSettings,
} from '../public/profile-settings.js'
import { loadAim, storageKey as aimKey } from '../public/aim.js'
import { bindings, storageKey as bindKey } from '../public/bindings.js'

function storage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  const store = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  }
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true })
  t.after(() =>
    original
      ? Object.defineProperty(globalThis, 'localStorage', original)
      : delete globalThis.localStorage,
  )
  return store
}

test('only game preferences sync, and switching accounts preserves the original guest', (t) => {
  const s = storage(t)
  bindings().reset()
  s.setItem(aimKey, JSON.stringify(loadAim()))
  s.setItem('breakline.sound', '[0,80]')
  s.setItem('breakline.training.flick.easy', '7100')
  s.setItem('breakline.training.botSeries', '3')
  s.setItem(
    'breakline.loadout',
    JSON.stringify({ style: 'Ridge', suppressed: false, utilities: ['smoke', 'molotov'] }),
  )
  s.setItem('breakline.freeCursor', 'true')
  s.setItem('session', 'secret')
  const guest = snapshot()
  assert.equal(Object.keys(guest).length, 7)
  assert.equal(guest.session, undefined)
  const other = { 'breakline.training.mode': 'hunt' }
  activate('a', other)
  assert.deepEqual(snapshot(), other)
  assert.equal(activeId(), 'a')
  activate('a', {})
  activate('b', { 'breakline.sound': '[10,10]' })
  assert.equal(activeId(), 'b')
  restoreGuest()
  assert.equal(activeId(), null)
  assert.equal(s.getItem('session'), 'secret')
  assert.deepEqual(snapshot(), guest)
  assert.equal(s.getItem('breakline.profile.guest'), null)
  restoreGuest()
  assert.deepEqual(snapshot(), guest)
})

test('older profiles and guest backups preserve custom bindings and only use free shortcut keys', (t) => {
  const s = storage(t)
  bindings().reset()
  const prior = JSON.parse(s.getItem(bindKey))
  delete prior.mark
  delete prior.emote
  delete prior.emoteMenu
  delete prior.crouch
  delete prior.holdCrouch
  prior.forward[0] = 'KeyE'
  prior.inspect[0] = 'KeyN'
  prior.inspect[1] = 'KeyG'
  s.setItem(bindKey, JSON.stringify(prior))
  const earlier = { ...prior, inspect: ['KeyH', null], forward: ['KeyW', null] }
  delete earlier.melee
  activate('older', { [bindKey]: JSON.stringify(earlier) })
  assert.equal(bindings().action('KeyH'), 'inspect')
  assert.deepEqual(bindings().slots('mark'), [null, 'Mouse1'])
  assert(validateSettings(snapshot()))
  assert.equal(bindings().action('KeyG'), 'emote')
  assert.equal(bindings().action('KeyN'), 'emoteMenu')
  assert.equal(bindings().action('KeyV'), 'melee')
  assert.equal(bindings().action('KeyE'), 'crouch')
  assert.deepEqual(bindings().slots('holdCrouch'), [null, null])
  restoreGuest()
  assert.equal(bindings().action('KeyE'), 'forward')
  assert.deepEqual(bindings().slots('mark'), ['KeyH', 'Mouse1'])
  assert.deepEqual(bindings().slots('crouch'), [null, null])
  assert(bindings().assign('holdCrouch', 1, 'Mouse3'))
  assert.equal(bindings().action('Mouse3'), 'holdCrouch')
  assert(!validateSettings({ [bindKey]: JSON.stringify({ ...prior, crouch: ['KeyE', null] }) }))
  assert.equal(bindings().action('KeyG'), 'inspect')
  assert.deepEqual(bindings().slots('emote'), [null, null])
  assert.equal(bindings().action('KeyN'), 'inspect')
  assert.deepEqual(bindings().slots('emoteMenu'), [null, null])
  assert(bindings().assign('emote', 0, 'KeyH'))
  assert.equal(bindings().action('KeyH'), 'emote')
  assert(validateSettings(snapshot()))
  assert(!validateSettings({ [bindKey]: JSON.stringify({ ...prior, unknown: ['KeyH', null] }) }))
})

test('remote data cannot override account state or inject invalid preferences', (t) => {
  const s = storage(t)
  s.setItem('breakline.freeCursor', 'true')
  bindings().reset()
  const binds = JSON.parse(s.getItem(bindKey))
  binds.zoom[0] = binds.fire[0]
  const aim = loadAim()
  aim.slots[0].color = '<script>'
  const original = snapshot()
  for (const payload of [
    null,
    [],
    Object.create({ evil: true }),
    JSON.parse('{"__proto__":"true"}'),
    { 'breakline.profile.active': 'b' },
    { 'breakline.freeCursor': true },
    { 'breakline.sound': '[-1,80]' },
    { 'breakline.training.aimSeries': '2' },
    { 'breakline.training.mode': '<img>' },
    { 'breakline.training.flick.easy': '1e30' },
    { [aimKey]: JSON.stringify(aim) },
    { [aimKey]: JSON.stringify({ ...loadAim(), sensitivity: 12 }) },
    { [bindKey]: JSON.stringify(binds) },
    { [bindKey]: 'bad' },
    { [bindKey]: ' '.repeat(9000) + s.getItem(bindKey) },
    { 'breakline.loadout': '{"style":"Delta","suppressed":true,"utilities":["bad","flash"]}' },
  ]) {
    assert.equal(validateSettings(payload), false)
    assert.throws(() => activate('evil', payload))
  }
  assert.deepEqual(snapshot(), original)
  assert.equal(activeId(), null)
})

test('legacy aim is upgraded without leaking guest data into a fresh profile', (t) => {
  const s = storage(t)
  s.setItem('breakline.aim.v1', '{"sensitivity":4}')
  assert.equal(JSON.parse(snapshot()[aimKey]).sensitivity, 4)
  activate('a', {})
  assert.equal(loadAim().sensitivity, 1)
  restoreGuest()
  assert.equal(loadAim().sensitivity, 4)
})

test('failed writes roll back and unavailable storage never authenticates a player', (t) => {
  const s = storage(t)
  s.setItem('breakline.freeCursor', 'true')
  const write = s.setItem
  s.setItem = (k, v) => {
    if (k === 'breakline.profile.guest') throw Error('Quota')
    write(k, v)
  }
  assert.throws(() => activate('a', { 'breakline.sound': '[80,80]' }), /Quota/)
  assert.deepEqual(snapshot(), { 'breakline.freeCursor': 'true' })
  assert.equal(activeId(), null)
  s.getItem = () => {
    throw Error('Blocked')
  }
  assert.equal(activeId(), null)
  assert.throws(snapshot, /Blocked/)
  assert.throws(() => activate('a', {}), /Blocked/)
  assert.throws(restoreGuest, /Blocked/)
})
test('0.12 accounts with both suggested mark keys in use keep their custom actions across a sign-in', (t) => {
  const s = storage(t)
  bindings().reset()
  const prior = JSON.parse(s.getItem(bindKey))
  delete prior.mark
  prior.reload = ['Mouse1', 'KeyH']
  const raw = JSON.stringify(prior)
  s.setItem(bindKey, raw)
  assert(validateSettings({ [bindKey]: raw }))
  activate('earlier', { [bindKey]: raw })
  for (const profile of ['earlier', null]) {
    if (profile === null) restoreGuest()
    assert.equal(activeId(), profile)
    assert.deepEqual(bindings().slots('reload'), ['Mouse1', 'KeyH'])
    assert.deepEqual(bindings().slots('mark'), [null, null])
    assert(validateSettings(snapshot()))
  }
  const malformed = { ...prior, mark: ['KeyH', null] }
  assert(!validateSettings({ [bindKey]: JSON.stringify(malformed) }))
})
