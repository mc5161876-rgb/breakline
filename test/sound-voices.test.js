import { test } from 'node:test'
import assert from 'node:assert/strict'
import { synthesize } from '../public/sound-voices.js'

const styles = ['Ember', 'Delta', 'Swift', 'Surge', 'Ridge', 'Quarry', 'Cove']

function measure(clip, rate) {
  assert(clip.length < rate && clip[0] === 0 && clip.at(-1) === 0)
  let power = 0,
    peak = 0,
    detail = 0,
    late = 0
  for (let i = 1; i < clip.length; i++) {
    const sample = clip[i]
    power += sample * sample
    detail += (sample - clip[i - 1]) ** 2
    if (i > rate * 0.1) late += sample * sample
    peak = Math.max(peak, Math.abs(sample))
  }
  assert(peak < 1 && peak > 0.13)
  return {
    level: Math.sqrt(power / rate),
    brightness: Math.sqrt(detail / power),
    tail: late / power,
  }
}

test('seven game voices retain distinct attacks and tails through four variations', () => {
  const stats = {}
  for (const style of styles) {
    const clips = Array.from({ length: 4 }, (_, i) => synthesize(48000, style, false, i))
    assert.equal(new Set(clips.map((c) => c[98])).size, 4)
    assert.deepEqual(clips[0], synthesize(48000, style))
    const runs = clips.map((c) => measure(c, 48000))
    const levels = runs.map((v) => v.level)
    assert(Math.max(...levels) / Math.min(...levels) < 1.14)
    stats[style] = Object.fromEntries(
      ['level', 'brightness', 'tail'].map((key) => [key, runs.reduce((s, v) => s + v[key], 0) / 4]),
    )
  }
  assert(stats.Ember.brightness < stats.Delta.brightness * 0.8)
  assert(stats.Quarry.tail > stats.Ridge.tail && stats.Ridge.tail > stats.Ember.tail)
  assert(stats.Swift.level < stats.Surge.level && stats.Cove.tail < 0.05)
})

test('quiet takes are lower and darker at common device rates', () => {
  for (const rate of [44100, 48000, 96000])
    for (const style of styles)
      for (let i = 0; i < 4; i++) {
        const main = measure(synthesize(rate, style, false, i), rate)
        const quiet = measure(synthesize(rate, style, true, i), rate)
        assert(main.level > 0.032 && main.level < 0.095)
        assert(quiet.level < main.level * 0.44 && quiet.level > main.level * 0.3)
        assert(quiet.brightness < main.brightness, style + ' at ' + rate)
      }
  assert.deepEqual(synthesize(48000, 'constructor'), synthesize(48000, 'Delta'))
})

// Compare attacks at equal energy. Changing only the gain or trimming a
// long tail would leave a strong correlation between the two voices.
function similarity(a, b, count) {
  let aa = 0,
    ab = 0,
    bb = 0
  for (let i = 0; i < count; i++) {
    aa += a[i] * a[i]
    ab += a[i] * b[i]
    bb += b[i] * b[i]
  }
  return Math.abs(ab) / Math.sqrt(aa * bb)
}

test('quiet voices have independent attacks, varied returns and short releases', () => {
  const rate = 48000
  const attack = rate * 0.012
  const window = rate * 0.08
  const average = {}
  for (const style of styles) {
    const takes = []
    const metrics = { front: 0, brightness: 0 }
    for (let i = 0; i < 8; i++) {
      const clip = synthesize(rate, style, true, i)
      const full = synthesize(rate, style, false, i)
      const { level, brightness, tail } = measure(clip, rate)
      const power = level ** 2 * rate
      let early = 0,
        middle = 0
      for (let j = 0; j < attack; j++) early += clip[j] ** 2
      for (let j = attack; j < window; j++) middle += clip[j] ** 2
      assert(early / power > 0.2 && middle / power > 0.12 && tail < 0.04, style + ' envelope')
      assert(similarity(clip, full, window) < 0.4, style + ' shares the full attack')
      for (const prev of takes)
        assert(similarity(clip, prev, window) < 0.65, style + ' repeats a take')
      takes.push(clip)
      metrics.front += early / power / 8
      metrics.brightness += brightness / 8
    }
    average[style] = metrics
    assert.deepEqual(synthesize(rate, style, true), takes[0])
  }
  assert(average.Swift.front > average.Cove.front && average.Cove.front > average.Ridge.front)
  assert(average.Ridge.front > average.Quarry.front)
  assert(average.Delta.brightness > 1.25 * average.Ember.brightness)
  assert(average.Surge.brightness > 1.4 * average.Quarry.brightness)
})

test('quiet cue texture stays consistent across sample rates', () => {
  for (const style of styles) {
    const detail = [44100, 48000, 96000].map((rate) => {
      let sum = 0
      for (let i = 0; i < 4; i++) {
        // Express sample-to-sample change per second at each device rate.
        sum += measure(synthesize(rate, style, true, i), rate).brightness * rate
      }
      return sum / 4
    })
    assert(Math.max(...detail) / Math.min(...detail) < 1.25, style + ' rate drift')
  }
  assert.deepEqual(synthesize(48000, 'constructor', true), synthesize(48000, 'Delta', true))
})

test('Gold Deagle has four distinct reports and no suppressor variant', () => {
  const clips = Array.from({length: 4}, (_, i) => synthesize(48000, 'Deagle', false, i))
  assert.equal(new Set(clips.map(c => c[98])).size, 4)
  assert.deepEqual(clips[0], synthesize(48000, 'Deagle', true))
  for (const clip of clips) {
    const level = measure(clip, 48000).level
    assert(level > 0.035 && level < 0.095)
    assert(clip.length > synthesize(48000, 'Delta').length)
  }
})
