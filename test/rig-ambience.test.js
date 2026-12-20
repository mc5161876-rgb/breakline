import assert from 'node:assert/strict'
import test from 'node:test'
import { rigPhrases } from '../public/sound-rig.js'

test('the offshore detail track stays bounded, centred, seamless and sparse', () => {
  const work = rigPhrases({
    createBuffer(channels, length, sampleRate) {
      assert.equal(channels, 1)
      const data = new Float32Array(length)
      assert.ok(data.byteLength < 2.8e6)
      return { data, sampleRate, getChannelData: () => data }
    },
  })
  let step,
    chunks = 0
  do {
    step = work.next()
    chunks++
  } while (!step.done)
  assert.ok(chunks > 20, 'Initial synthesis needs to yield between short tasks')
  const { data, sampleRate } = step.value
  assert.ok(data.length / sampleRate > 50)
  let quiet = 0,
    peak = 0,
    variance = 0
  for (const x of data) {
    if (!x) quiet++
    peak = Math.max(peak, Math.abs(x))
    variance += x * x
  }
  assert.ok(peak > 0 && peak < 0.008)
  assert.ok(Math.sqrt(variance / data.length) < 0.001)
  assert.ok(quiet > data.length / 3)
  assert.ok(data.slice(0, sampleRate * 0.25).every((x) => !x))
  assert.ok(data.slice(-sampleRate * 0.25).every((x) => !x))
  // Distinguish the low gust from the higher calls without depending on a
  // particular waveform, playback device or encoded sound file.
  function lowBand(start, end) {
    let sum = 0,
      low = 0,
      filter = 0
    for (const x of data.subarray(start * sampleRate, end * sampleRate)) {
      filter += 0.09 * (x - filter)
      sum += x * x
      low += filter * filter
    }
    return low / sum
  }
  assert.ok(lowBand(1, 5) > 0.2)
  assert.ok(lowBand(6, 8) < 0.12)
})
