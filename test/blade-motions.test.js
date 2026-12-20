import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blades, bladeId, bladeCue } from '../public/blade-catalog.js'
import { bladeStudy, curvedMs } from '../public/inspect.js'

test('Each melee slot has an independent safe fallback and a distinct sound', () => {
  assert.equal(new Set(blades.map((b) => b.id)).size, blades.length)
  assert.equal(new Set(blades.map((b) => b.cue)).size, blades.length)
  for (const { id, cue, curved } of blades) {
    assert.equal(bladeId(id, curved), id)
    assert.equal(bladeId(id, !curved), curved ? 'Knife' : 'Karambit')
    assert.equal(bladeCue(id), cue)
  }
  for (const input of [undefined, null, {}, 'toString', 'Delta', '__proto__']) {
    assert.equal(bladeId(input), 'Knife')
    assert.equal(bladeId(input, true), 'Karambit')
  }
})

for (const { id, curved } of blades) {
  test(id + ' poses scrub deterministically, including the return to ready', () => {
    const motion = bladeStudy()
    const rest = [...motion.read(0, id)]
    motion.inspect(0, id, curved)
    let maximum = 0
    const snapshots = []
    for (let t = 0; t <= curvedMs; t += 5) {
      const p = [...motion.read(t, id)]
      assert(p.every(Number.isFinite))
      for (const i of [8, 9, 10, 12]) assert(p[i] >= 0 && p[i] <= 1)
      maximum = Math.max(maximum, Math.abs(p[7]))
      snapshots.push(p)
    }
    if (curved) assert(maximum >= 2)
    if (id === 'Orbit') assert.equal(maximum, 5)
    if (id === 'Knife') assert.equal(maximum, 1)
    assert.deepEqual(snapshots.at(-1), rest)
    for (let i = snapshots.length - 1; i >= 0; i -= 3)
      assert.deepEqual(motion.read(i * 5, id), snapshots[i])
  })

  test(
    id + ' can restart or strike from any pose without teleporting the palm or replaying a toss',
    () => {
      const motion = bladeStudy()
      const rest = [...motion.read(0, id)]
      for (const interrupt of [false, true])
        for (let t = 0; t < curvedMs; t += 29) {
          motion.clear()
          motion.inspect(0, id, curved)
          const from = [...motion.read(t, id)]
          if (interrupt) motion.interrupt(t)
          else motion.inspect(t, id, curved)
          assert.deepEqual(motion.read(t, id).slice(1), from.slice(1))
          for (let step = 1; step <= 311; step += 10) {
            const pose = motion.read(t + step, id)
            assert(pose.every(Number.isFinite))
            if (id === 'Knife' && (t <= 2850 || t >= 3250)) assert(Number.isInteger(pose[7]))
          }
          assert.deepEqual(motion.read(t + (interrupt ? 166 : curvedMs), id), rest)
        }
    },
  )

  if (curved)
    test(id + ' repeated inspect input chains turns through the ring', () => {
      const motion = bladeStudy()
      motion.inspect(0, id, true)
      const first = motion.read(267, id)[7]
      let last = first
      for (let i = 0; i < 4; i++) {
        const at = 267 + i * 116
        motion.inspect(at, id, true)
        for (let ms = 2; ms <= 116; ms += 2) {
          const phase = motion.read(at + ms, id)[7]
          assert((phase - last) * first > 0)
          assert(Math.abs(phase - last) < 0.019)
          last = phase
        }
      }
      assert(Math.abs(last - first) > 1.9)
    })
}

test('Sabre melody and its tails stay inside the fingertip trace', async () => {
  const { bladeSound } = await import('../public/blade-sound.js')
  const study = bladeStudy()
  study.inspect(0, 'Sabre', false)
  const stars = [692, 661, 515, 372, 227, 128]
  const noop = () => {}
  bladeSound(
    { id: 'Sabre' },
    noop,
    (at, duration, gain, pitch, endPitch) => {
      if (endPitch !== undefined) return // metallic swishes
      for (const t of [at, at + duration]) assert.equal(study.read(t * 1000, 'Sabre')[9], 1)
      if (gain < 0.02) return
      const x = 1024 * (0.686 - 0.55 * study.read(at * 1000, 'Sabre')[10])
      assert(Math.abs(x - stars.shift()) < 22)
    },
    noop,
  )
  assert.equal(stars.length, 0)
})
