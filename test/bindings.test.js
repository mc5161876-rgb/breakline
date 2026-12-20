import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bindings,
  groups,
  storageKey,
  keyboardCode,
  mouseCode,
  label,
  supported,
} from '../public/bindings.js'

const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => saved.get(k), setItem: (k, v) => saved.set(k, v) },
})

test('mouse defaults, unique mappings and remote keys', () => {
  const b = bindings()
  for (const [id] of Object.values(groups).flat())
    for (const code of b.slots(id).filter(Boolean)) {
      assert(supported(code))
      assert.equal(b.action(code), id)
    }
  assert.equal(b.action('Mouse0'), 'fire')
  assert.equal(b.action(mouseCode({ button: 0, ctrlKey: true })), 'zoom')
  assert.equal(b.action('Mouse2'), 'zoom')
  assert.equal(b.action('KeyE'), 'crouch')
  assert.equal(b.action('KeyC'), 'crosshair')
  assert.deepEqual(b.slots('holdCrouch'), [null, null])
  assert.equal(b.hints('walk'), 'Left Shift / Right Shift')
  assert.equal(b.action(keyboardCode({ key: 'i' })), 'inspect')
  assert.equal(b.action(keyboardCode({ key: ' ', code: 'Unidentified' })), 'jump')
  assert.equal(label('Mouse3'), 'Mouse 4')
  assert.equal(b.hints('zoom'), 'Right click / Z')
})
test('swapping keys persists both sides, with alternate slots, reset and undo', () => {
  const b = bindings()
  assert.deepEqual(b.owner('KeyF'), { id: 'feedback', slot: 0 })
  assert(b.assign('inspect', 0, 'KeyF'))
  assert.equal(b.action('KeyI'), 'feedback')
  assert.equal(bindings().action('KeyF'), 'inspect')
  b.assign('inspect', 1, 'Mouse3')
  b.assign('jump', 1, 'WheelDown')
  b.assign('jump', 0, null)
  assert.equal(bindings().hint('jump'), 'Wheel down')
  assert.equal(b.action('Space'), undefined)
  b.reset()
  assert.equal(bindings().hint('inspect'), 'I')
  b.undo()
  assert.equal(bindings().hints('inspect'), 'F / Mouse 4')
  b.undo()
  assert.equal(bindings().hint('jump'), 'Space')
  assert.throws(() => b.assign('inspect', 0, 'Escape'))
})
test('hold crouch can replace toggle, take two inputs and return to defaults', () => {
  const b = bindings()
  b.reset()
  b.assign('holdCrouch', 0, 'KeyE')
  b.assign('holdCrouch', 1, 'Mouse3')
  assert.equal(bindings().hints('holdCrouch'), 'E / Mouse 4')
  assert.equal(bindings().hint('crouch'), '—')
  b.reset()
  assert.equal(bindings().action('KeyE'), 'crouch')
  assert.equal(bindings().hint('holdCrouch'), '—')
})
test('malformed storage and conflicting codes fall back to defaults', () => {
  const data = JSON.parse(saved.get(storageKey))
  for (const code of ['Mouse0', '__proto__', 'Enter', 'Escape', 'Tab', 'constructor']) {
    data.forward = [code, null]
    saved.set(storageKey, JSON.stringify(data))
    assert.equal(bindings().hint('forward'), 'W')
  }
  saved.set(storageKey, '{')
  assert.equal(bindings().hint('inspect'), 'I')
})

test('a new mark action leaves both slots free when an older keyboard owns them', () => {
  const b = bindings()
  b.reset()
  const raw =
    JSON.parse(saved.get(storageKey) || 'null') ??
    Object.fromEntries(
      Object.values(groups)
        .flat()
        .map(([id]) => [id, b.slots(id)]),
    )
  delete raw.mark
  raw.inspect = ['KeyH', 'Mouse1']
  saved.set(storageKey, JSON.stringify(raw))
  const next = bindings()
  assert.deepEqual(next.slots('inspect'), ['KeyH', 'Mouse1'])
  assert.deepEqual(next.slots('mark'), [null, null])
  delete raw.inspect[1]
  saved.set(storageKey, JSON.stringify(raw))
  assert.deepEqual(bindings().slots('mark'), [null, 'Mouse1'])
  saved.clear()
})
