import test from 'node:test'
import assert from 'node:assert/strict'
import { recordStroke, activeStroke } from '../public/replay-melee.js'
import { swingTicks } from '../public/duel.js'

test('seeking repeated swings preserves exact starts, backhands and the end of the follow-through', () => {
  const p = { knife: true, karambit: true }
  const attacks = [9, 9 + swingTicks, 9 + swingTicks * 2, 135, 222]
  const frames = []
  for (let tick = 0; tick <= 264; tick += 2) {
    const start = attacks.findLast((s) => s <= tick)
    const swing = Math.max(0, swingTicks - (tick - (start ?? -100)))
    const stroke = recordStroke({ ...p, swing }, tick, frames.at(-1)?.strokes[0])
    frames.push({ tick, strokes: [stroke] })
  }
  const seek = (tick) =>
    activeStroke(frames[Math.floor(tick / 2)], frames[Math.ceil(tick / 2)], tick, 0)
  for (const i of [2, 1, 4, 3, 1, 0]) {
    const start = attacks[i]
    for (const offset of [0, 0.5, 9, 16.5, 37.9]) {
      const s = seek(start + offset)
      assert.equal(s.start, start)
      assert.equal(s.reverse, i === 1 || i === 3)
      assert.equal(s.previous, i && i !== 4 ? attacks[i - 1] : -Infinity)
    }
  }
  assert.equal(seek(8.99), null)
  assert.equal(seek(84.99).start, 47)
  assert.equal(seek(131).start, 85)
  assert.equal(seek(207), null)
  assert.equal(seek(224).reverse, false)
})
test('a new weapon, toss or slot breaks the recorded alternating chain', () => {
  const first = recordStroke({ knife: true, swing: swingTicks }, 0)
  assert.equal(recordStroke({ knife: false }, 7, first), null)
  assert.equal(recordStroke({ knife: true, toss: true }, 7, first), null)
  assert.equal(
    recordStroke({ knife: true, karambit: true, swing: swingTicks }, swingTicks, first).reverse,
    false,
  )
})

test('paired blades remember the cutting hand while idle and drop the previous trail', () => {
  const held = { knife: true, karambit: true }
  const strike = { ...held, swing: swingTicks }
  for (const ring of ['Undertow', 'Shear']) {
    const first = recordStroke(strike, 2, null, { ring })
    const idle = recordStroke(held, 240, first, { ring })
    const next = recordStroke(strike, 241, idle, { ring })
    assert.equal(first.reverse, false)
    assert.equal(activeStroke({ strokes: [idle] }, { strokes: [next] }, 240.5, 0), null)
    assert.equal(next.reverse, true)
    assert.equal(next.previous, -Infinity)
    assert.equal(recordStroke(strike, 241, idle, { ring: 'Karambit' }).reverse, false)
    assert.equal(recordStroke(strike, 480, next, { ring }).reverse, false)
    assert.equal(recordStroke({ knife: false }, 480, next, { ring }), null)
  }
})

test('a paired replay can start on a backhand or skip the entire preceding stroke', () => {
  const blade = { knife: true, karambit: true, swing: swingTicks - 5 }
  for (const ring of ['Undertow', 'Shear']) {
    const first = recordStroke({ ...blade, swingReverse: true }, 48, null, { ring })
    assert.equal(first.reverse, true)
    const afterDrop = recordStroke({ ...blade, swingReverse: true }, 48 + 2 * swingTicks, first, {
      ring,
    })
    assert.equal(afterDrop.reverse, true)
    assert.equal(afterDrop.previous, -Infinity)
    const next = recordStroke({ ...blade, swingReverse: false }, 48 + 3 * swingTicks, afterDrop, {
      ring,
    })
    assert.equal(next.reverse, false)
  }
})
