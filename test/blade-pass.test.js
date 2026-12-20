import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import {
  bladePass,
  recordedHonk,
  decodePasses,
  swingStyle,
  panBlade,
} from '../public/blade-pass.js'
import { blades } from '../public/blade-catalog.js'
import { finaleSound } from '../public/finale-sound.js'
import { strikeTick } from '../public/duel.js'
import { dt } from '../public/arena.js'
import { synthesize } from '../public/sound-voices.js'

const bytes = Uint8Array.from(
  readFileSync(new URL('../public/blade-passes.wav', import.meta.url)),
).buffer
const bank = decodePasses(bytes)

function analyze(clip, hz) {
  let peak = 0,
    power = 0,
    total = 0,
    loud = 0,
    at = 0
  const n = Math.round(0.02 * hz)
  for (let i = 0; i < clip.length; i++) {
    peak = Math.max(peak, Math.abs(clip[i]))
    power += clip[i] ** 2
    total += clip[i] ** 2
    if (i >= n) power -= clip[i - n] ** 2
    if (power > loud) {
      loud = power
      at = i
    }
  }
  return { peak, rms: Math.sqrt(total / clip.length), at: (at - n / 2) / hz }
}

test('air, links, water and horn cells reject truncated, corrupt or silent data', () => {
  assert.equal(bank.length, 16 * 9600)
  assert.throws(() => decodePasses(bytes.slice(0, -1)), /Invalid/)
  for (const i of [0, 8, 20, 22, 24, 34, 36, 44]) {
    const invalid = bytes.slice(0)
    new Uint8Array(invalid)[i] ^= 77
    assert.throws(() => decodePasses(invalid), /Invalid|Incomplete/)
  }
  const silent = bytes.slice(0)
  new Int16Array(silent, 44).fill(0, 14 * 9600, 15 * 9600)
  assert.throws(() => decodePasses(silent), /Incomplete/)
})

test('both knife slots use the chosen audio on eight consecutive cuts and a quiet draw', () => {
  for (const { id, curved } of blades) {
    assert.equal(swingStyle({ karambit: curved }, { [curved ? 'ring' : 'blade']: id }), id)
    const signatures = new Set()
    for (let i = 0; i < 8; i++) {
      const hz = i % 2 ? 44100 : 48000
      const cut = bladePass(hz, id, i, false, bank)
      const { peak, rms, at } = analyze(cut, hz)
      assert(!cut[0] && !cut.at(-1))
      assert(peak < 0.23 && rms > 0.008 && rms < 0.034, id)
      assert(Math.abs(at - strikeTick * dt) < 0.036, id + ' loudest at ' + at)
      signatures.add(peak)
      const draw = bladePass(hz, id, i, true, bank)
      const equipped = analyze(draw, hz)
      assert(equipped.peak <= 0.1261 && equipped.rms > 0.001)
      assert(!draw[0] && !draw.at(-1))
    }
    assert.equal(signatures.size, 8)
    const fallback = analyze(bladePass(48000, id, 0, false, null), 48000)
    assert(fallback.rms > 0.004 && fallback.peak < 0.23)
  }
})

test('two different short horn voices, a quieter confetti cue, and working offline fallbacks', () => {
  for (const hz of [24000, 44100, 48000]) {
    const pair = [true, false].map((high) => recordedHonk(hz, high, bank))
    assert(pair[0].length < pair[1].length)
    for (const honk of pair) {
      const { rms, peak, at } = analyze(honk, hz)
      assert(rms > 0.01 && peak < 0.18 && at < 0.08)
      assert(!honk[0] && !honk.at(-1))
    }
    for (const name of ['cheer', 'confetti', 'noseHigh', 'noseLow']) {
      const { rms, peak } = analyze(finaleSound(hz, name), hz)
      assert(rms > 0.0005 && peak < 0.25)
    }
  }
  assert.equal(finaleSound(48000, 'shot'), undefined)
})

test('Tempest has four distinct reports, cannot be suppressed and sounds different from Deagle', () => {
  const peak = new Set()
  for (let i = 0; i < 4; i++) {
    const sound = synthesize(48000, 'Tempest', false, i)
    assert.deepEqual(sound, synthesize(48000, 'Tempest', true, i))
    assert.notDeepEqual(sound, synthesize(48000, 'Deagle', false, i))
    const m = analyze(sound, 48000)
    assert(m.peak < 1 && m.rms > 0.015)
    peak.add(m.peak)
  }
  assert.equal(peak.size, 4)
})

test('half-speed seeking starts at the current pan without replaying or reversing the first pass', () => {
  const points = []
  const set = (value, time) => points.push([value, time])
  const param = { setValueAtTime: set, linearRampToValueAtTime: set }
  panBlade(param, 'Shear', true, 3, 0.5, 0.335)
  assert.equal(points.length, 3)
  assert(points[0][0] > 0 && points[0][0] < 0.39)
  assert.equal(points[0][1], 3)
  assert.equal(points[1][0], 0.39)
  assert(Math.abs(points[1][1] - 3.19) < 1e-6)
  assert(points[0][0] < points[1][0])
  assert(!points.at(-1)[0])
  assert(points.every((p, i) => !i || p[1] > points[i - 1][1]))
})
